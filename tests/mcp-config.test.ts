
import { afterEach, describe, expect, it } from 'vitest';
import { createMcpServers } from '../src/config/mcp.config.js';

afterEach(() => {
  delete process.env.GITHUB_TOKEN;
});

describe('MCP configuration', () => {
  it('requires a GitHub token without embedding a secret', () => {
    expect(() => createMcpServers()).toThrow(/GITHUB_TOKEN/);
  });

  it('configures GitHub stdio MCP and the official ESLint MCP package', () => {
    process.env.GITHUB_TOKEN = 'test-token';

    const servers = createMcpServers();

    // Verify GitHub MCP configuration
    expect(servers.github).toMatchObject({
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-github'],
      env: {
        GITHUB_PERSONAL_ACCESS_TOKEN: 'test-token',
      },
    });

    // Verify ESLint MCP configuration
    expect(servers.eslint).toMatchObject({
      type: 'stdio',
      command: 'npx',
      args: ['@eslint/mcp'],
    });
  });
});
