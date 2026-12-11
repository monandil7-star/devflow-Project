# DevFlow — Multi-Agent GitHub Pull Request Reviewer

A TypeScript implementation of the DevFlow assignment. It uses the Claude Agent SDK, GitHub MCP, ESLint MCP, three specialist subagents, Claude Skills, Zod structured output, and JSON/Markdown/HTML report generation.

## Requirements

- Node.js 20 or later and npm.
- Anthropic API key.
- GitHub personal access token with read access to `udacity/cd14715-simple-todo-app` (or the repository being reviewed).
- Network access to the Anthropic API, GitHub MCP, and npm on first install.

## Install (important for the VS Code errors)

Open the extracted **project root**, the folder that contains `package.json`. Do not run npm commands from `tests/` or `src/`.

```bash
cd devflow-reviewer-fixed
npm install
```

The project declares the SDK and Node typings, and aligns Zod with the SDK's peer dependency:

- `@anthropic-ai/claude-agent-sdk` — Claude Agent SDK and its TypeScript declarations.
- `@types/node` plus `types: ["node"]` in `tsconfig.json` — Node globals such as `process`.
- `zod@^4.0.0` — matches the Claude Agent SDK 0.3.341 peer dependency. The project uses Zod 4's native `z.toJSONSchema()`; `zod-to-json-schema` (a Zod 3-era converter) has been removed.

Verify that npm installed them:

```bash
npm ls @anthropic-ai/claude-agent-sdk @types/node
```

If VS Code still shows stale red squiggles after installation, run **TypeScript: Restart TS Server** from the Command Palette and ensure VS Code opened the project root.

## Configure credentials

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
ANTHROPIC_API_KEY=your_anthropic_api_key
GITHUB_TOKEN=your_github_token
CLAUDE_MODEL=claude-sonnet-4-5
OUTPUT_DIR=reports
```

Never commit `.env` or paste API keys into source files. The `.gitignore` excludes it.

## Verify the success criteria

Run from the project root:

```bash
npm run build
npm test
npm run dev -- --owner udacity --repo cd14715-simple-todo-app --pr 1
```

The third command performs a live review and requires valid credentials and MCP access. To generate all nine required reports in one run:

```bash
npm run review:required
```

This reviews PR #1, #2, and #3 sequentially and writes:

```text
reports/
  pr-1.json   pr-1.md   pr-1.html
  pr-2.json   pr-2.md   pr-2.html
  pr-3.json   pr-3.md   pr-3.html
```

The report content is fetched and analyzed at runtime. This ZIP does not include fabricated findings or placeholder reports. A live run needs working Anthropic and GitHub credentials.

## Architecture

- `src/config/mcp.config.ts`: GitHub hosted MCP endpoint and locally installed official ESLint MCP server (`@eslint/mcp`).
- `src/agents/`: three `AgentDefinition`s, each using `model: 'inherit'`, least-privilege tools, and Claude Skills.
- `src/prompts/`: focused instructions and output contracts for the orchestrator and specialists.
- `src/orchestrator.ts`: SDK `query()`, MCP configuration, Task/Agent delegation, JSON Schema output, Zod validation, deterministic scoring, retry/timeout, and rate limiting.
- `src/schemas/review.schema.ts`: Zod runtime contract for the complete report.
- `src/utils/`: custom errors, exponential backoff with jitter, `Promise.race` timeout, and sliding-window request/token limiter with concurrency control.
- `src/report-generator.ts`: escaped HTML, readable Markdown, and schema-shaped JSON output.
- `src/run-required-reviews.ts`: sequential runner for the three required PRs.

## Notes

- The system is read-only: it does not approve, merge, comment on, or modify pull requests.
- Coverage is an estimate unless a real coverage artifact is available. Agents are instructed not to invent evidence or line numbers.
- MCP tool availability depends on token permissions and provider configuration. Verify GitHub repository read access and Anthropic API access if a live review fails.
- The orchestrator registers all three subagents and explicitly enables Task/Agent delegation. Each subagent receives the Skill tool and preloaded skill names; the skill files are in `.claude/skills/`.
