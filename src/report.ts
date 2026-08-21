import { sql } from 'drizzle-orm';
import { db, schema } from './db/index.js';

const { payItems } = schema;

const sumByType = (type: 'earning' | 'deduction' | 'employer_cost') =>
  sql`coalesce(sum(${payItems.amount}) filter (where ${payItems.type} = ${type}), 0)`.mapWith(Number);

export function buildGlobalSummary() {
  const totalsByCurrency = db
    .select({
      currency: payItems.currency,
      totalEarnings: sumByType('earning'),
      totalDeductions: sumByType('deduction'),
      totalEmployerCost: sumByType('employer_cost'),
    })
    .from(payItems)
    .groupBy(payItems.currency)
    .orderBy(payItems.currency)
    .all();

  return { totalsByCurrency };
}
