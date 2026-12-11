import "dotenv/config";
import { Command } from "commander";
import { z } from "zod";
import { ReviewOrchestrator } from "./orchestrator.js";
import { ReportGenerator } from "./report-generator.js";
import { ErrorCodes, ReviewError } from "./utils/error-handler.js";

// Helper to provide meaningful errors for missing and empty variables.
const required = (name: string) => {
  const message = `${name} is missing. Copy .env.example to .env and set it.`;

  return z.string({ error: message }).min(1, message);
};

// Environment variable validation.
const envSchema = z.object({
  ANTHROPIC_API_KEY: required('ANTHROPIC_API_KEY'),
  ANTHROPIC_MODEL: required('ANTHROPIC_MODEL'),
  PROJECT_ROOT: required('PROJECT_ROOT'),
  GITHUB_TOKEN: required('GITHUB_TOKEN'),
  OUTPUT_DIR: z.string().optional(),
});
async function main(): Promise<void> {
  // Validate environment variables.
  const env = envSchema.safeParse(process.env);

  if (!env.success) {
    const errors = env.error.issues.map((issue) => issue.message).join("; ");

    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      `Configuration error: ${errors}`,
    );
  }

  // Configure CLI arguments.
  const cli = new Command();

  cli
    .name("devflow-review")
    .description("AI-powered, read-only GitHub pull request review")
    .requiredOption("--owner <owner>", "GitHub repository owner")
    .requiredOption("--repo <repo>", "GitHub repository name")
    .requiredOption("--pr <number>", "Pull request number")
    .parse(process.argv);

  const options = cli.opts<{
    owner: string;
    repo: string;
    pr: string;
  }>();

  // Validate pull request number.
  const number = Number(options.pr);

  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      "--pr must be a positive integer.",
    );
  }

  // Execute pull request review.
  const report = await new ReviewOrchestrator().reviewPullRequest({
    owner: options.owner,
    repo: options.repo,
    number,
  });

  // Generate JSON, Markdown and HTML reports.
  const paths = await new ReportGenerator(
    env.data.OUTPUT_DIR || "reports",
  ).generate(report);

  console.log(
    `Review completed: ${report.repository.owner}/${report.repository.name}#${report.pullRequest.number}`,
  );

  console.log(`Overall score: ${report.overallScore}/100`);

  for (const file of paths) {
    console.log(`  ${file}`);
  }
}

// Global error handling.
main().catch((error) => {
  const message =
    error instanceof ReviewError
      ? `[${error.code}] ${error.message}`
      : error instanceof Error
        ? error.message
        : String(error);

  console.error(`DevFlow review failed: ${message}`);
  process.exitCode = 1;
});
