import type { Options } from '@anthropic-ai/claude-agent-sdk';

/** MCP server configuration. Tokens are read only from environment variables. */
export function createMcpServers(): NonNullable<Options['mcpServers']> {
  const githubToken = process.env.GITHUB_TOKEN;
  if (!githubToken) {
    throw new Error('GITHUB_TOKEN is missing. Add it to your .env file.');
  }

  return {
    github: {
      type: 'http',
      url: 'https://api.githubcopilot.com/mcp/',
      headers: { Authorization: `Bearer ${githubToken}` },
    },
    eslint: {
      type: 'stdio',
      command: 'npx',
      args: ['@eslint/mcp'],
    },
  } as NonNullable<Options['mcpServers']>;
}
