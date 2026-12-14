
import 'dotenv/config';
import { z } from 'zod';
import { ReviewOrchestrator } from './orchestrator.js';
import { ReportGenerator } from './report-generator.js';
import { ErrorCodes, ReviewError } from './utils/error-handler.js';

const envSchema = z.object({
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_BASE_URL: z.string().optional(),
  ANTHROPIC_MODEL: z.string().optional(),
  GITHUB_TOKEN: z.string().optional(),
  OUTPUT_DIR: z.string().optional(),
});

const requiredPullRequests = [
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 1 },
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 2 },
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 3 },
] as const;

async function main(): Promise<void> {
  const env = envSchema.safeParse(process.env);

  if (!env.success) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      `Invalid environment configuration: ${env.error.issues
        .map(issue => issue.message)
        .join('; ')}`,
    );
  }

  const missingVariables = [
    !env.data.ANTHROPIC_API_KEY?.trim() && 'ANTHROPIC_API_KEY',
    !env.data.GITHUB_TOKEN?.trim() && 'GITHUB_TOKEN',
  ].filter(Boolean);

  if (missingVariables.length > 0) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      `Missing environment variables: ${missingVariables.join(', ')}. Check your .env file.`,
    );
  }

  const orchestrator = new ReviewOrchestrator();
  const generator = new ReportGenerator(
    env.data.OUTPUT_DIR?.trim() || 'reports',
  );

  const generated: string[] = [];

  // Run reviews sequentially to reduce concurrent API requests.
  for (const target of requiredPullRequests) {
    console.log(
      `\nReviewing ${target.owner}/${target.repo}#${target.number}...`,
    );

    const report = await orchestrator.reviewPullRequest(target);

    const files = await generator.generate(report);

    generated.push(...files);

    console.log(
      `Completed PR #${target.number} with score ${report.overallScore}/100.`,
    );

    files.forEach(file => console.log(`  Generated: ${file}`));
  }

  console.log(`\nGenerated ${generated.length} report files in total.`);
}

main().catch(error => {
  const message =
    error instanceof ReviewError
      ? `[${error.code}] ${error.message}`
      : error instanceof Error
        ? error.message
        : String(error);

  console.error(`Required PR reviews failed: ${message}`);
  process.exitCode = 1;
});
