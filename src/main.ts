import 'dotenv/config';
import { Command } from 'commander';
import { z } from 'zod';
import { ReviewOrchestrator } from './orchestrator.js';
import { ReportGenerator } from './report-generator.js';
import { ErrorCodes, ReviewError } from './utils/error-handler.js';

const envSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1, 'ANTHROPIC_API_KEY is required'),
  GITHUB_TOKEN: z.string().min(1, 'GITHUB_TOKEN is required'),
  CLAUDE_MODEL: z.string().optional(),
  OUTPUT_DIR: z.string().optional(),
});

async function main(): Promise<void> {
  const env = envSchema.safeParse(process.env);
  if (!env.success) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      `Configuration error: ${env.error.issues.map(issue => issue.message).join('; ')}`,
    );
  }

  const cli = new Command();
  cli
    .name('devflow-review')
    .description('AI-powered, read-only GitHub pull request review')
    .requiredOption('--owner <owner>', 'GitHub repository owner')
    .requiredOption('--repo <repo>', 'GitHub repository name')
    .requiredOption('--pr <number>', 'Pull request number')
    .parse(process.argv);

  const options = cli.opts<{ owner: string; repo: string; pr: string }>();
  const number = Number(options.pr);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new ReviewError(ErrorCodes.CONFIGURATION, '--pr must be a positive integer.');
  }

  const report = await new ReviewOrchestrator().reviewPullRequest({
    owner: options.owner,
    repo: options.repo,
    number,
  });
  const paths = await new ReportGenerator(env.data.OUTPUT_DIR || 'reports').generate(report);

  console.log(`Review completed: ${report.repository.owner}/${report.repository.name}#${report.pullRequest.number}`);
  console.log(`Overall score: ${report.overallScore}/100`);
  for (const file of paths) console.log(`  ${file}`);
}

main().catch(error => {
  const message = error instanceof ReviewError
    ? `[${error.code}] ${error.message}`
    : error instanceof Error ? error.message : String(error);
  console.error(`DevFlow review failed: ${message}`);
  process.exitCode = 1;
});
