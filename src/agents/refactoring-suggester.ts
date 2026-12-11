import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { refactoringPrompt } from '../prompts/refactoring-suggester.prompt.js';

export const refactoringSuggester: AgentDefinition = {
  description: 'Identifies actionable, low-risk refactoring opportunities in changed code.',
  prompt: refactoringPrompt,
  model: 'inherit',
  tools: ['Read', 'Glob', 'Grep', 'Skill'],
  skills: ['javascript-best-practices'],
};
