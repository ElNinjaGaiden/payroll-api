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

## Part 2 — Company-wide payroll summary

Extended `/reports/global-summary` to aggregate in a single `SUM(...) FILTER (WHERE type = ...)` query grouped by currency. I did not collapse EUR/GBP/USD into one number: there is no FX rate in this service, and mixing them would be a finance-facing bug. Draft cycles are included because the brief asked for totals across all cycles and pay items already belong to a cycle; if Finance later wants only approved/paid runs, that is a `WHERE status IN (...)` on a join, not a new report. Unknown `type` values are ignored by the FILTER clauses, so they cannot inflate a bucket.

## Notes of my approach
- I started by looking at the `server.ts` file, I figured out this exercise is mostly database based so, I inspected endpoint by endpoint, mostly reading the queries, while in parallel, inspected the schema, to understand the possible reasons of the queries being written as they are, and also possible improvements
- All of that after the first observations I made generally speaking, like the lack of validations for inputs or error handling.
- I did use AI to implement the Part 2. Cursor to be exact. Since the requirement was quite simple, and the major change would be in the existing `buildGlobalSummary`,
I prepared a prompt asking Cursor to read the requirement, to consider my observations about the inefficiency in that specific function to take into account in the changes to be done.
