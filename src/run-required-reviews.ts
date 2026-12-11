import 'dotenv/config';
import { z } from 'zod';
import { ReviewOrchestrator } from './orchestrator.js';
import { ReportGenerator } from './report-generator.js';
import { ErrorCodes, ReviewError } from './utils/error-handler.js';

const requiredEnv = z.object({
  ANTHROPIC_API_KEY: z.string().min(1),
  GITHUB_TOKEN: z.string().min(1),
  OUTPUT_DIR: z.string().optional(),
});

const requiredPullRequests = [
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 1 },
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 2 },
  { owner: 'udacity', repo: 'cd14715-simple-todo-app', number: 3 },
] as const;

async function main(): Promise<void> {
  const env = requiredEnv.safeParse(process.env);
  if (!env.success) {
    throw new ReviewError(
      ErrorCodes.CONFIGURATION,
      `Set ANTHROPIC_API_KEY and GITHUB_TOKEN in .env. ${env.error.issues.map(i => i.message).join('; ')}`,
    );
  }

  const orchestrator = new ReviewOrchestrator();
  const generator = new ReportGenerator(env.data.OUTPUT_DIR || 'reports');
  const generated: string[] = [];

  // Sequential execution avoids exceeding the provider's request limits.
  for (const target of requiredPullRequests) {
    console.log(`Reviewing ${target.owner}/${target.repo}#${target.number}...`);
    const report = await orchestrator.reviewPullRequest(target);
    const files = await generator.generate(report);
    generated.push(...files);
    console.log(`  Completed with score ${report.overallScore}/100.`);
  }

  console.log(`\nGenerated ${generated.length} report files:`);
  generated.forEach(file => console.log(`  ${file}`));
}

main().catch(error => {
  const message = error instanceof ReviewError
    ? `[${error.code}] ${error.message}`
    : error instanceof Error ? error.message : String(error);
  console.error(`Required PR reviews failed: ${message}`);
  process.exitCode = 1;
});
