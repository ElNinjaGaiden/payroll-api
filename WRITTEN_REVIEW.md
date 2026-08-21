## Observations
- No scheme validation for API inputs (zod or similar)
   - It is cheaper resource wise and let the API to more explicit to consumers when it is about input issues
   - Let the next layers be typesafe after scheme validation pass and we safely parse inputs
   - I would include zod validation as middleware
- Lack of error handling strategy 
   - Avoids to bubble up more information that required to API consumers
   - Inlcude any logging library that support different transports schemes, Winston, for instance
- Possible parallel insert for payroll items when posting a payroll cycle?
   - It seems the ORM insert function supports insert an array of values in a single shot.
- The approve-payroll does two calls to the db, it can be done in one single call
   - The update function can be used with the `returning` clause to fetch the updated row in one single db trip
- Minor thing but whatever: two different deconstruct operations from `scheme` in `server.ts`
   - I know it is not the end of the world, but sorry, I'm a little TOC when it is about code cleaness
- The `getPayItemsByCycle` endpoint does a lot of trips to the database, bad for performance
   - It can be done with a `join` clause
- The `buildGlobalSummary` function is also quite inneficient
   - A raw sql statement can do the job on one single query
   - There is a non used query to fetch employee information

## Part 2 — Company-wide payroll summary

Extended `/reports/global-summary` to aggregate in a single `SUM(...) FILTER (WHERE type = ...)` query grouped by currency. I did not collapse EUR/GBP/USD into one number: there is no FX rate in this service, and mixing them would be a finance-facing bug. Draft cycles are included because the brief asked for totals across all cycles and pay items already belong to a cycle; if Finance later wants only approved/paid runs, that is a `WHERE status IN (...)` on a join, not a new report. Unknown `type` values are ignored by the FILTER clauses, so they cannot inflate a bucket.