
import type { Options } from '@anthropic-ai/claude-agent-sdk';


export function createMcpServers(): NonNullable<Options['mcpServers']> {
  const githubToken = process.env.GITHUB_TOKEN;

  if (!githubToken) {
    throw new Error('GITHUB_TOKEN is missing. Add it to your .env file.');
  }

  return {
    
    github: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-github'],
      env: {
        GITHUB_PERSONAL_ACCESS_TOKEN: githubToken,
      },
    },

    // ESLint MCP Server
    eslint: {
      type: 'stdio',
      command: 'npx',
      args: ['@eslint/mcp'],
    },
   } as NonNullable<Options['mcpServers']>;
}
