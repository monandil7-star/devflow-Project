import { describe, expect, it } from 'vitest';
import { ReviewReportSchema, FindingSchema } from '../src/schemas/review.schema.js';

const validReport = {
  schemaVersion: '1.0', repository: { owner: 'udacity', name: 'sample', url: 'https://github.com/udacity/sample' },
  pullRequest: { number: 1, title: 'Example', state: 'open', url: 'https://github.com/udacity/sample/pull/1', baseBranch: 'main', headBranch: 'feature', author: 'dev', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  generatedAt: '2026-01-01T00:00:00.000Z', executiveSummary: 'Example review.', overallScore: 80,
  scoreBreakdown: { codeQuality: 80, testCoverage: 70, maintainability: 90 }, findings: [],
  testCoverage: { estimatedCoveragePercent: 70, summary: 'Estimate only.', suggestions: [] },
  refactoringSuggestions: [], recommendations: [], agentFailures: [],
};

describe('ReviewReport schema', () => {
  it('accepts a valid report including empty finding arrays', () => expect(ReviewReportSchema.safeParse(validReport).success).toBe(true));
  it('rejects scores outside 0..100', () => expect(ReviewReportSchema.safeParse({ ...validReport, overallScore: 101 }).success).toBe(false));
  it('rejects invalid URLs', () => expect(ReviewReportSchema.safeParse({ ...validReport, repository: { ...validReport.repository, url: 'nope' } }).success).toBe(false));
});

describe('Finding schema', () => {
  it('requires a concrete file and positive line', () => {
    const result = FindingSchema.safeParse({ id: 'F1', title: 'Issue', description: 'Details', category: 'security', severity: 'high', location: { path: 'src/a.ts', startLine: 0 }, recommendation: 'Fix it', confidence: 0.9 });
    expect(result.success).toBe(false);
  });
});
