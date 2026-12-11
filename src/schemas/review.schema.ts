import { z } from 'zod';

export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low', 'info']);
export const FindingCategorySchema = z.enum([
  'security', 'performance', 'maintainability', 'correctness', 'testing', 'style', 'architecture'
]);

export const CodeLocationSchema = z.object({
  path: z.string().min(1),
  startLine: z.number().int().positive(),
  endLine: z.number().int().positive().optional(),
});

export const FindingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: FindingCategorySchema,
  severity: SeveritySchema,
  location: CodeLocationSchema,
  recommendation: z.string().min(1),
  codeExample: z.string().optional(),
  confidence: z.number().min(0).max(1),
});

export const TestSuggestionSchema = z.object({
  target: z.string().min(1),
  rationale: z.string().min(1),
  testCases: z.array(z.object({
    name: z.string().min(1),
    scenario: z.string().min(1),
    assertion: z.string().min(1),
    priority: z.enum(['critical', 'high', 'medium', 'low']),
  })).min(1),
});

export const RefactoringSuggestionSchema = z.object({
  title: z.string().min(1),
  location: CodeLocationSchema,
  rationale: z.string().min(1),
  suggestedChange: z.string().min(1),
  codeExample: z.string().optional(),
  impact: z.enum(['high', 'medium', 'low']),
});

export const AgentAnalysisSchema = z.object({
  summary: z.string(),
  findings: z.array(FindingSchema),
});

export const TestAnalysisSchema = z.object({
  summary: z.string(),
  estimatedCoveragePercent: z.number().min(0).max(100),
  findings: z.array(FindingSchema),
  suggestions: z.array(TestSuggestionSchema),
});

export const RefactoringAnalysisSchema = z.object({
  summary: z.string(),
  findings: z.array(FindingSchema),
  suggestions: z.array(RefactoringSuggestionSchema),
});

export const ReviewReportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  repository: z.object({ owner: z.string(), name: z.string(), url: z.string().url() }),
  pullRequest: z.object({
    number: z.number().int().positive(), title: z.string(), state: z.string(),
    url: z.string().url(), baseBranch: z.string(), headBranch: z.string(),
    author: z.string(), createdAt: z.string(), updatedAt: z.string(),
  }),
  generatedAt: z.string(),
  executiveSummary: z.string(),
  overallScore: z.number().min(0).max(100),
  scoreBreakdown: z.object({ codeQuality: z.number().min(0).max(100),
    testCoverage: z.number().min(0).max(100), maintainability: z.number().min(0).max(100) }),
  findings: z.array(FindingSchema),
  testCoverage: z.object({ estimatedCoveragePercent: z.number().min(0).max(100),
    summary: z.string(), suggestions: z.array(TestSuggestionSchema) }),
  refactoringSuggestions: z.array(RefactoringSuggestionSchema),
  recommendations: z.array(z.string()),
  agentFailures: z.array(z.object({ agent: z.string(), message: z.string() })),
});

export type Finding = z.infer<typeof FindingSchema>;
export type ReviewReport = z.infer<typeof ReviewReportSchema>;
export type AgentAnalysis = z.infer<typeof AgentAnalysisSchema>;
export type TestAnalysis = z.infer<typeof TestAnalysisSchema>;
export type RefactoringAnalysis = z.infer<typeof RefactoringAnalysisSchema>;
