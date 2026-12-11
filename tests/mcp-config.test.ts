import { afterEach, describe, expect, it } from 'vitest';
import { createMcpServers } from '../src/config/mcp.config.js';

afterEach(() => { delete process.env.GITHUB_TOKEN; });

describe('MCP configuration', () => {
  it('requires a GitHub token without embedding a secret', () => {
    expect(() => createMcpServers()).toThrow(/GITHUB_TOKEN/);
  });
  it('configures GitHub HTTP MCP and the official ESLint MCP package', () => {
    process.env.GITHUB_TOKEN = 'test-token';
    const servers = createMcpServers();
    expect(servers.github).toMatchObject({ type: 'http', url: 'https://api.githubcopilot.com/mcp/' });
    expect(servers.eslint).toMatchObject({ type: 'stdio', command: 'npx', args: ['@eslint/mcp'] });
  });
});
