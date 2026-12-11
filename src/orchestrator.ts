import { query, type AgentDefinition } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { codeQualityAnalyzer } from "./agents/code-quality-analyzer.js";
import { testCoverageAnalyzer } from "./agents/test-coverage-analyzer.js";
import { refactoringSuggester } from "./agents/refactoring-suggester.js";
import { createMcpServers } from "./config/mcp.config.js";
import { orchestratorPrompt } from "./prompts/orchestrator.prompt.js";
import {
  ReviewReportSchema,
  type ReviewReport,
} from "./schemas/review.schema.js";
import {
  ErrorCodes,
  ReviewError,
  withRetry,
  withTimeout,
} from "./utils/error-handler.js";
import { RateLimiter } from "./utils/rate-limiter.js";

export interface PullRequestTarget {
  owner: string;
  repo: string;
  number: number;
}

const agents: Record<string, AgentDefinition> = {
  "code-quality-analyzer": codeQualityAnalyzer,
  "test-coverage-analyzer": testCoverageAnalyzer,
  "refactoring-suggester": refactoringSuggester,
};

const rateLimiter = new RateLimiter({
  requestsPerMinute: 10,
  tokensPerMinute: 200_000,
  maxConcurrent: 1,
  windowMs: 60_000,
});

async function collectStructuredOutput(
  messages: AsyncIterable<unknown>,
): Promise<unknown> {
  let lastText = "";

  for await (const raw of messages) {
    const message = raw as {
      type?: string;
      subtype?: string;
      result?: string;
      structured_output?: unknown;
      errors?: string[];
    };

    if (message.type !== "result") continue;

    if (message.subtype && message.subtype !== "success") {
      throw new ReviewError(
        ErrorCodes.AGENT_FAILED,
        `Claude Agent SDK ended with ${message.subtype}: ${(message.errors ?? []).join("; ")}`,
      );
    }

    if (message.structured_output !== undefined) {
      return message.structured_output;
    }

    if (message.result) {
      lastText = message.result;
    }
  }

  if (!lastText) {
    throw new ReviewError(
      ErrorCodes.INVALID_AGENT_OUTPUT,
      "Claude returned no structured result.",
    );
  }

  try {
    return JSON.parse(lastText) as unknown;
  } catch (error) {
    throw new ReviewError(
      ErrorCodes.INVALID_AGENT_OUTPUT,
      "Claude result was not valid JSON.",
      { cause: error },
    );
  }
}

export class ReviewOrchestrator {
  async reviewPullRequest(target: PullRequestTarget): Promise<ReviewReport> {
    validateTarget(target);

    const release = await rateLimiter.acquire(8_000);

    try {
      const raw = await withRetry(
        () =>
          withTimeout(
            this.runAgentReview(target),
            15 * 60_000,
            `Review of ${target.owner}/${target.repo}#${target.number} exceeded 15 minutes.`,
          ),
        {
          retries: 1,
          baseDelayMs: 1_000,
          maxDelayMs: 5_000,
          shouldRetry: (error) =>
            !(
              error instanceof ReviewError &&
              (error.code === ErrorCodes.INVALID_AGENT_OUTPUT ||
                error.code === ErrorCodes.TIMEOUT)
            ),
        },
      );

      const parsed = ReviewReportSchema.safeParse(raw);

      if (!parsed.success) {
        throw new ReviewError(
          ErrorCodes.INVALID_AGENT_OUTPUT,
          `ReviewReport validation failed: ${parsed.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; ")}`,
        );
      }

      return calculateScores(parsed.data);
    } catch (error) {
      if (error instanceof ReviewError) {
        throw error;
      }

      throw new ReviewError(
        ErrorCodes.AGENT_FAILED,
        `PR review failed: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    } finally {
      release();
    }
  }

  private async runAgentReview(target: PullRequestTarget): Promise<unknown> {
    const prompt = [
      `Review https://github.com/${target.owner}/${target.repo}/pull/${target.number}.`,
      "First fetch the pull request metadata, changed files, patches, and relevant repository/test context using GitHub MCP.",
      "Then use the Task tool to spawn all three registered specialist agents: code-quality-analyzer, test-coverage-analyzer, and refactoring-suggester. Run independent agents in parallel when supported and wait for all results.",
      "If the runtime exposes the Agent alias instead of Task, use that delegation tool. Do not perform the specialists' work in place of delegating.",
      "Use ESLint MCP for relevant JavaScript/TypeScript changed files. Aggregate all agent results, deduplicate findings, compute preliminary scores, and return only a ReviewReport JSON object.",
      "Record a failed agent in agentFailures and continue with the successful agents. Do not fabricate findings, line numbers, coverage measurements, or code examples.",
    ].join("\n");

    const stream = query({
      prompt,
      options: {
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929',
        systemPrompt: orchestratorPrompt,
        mcpServers: createMcpServers(),
        agents,

        tools: ["Read", "Glob", "Grep", "Task", "Agent", "Skill"],

        allowedTools: [
          "Read",
          "Glob",
          "Grep",
          "Task",
          "Agent",
          "Skill",
          "mcp__github__*",
          "mcp__eslint__*",
        ],

        permissionMode: "default",
        maxTurns: 60,

        outputFormat: {
          type: "json_schema",
          schema: z.toJSONSchema(ReviewReportSchema, {
            target: "draft-7",
          }),
        },
      },
    });

    return collectStructuredOutput(stream);
  }
}

function validateTarget(target: PullRequestTarget): void {
  if (!/^[A-Za-z0-9-]+$/.test(target.owner)) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      "GitHub owner contains invalid characters.",
    );
  }

  if (!/^[A-Za-z0-9._-]+$/.test(target.repo)) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      "GitHub repository name contains invalid characters.",
    );
  }

  if (!Number.isSafeInteger(target.number) || target.number <= 0) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      "Pull request number must be a positive integer.",
    );
  }
}

/**
 * Deterministic score calculation from aggregated findings
 * and estimated test coverage.
 */
function calculateScores(report: ReviewReport): ReviewReport {
  const penalty: Record<string, number> = {
    critical: 25,
    high: 15,
    medium: 8,
    low: 3,
    info: 0,
  };

  const scoreFor = (findings: ReviewReport["findings"]): number => {
    const totalPenalty = findings.reduce(
      (total, finding) => total + (penalty[finding.severity] ?? 0),
      0,
    );

    return Math.max(0, Math.min(100, 100 - totalPenalty));
  };

  const codeFindings = report.findings.filter((f) =>
    ["security", "performance", "correctness", "style"].includes(f.category),
  );

  const maintainabilityFindings = report.findings.filter((f) =>
    ["maintainability", "architecture"].includes(f.category),
  );

  const codeQuality = scoreFor(codeFindings);
  const maintainability = scoreFor(maintainabilityFindings);
  const testCoverage = report.testCoverage.estimatedCoveragePercent;

  const overallScore = Math.round(
    codeQuality * 0.5 + testCoverage * 0.25 + maintainability * 0.25,
  );

  return {
    ...report,
    overallScore,
    scoreBreakdown: {
      codeQuality,
      testCoverage,
      maintainability,
    },
  };
}
