import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { codeQualityPrompt } from '../prompts/code-quality-analyzer.prompt.js';

export const codeQualityAnalyzer: AgentDefinition = {
  description: 'Reviews changed code for correctness, security, performance, and maintainability risks.',
  prompt: codeQualityPrompt,
  model: 'inherit',
  tools: ['Read', 'Glob', 'Grep', 'Skill'],
  skills: ['javascript-best-practices', 'security-analysis'],
};
