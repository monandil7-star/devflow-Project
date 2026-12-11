import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { testCoveragePrompt } from '../prompts/test-coverage-analyzer.prompt.js';

export const testCoverageAnalyzer: AgentDefinition = {
  description: 'Finds test gaps and proposes prioritized test cases with meaningful assertions.',
  prompt: testCoveragePrompt,
  model: 'inherit',
  tools: ['Read', 'Glob', 'Grep', 'Skill'],
  skills: ['javascript-best-practices'],
};
