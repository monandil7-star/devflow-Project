---
name: security-analysis
description: Security-focused code review guidance for common application vulnerabilities and secure defaults.
---

# Security analysis

Inspect changed code for:

- Authentication and authorization bypasses, including object-level access checks.
- Injection risks in SQL, shell commands, templates, and dynamic evaluation.
- Secret exposure, insecure logging, and unsafe handling of tokens or credentials.
- Path traversal, unsafe file uploads, SSRF, open redirects, and insecure deserialization.
- Missing input validation, weak cryptography, and insecure transport/configuration.
- Race conditions and trust-boundary mistakes that could expose or corrupt data.

For every finding, explain exploitability and impact, identify the exact changed-file line, assign severity, and recommend a concrete fix. Do not infer vulnerabilities without evidence.
