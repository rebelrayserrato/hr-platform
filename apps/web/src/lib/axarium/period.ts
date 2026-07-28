// Billing-period helpers. A "period" is the current calendar month in UTC —
// the window over which an agent's spend is summed and compared to its
// monthlyBudget. Kept in one place so budget checks (runs.ts) and reporting
// (agents.ts, costs) agree on the boundary.

/** Start (inclusive) of the current monthly period, in UTC. */
export function currentPeriodStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Exclusive end of the current monthly period (start of next month), in UTC. */
export function currentPeriodEnd(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}
