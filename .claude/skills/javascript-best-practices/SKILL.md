---
name: javascript-best-practices
description: Practical JavaScript and TypeScript review guidance for correctness, readability, maintainability, and testing.
---

# JavaScript and TypeScript best practices

- Prefer explicit types at public boundaries and narrow unknown values before use.
- Use async/await consistently; avoid unhandled promises and unnecessary concurrency.
- Keep functions focused, avoid hidden side effects, and remove duplicated logic when safe.
- Validate external input and handle null, undefined, empty, and boundary values.
- Prefer immutable data transformations where they improve clarity.
- Consider runtime compatibility and avoid introducing dependencies without a clear benefit.
- Report only actionable issues supported by the changed code and cite exact file and line evidence.
