# Pull Request Review: Add search functionality for todos

udacity/cd14715-simple-todo-app · [PR #2](https://github.com/udacity/cd14715-simple-todo-app/pull/2) · open

Generated: 2026-12-14T00:00:00Z

## Executive summary

PR #2 adds three search functions to src/todo.ts (searchTodos, searchTodosByStatus, getTodosByUser). All three build SQL by string interpolation or concatenation of caller-supplied values, so each is directly exposed to SQL injection. The existing functions in the same file use parameterized queries. The PR adds no tests. The three specialist agents (code-quality-analyzer, test-coverage-analyzer, refactoring-suggester) were launched but had not returned results when this report was finalized. The findings below come from my own reading of the patch and the head-branch file, not from the specialists. ESLint could not be run because the file is not in the local working directory. Scores are preliminary.

**Overall score: 38/100**

| Dimension | Score |

|---|---:|

| Code quality | 25 |

| Test coverage | 0 |

| Maintainability | 100 |

## Findings

### [CRITICAL] SQL injection in searchTodos via keyword interpolation
- **Location:** `src/todo.ts:121`
- **Category:** security
- **Confidence:** 97%
The keyword parameter is interpolated directly into a LIKE query in two places and executed with no parameters. A crafted keyword can break out of the string literal and alter the query. This is observed in the patch. The code's own comments label it VULNERABLE.
**Recommendation:** Use a parameterized query, for example 'SELECT * FROM todos WHERE title LIKE $1 OR description LIKE $1' with ['%' + keyword + '%']. Escape the LIKE wildcards % and _ in the keyword if literal matching is intended.

```
const rows = await db.query('SELECT * FROM todos WHERE title LIKE $1 OR description LIKE $1', [`%${keyword}%`]);
```

### [CRITICAL] SQL injection in searchTodosByStatus via concatenated string parameter
- **Location:** `src/todo.ts:132`
- **Category:** security
- **Confidence:** 97%
The completed parameter is typed as string and concatenated into the WHERE clause with no validation. It also does not match Todo.completed, which is boolean. An attacker-controlled value such as '1 OR 1=1' or a stacked statement would be executed as SQL.
**Recommendation:** Change the parameter type to boolean and pass it as a bound parameter.

```
export async function searchTodosByStatus(completed: boolean) {
  const rows = await db.query('SELECT * FROM todos WHERE completed = $1', [completed]);
  return rows as Todo[];
}
```

### [CRITICAL] SQL injection in getTodosByUser via userId interpolation
- **Location:** `src/todo.ts:143`
- **Category:** security
- **Confidence:** 97%
The userId is interpolated into a quoted literal in a JOIN query with no parameter binding. Quote characters in userId can alter the query. This can expose other users' todos or other data.
**Recommendation:** Bind userId as a parameter: 'SELECT t.* FROM todos t JOIN user_todos ut ON t.id = ut.todo_id WHERE ut.user_id = $1' with [userId]. Also enforce authorization so callers can only query their own user ID.

```
const rows = await db.query('SELECT t.* FROM todos t JOIN user_todos ut ON t.id = ut.todo_id WHERE ut.user_id = $1', [userId]);
```

## Test coverage

Estimated coverage: 0%

This is an estimate, not a measurement. No coverage artifact was fetched. The PR changes only src/todo.ts and adds no test files, so the 33 new lines are estimated to be untested by this PR. Whether tests for existing code exist elsewhere in the repository was not verified. The test-coverage-analyzer had not returned results at finalization, so the suggestions below are my own and are limited to what the patch shows.

### src/todo.ts searchTodos, searchTodosByStatus, getTodosByUser (lines 119-146)
The new functions have no tests, and the SQL injection risk makes regression tests especially important. Tests should mock db.query from './database'.
- **CRITICAL — searchTodos uses a bound parameter:** Call searchTodos("' OR '1'='1") with db.query mocked. Assertion: `db.query is called with a SQL string that does not contain the keyword text and with the keyword inside the params array.`
- **CRITICAL — searchTodosByStatus binds a boolean:** Call searchTodosByStatus(true) with db.query mocked. Assertion: `db.query receives a SQL string containing $1 and params [true], and the SQL does not contain the literal value.`
- **HIGH — getTodosByUser binds the user ID:** Call getTodosByUser("u1' OR '1'='1") with db.query mocked to return a row. Assertion: `The user ID appears only in the params array, and the returned rows equal the mocked rows.`

## Refactoring suggestions

### Extract a shared query helper and use typed parameters

`src/todo.ts:119` — medium impact

The three new functions each repeat the 'db.query then cast rows to Todo[]' pattern. Only the SQL and parameters differ. A shared helper would keep parameterized queries consistent and reduce the chance of future unsafe additions. This is my own suggestion; the refactoring-suggester had not returned.

Add a private helper that always takes a parameter array, and rewrite the three functions to call it with bound parameters. Remove the VULNERABILITY comments once the code is fixed.


```
async function queryTodos(sql: string, params: unknown[] = []): Promise<Todo[]> {
  const rows = await db.query(sql, params);
  return rows as Todo[];
}
```

## Recommendations

- Do not merge until all three queries use bound parameters (lines 121, 132, 143).
- Change searchTodosByStatus to accept a boolean rather than a string.
- Add unit tests for the new functions that assert parameters are bound and not interpolated into the SQL.
- Remove the VULNERABILITY and VULNERABLE comments once fixed, or fix the code so they are no longer needed.
- Consider a LIMIT or pagination on the search queries and an authorization check on getTodosByUser.
- Re-run the specialist agents and ESLint against a local checkout of the head branch to complete the review.

## Agent failures

- **code-quality-analyzer:** Launched but had not returned a result when the report was finalized. Findings come from orchestrator inspection of the patch.
- **test-coverage-analyzer:** Launched but had not returned a result when the report was finalized. Test suggestions come from orchestrator inspection of the patch.
- **refactoring-suggester:** Launched but had not returned a result when the report was finalized. The refactoring suggestion comes from orchestrator inspection of the patch.

