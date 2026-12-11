import { describe, expect, it } from 'vitest';
import { codeQualityAnalyzer } from '../src/agents/code-quality-analyzer.js';
import { testCoverageAnalyzer } from '../src/agents/test-coverage-analyzer.js';
import { refactoringSuggester } from '../src/agents/refactoring-suggester.js';

describe('specialist agent definitions', () => {
  it('registers three scoped agents with inherited model and Skills tool', () => {
    const definitions = [codeQualityAnalyzer, testCoverageAnalyzer, refactoringSuggester];
    expect(definitions).toHaveLength(3);
    for (const agent of definitions) {
      expect(agent.model).toBe('inherit');
      expect(agent.tools).toContain('Skill');
      expect(agent.skills?.length).toBeGreaterThan(0);
      expect(agent.description.length).toBeGreaterThan(10);
    }
  });
  it('includes security and JavaScript skills in specialist definitions', () => {
    expect(codeQualityAnalyzer.skills).toContain('security-analysis');
    expect(testCoverageAnalyzer.skills).toContain('javascript-best-practices');
    expect(refactoringSuggester.skills).toContain('javascript-best-practices');
  });
});
