import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReviewReport } from './schemas/review.schema.js';

const esc = (value: string): string => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

export class ReportGenerator {
  constructor(private readonly outputDir = process.env.OUTPUT_DIR || 'reports') {}

  async generate(report: ReviewReport): Promise<string[]> {
    await mkdir(this.outputDir, { recursive: true });
    const base = `pr-${report.pullRequest.number}`;
    const files = [
      path.join(this.outputDir, `${base}.json`),
      path.join(this.outputDir, `${base}.md`),
      path.join(this.outputDir, `${base}.html`),
    ];
    try {
      await Promise.all([
        writeFile(files[0]!, `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
        writeFile(files[1]!, this.toMarkdown(report), 'utf8'),
        writeFile(files[2]!, this.toHtml(report), 'utf8'),
      ]);
    } catch (error) {
      throw new Error(`Could not write PR #${report.pullRequest.number} reports: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    return files;
  }

  toMarkdown(report: ReviewReport): string {
    const findings = report.findings.length
      ? report.findings.map(finding => [
          `### [${finding.severity.toUpperCase()}] ${finding.title}`,
          `- **Location:** \`${finding.location.path}:${finding.location.startLine}\``,
          `- **Category:** ${finding.category}`,
          `- **Confidence:** ${(finding.confidence * 100).toFixed(0)}%`,
          '', finding.description, '', `**Recommendation:** ${finding.recommendation}`,
          finding.codeExample ? `\n\`\`\`\n${finding.codeExample}\n\`\`\`` : '',
        ].filter(Boolean).join('\n')).join('\n\n')
      : 'No evidence-backed code findings were identified.';

    const tests = report.testCoverage.suggestions.length
      ? report.testCoverage.suggestions.map(suggestion => [
          `### ${suggestion.target}`, suggestion.rationale,
          ...suggestion.testCases.map(test => `- **${test.priority.toUpperCase()} — ${test.name}:** ${test.scenario} Assertion: \`${test.assertion}\``),
        ].join('\n')).join('\n\n')
      : 'No additional test cases were suggested by the test agent.';

    const refactorings = report.refactoringSuggestions.length
      ? report.refactoringSuggestions.map(item => [
          `### ${item.title}`, `\`${item.location.path}:${item.location.startLine}\` — ${item.impact} impact`,
          item.rationale, item.suggestedChange,
          item.codeExample ? `\n\`\`\`\n${item.codeExample}\n\`\`\`` : '',
        ].filter(Boolean).join('\n\n')).join('\n\n')
      : 'No evidence-backed refactoring opportunities were identified.';

    return [
      `# Pull Request Review: ${report.pullRequest.title}`,
      `${report.repository.owner}/${report.repository.name} · [PR #${report.pullRequest.number}](${report.pullRequest.url}) · ${report.pullRequest.state}`,
      `Generated: ${report.generatedAt}`,
      '## Executive summary', report.executiveSummary,
      `**Overall score: ${report.overallScore}/100**`,
      '| Dimension | Score |', '|---|---:|',
      `| Code quality | ${report.scoreBreakdown.codeQuality} |`,
      `| Test coverage | ${report.scoreBreakdown.testCoverage} |`,
      `| Maintainability | ${report.scoreBreakdown.maintainability} |`,
      '## Findings', findings,
      '## Test coverage',
      `Estimated coverage: ${report.testCoverage.estimatedCoveragePercent}%`,
      report.testCoverage.summary, tests,
      '## Refactoring suggestions', refactorings,
      '## Recommendations', report.recommendations.length ? report.recommendations.map(x => `- ${x}`).join('\n') : 'No additional recommendations.',
      '## Agent failures', report.agentFailures.length ? report.agentFailures.map(x => `- **${x.agent}:** ${x.message}`).join('\n') : 'None.',
      '',
    ].join('\n\n');
  }

  toHtml(report: ReviewReport): string {
    const findingCards = report.findings.map(finding => `
      <article class="finding">
        <div class="meta"><span class="severity ${esc(finding.severity)}">${esc(finding.severity.toUpperCase())}</span><span>${esc(finding.category)}</span><span>${esc(finding.location.path)}:${finding.location.startLine}</span></div>
        <h3>${esc(finding.title)}</h3><p>${esc(finding.description)}</p>
        <p><strong>Recommendation:</strong> ${esc(finding.recommendation)}</p>
        ${finding.codeExample ? `<pre><code>${esc(finding.codeExample)}</code></pre>` : ''}
      </article>`).join('') || '<p>No evidence-backed code findings were identified.</p>';

    const testCards = report.testCoverage.suggestions.map(suggestion => `
      <article class="item"><h3>${esc(suggestion.target)}</h3><p>${esc(suggestion.rationale)}</p>
      <ul>${suggestion.testCases.map(test => `<li><strong>${esc(test.priority.toUpperCase())} — ${esc(test.name)}</strong>: ${esc(test.scenario)}<br><code>Assert: ${esc(test.assertion)}</code></li>`).join('')}</ul></article>`).join('') || '<p>No additional test cases were suggested.</p>';

    const refactorCards = report.refactoringSuggestions.map(item => `
      <article class="item"><h3>${esc(item.title)}</h3><p class="meta">${esc(item.location.path)}:${item.location.startLine} · ${esc(item.impact)} impact</p>
      <p>${esc(item.rationale)}</p><p>${esc(item.suggestedChange)}</p>
      ${item.codeExample ? `<pre><code>${esc(item.codeExample)}</code></pre>` : ''}</article>`).join('') || '<p>No evidence-backed refactoring opportunities were identified.</p>';

    const recommendations = report.recommendations.map(item => `<li>${esc(item)}</li>`).join('') || '<li>No additional recommendations.</li>';
    const failures = report.agentFailures.map(item => `<li><strong>${esc(item.agent)}:</strong> ${esc(item.message)}</li>`).join('') || '<li>None.</li>';
    const pr = report.pullRequest;

    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PR #${pr.number} Review — ${esc(report.repository.name)}</title>
<style>
:root{color-scheme:light;--ink:#182230;--muted:#5c6675;--line:#e3e8ef;--panel:#f7f9fc;--accent:#3457d5}
*{box-sizing:border-box}body{font:16px/1.65 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);max-width:1040px;margin:36px auto;padding:0 24px}
a{color:var(--accent)}header{border-bottom:1px solid var(--line);padding-bottom:22px}h1{font-size:2rem;line-height:1.2;margin:.3em 0}h2{margin-top:2.2em;border-bottom:1px solid var(--line);padding-bottom:8px}h3{line-height:1.35;margin:.3em 0}.muted,.meta{color:var(--muted);font-size:.92rem}.score{font-size:2rem;font-weight:700}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}.tile,.finding,.item{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px;margin:12px 0}.meta{display:flex;gap:12px;flex-wrap:wrap}.severity{font-weight:700}.critical,.high{color:#b42318}.medium{color:#a15c00}.low,.info{color:#276749}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#111827;color:#f9fafb;padding:14px;border-radius:8px}code{overflow-wrap:anywhere}li{margin:7px 0}
</style></head><body>
<header><p class="muted">${esc(report.repository.owner)}/${esc(report.repository.name)} · <a href="${esc(pr.url)}">Pull request #${pr.number}</a> · ${esc(pr.state)}</p>
<h1>${esc(pr.title)}</h1><p class="muted">Author: ${esc(pr.author)} · ${esc(pr.baseBranch)} ← ${esc(pr.headBranch)} · Generated ${esc(report.generatedAt)}</p>
<p class="score">${report.overallScore}/100 <span class="muted">overall score</span></p></header>
<section><h2>Executive summary</h2><p>${esc(report.executiveSummary)}</p><div class="grid">
<div class="tile"><strong>Code quality</strong><div class="score">${report.scoreBreakdown.codeQuality}</div></div>
<div class="tile"><strong>Test coverage</strong><div class="score">${report.scoreBreakdown.testCoverage}</div></div>
<div class="tile"><strong>Maintainability</strong><div class="score">${report.scoreBreakdown.maintainability}</div></div></div></section>
<section><h2>Code findings (${report.findings.length})</h2>${findingCards}</section>
<section><h2>Test coverage (${report.testCoverage.estimatedCoveragePercent}% estimated)</h2><p>${esc(report.testCoverage.summary)}</p>${testCards}</section>
<section><h2>Refactoring suggestions (${report.refactoringSuggestions.length})</h2>${refactorCards}</section>
<section><h2>Recommendations</h2><ul>${recommendations}</ul></section>
<section><h2>Agent failures</h2><ul>${failures}</ul></section>
</body></html>`;
  }
}
