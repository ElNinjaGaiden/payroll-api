## Observations
- No schema validation for API inputs (zod or similar)
   - It is cheaper resource-wise and lets the API be more explicit to consumers when it is about input issues
   - Let the next layers be type-safe after schema validation passes and we safely parse inputs
   - I would include zod validation as middleware
- Lack of error handling strategy
   - Avoids bubbling up more information than required to API consumers
   - Include any logging library that supports different transport schemes, Winston, for instance
- Possible parallel insert for payroll items when posting a payroll cycle?
   - It seems the ORM insert function supports insert an array of values in a single shot.
- The approve-payroll does two calls to the db, it can be done in one single call
   - The update function can be used with the `returning` clause to fetch the updated row in one single db trip
- Minor thing but whatever: two different destructure operations from `schema` in `server.ts`
   - I know it is not the end of the world, but sorry, I'm a little OCD when it is about code cleanliness
- The `getPayItemsByCycle` endpoint does a lot of trips to the database, bad for performance
   - It can be done with a `join` clause
- The `buildGlobalSummary` function is also quite inefficient
   - A raw sql statement can do the job on one single query
   - There is an unused query to fetch employee information
- Eventually, as the database grows, it will be good to review the need for indexes on the tables that grow fastest

## Part 2 — Company-wide payroll summary

Extended `/reports/global-summary` to aggregate in a single `SUM(...) FILTER (WHERE type = ...)` query grouped by currency. I did not collapse EUR/GBP/USD into one number: there is no FX rate in this service, and mixing them would be a finance-facing bug. Draft cycles are included because the brief asked for totals across all cycles and pay items already belong to a cycle; if Finance later wants only approved/paid runs, that is a `WHERE status IN (...)` on a join, not a new report. Unknown `type` values are ignored by the FILTER clauses, so they cannot inflate a bucket.

## Notes of my approach
- I started by looking at the `server.ts` file, I figured out this exercise is mostly database based so, I inspected endpoint by endpoint, mostly reading the queries, while in parallel, inspected the schema, to understand the possible reasons of the queries being written as they are, and also possible improvements
- All of that after the first observations I made generally speaking, like the lack of validations for inputs or error handling.
- I did use AI to implement the Part 2. Cursor to be exact. Since the requirement was quite simple, and the major change would be in the existing `buildGlobalSummary`,
I prepared a prompt asking Cursor to read the requirement, to consider my observations about the inefficiency in that specific function to take into account in the changes to be done.

## Notes on Option B of Part 2
- I talked a little bit about it with Cursor and, even though I had the time, I decided to leave it out because I feel that instead of just doing it, it provides a nice space to talk during the Review Session. Here are the considerations and trade-offs we discussed:

```
**Not very complex as code. More complex as a product decision than Option A was.** The state machine itself is a small map and a couple of guards. The time cost is the edge cases and the existing tests, which currently assume you can jump `draft → approved` and still add pay items afterwards.

What is already there:

- Cycles already have `status`, default `draft`.
- Create always starts as `draft`.
- `POST /payroll-cycles/:id/approve` blindly sets `approved`. It does not check the current status and it skips `processing`.
- `POST /pay-items` never looks at cycle status.
- Seed data only uses `draft` and `approved`. There is no `processing` or `paid`.

A tight version that fits the 1-hour budget is:

1. A legal-transition map: `draft → processing → approved → paid`.
2. A transition endpoint (or keep `/approve` and add the missing steps).
3. Reject anything else with `400`/`409` (skip, reverse, unknown cycle).
4. Block `POST /pay-items` once status is `approved` or `paid`. `processing` can stay writable; the brief only locks items after approve.
5. Tests for the happy path, an illegal skip, and a rejected insert on an approved cycle.

That is maybe **45–75 minutes** if you keep the scope tight. It is more files and more tests than Option A, but it is not a schema redesign. `status` is already a string column; you do not need a migration for this exercise.

The things that actually take thought:

- **Existing tests will fight you.** `E5` approves cycle 2 from `draft`. `E7` then posts a pay item to that same cycle. Your Option A test posts an earning to cycle 3, which is already `approved` in seed. A correct lock would fail those tests unless you update them (create a fresh draft cycle, or move the insert before approve).
- **Read-only is underspecified.** There is no PATCH/DELETE for pay items today, so “read-only” currently means “no new inserts.” Worth saying that in the note. You do not need to invent update/delete endpoints just to lock them.
- **`/approve` vs a generic transition.** Keeping `/approve` is nicer for the existing test, but then it should only work from `processing`, not from `draft`. That is the whole point of “only legal transitions.”
- **No reverse, no skip.** `paid → draft` and `draft → approved` should fail. Missing cycle should fail. Approving twice should fail.
- **Concurrency** is a nice mention, not something you need to implement. A single `UPDATE ... WHERE id = ? AND status = ?` is enough to show you thought about it.

The interesting interview answer is not the map. It is: lock at `approved` not `paid`, leave `processing` editable, do not skip `processing`, and call out that the current suite writes to approved cycles.
```

Again, I see all those changes as quite "simple", either to be done manually or with AI, but for the sake of keeping the conversation open, I will leave it out for now.
