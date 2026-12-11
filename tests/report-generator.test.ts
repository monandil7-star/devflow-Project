import { describe, expect, it } from 'vitest';
import { ReportGenerator } from '../src/report-generator.js';
import { ReviewReportSchema } from '../src/schemas/review.schema.js';

const sampleReport = ReviewReportSchema.parse({
  schemaVersion: '1.0',
  repository: { owner: 'udacity', name: 'sample', url: 'https://github.com/udacity/sample' },
  pullRequest: { number: 7, title: 'Improve <search>', state: 'open', url: 'https://github.com/udacity/sample/pull/7', baseBranch: 'main', headBranch: 'feature', author: 'dev', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' },
  generatedAt: '2026-01-02T00:00:00Z',
  executiveSummary: 'A useful review.', overallScore: 80,
  scoreBreakdown: { codeQuality: 80, testCoverage: 70, maintainability: 90 },
  findings: [{ id: 'F1', title: 'Unsafe query', description: 'Query is not parameterized.', category: 'security', severity: 'high', location: { path: 'src/todo.ts', startLine: 12 }, recommendation: 'Use parameters.', confidence: 0.95 }],
  testCoverage: { estimatedCoveragePercent: 70, summary: 'Estimated from visible tests.', suggestions: [{ target: 'searchTodos', rationale: 'Cover empty input.', testCases: [{ name: 'returns empty list', scenario: 'Search with blank input.', assertion: 'expect(result).toEqual([])', priority: 'high' }] }] },
  refactoringSuggestions: [{ title: 'Extract predicate', location: { path: 'src/todo.ts', startLine: 20 }, rationale: 'Reduce duplication.', suggestedChange: 'Extract a named predicate.', codeExample: 'const isActive = (todo) => !todo.done;', impact: 'low' }],
  recommendations: ['Add a regression test.'], agentFailures: [],
});

describe('ReportGenerator', () => {
  const generator = new ReportGenerator('reports');
  it('renders Markdown with findings and test cases', () => {
    const markdown = generator.toMarkdown(sampleReport);
    expect(markdown).toContain('Unsafe query');
    expect(markdown).toContain('returns empty list');
    expect(markdown).toContain('src/todo.ts:12');
  });
  it('renders valid standalone HTML and escapes untrusted values', () => {
    const html = generator.toHtml(sampleReport);
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('&lt;search&gt;');
    expect(html).not.toContain('<search>');
    expect(html).toContain('Unsafe query');
  });
});
