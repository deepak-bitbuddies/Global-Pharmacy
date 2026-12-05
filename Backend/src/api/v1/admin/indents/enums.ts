/**
 * Submitted -> Ordered is the whole lifecycle: the operator submits, the super admin reviews the
 * vendor prices and places the order *outside* this system, then marks it Ordered here so the branch
 * can see it was handled. Cancelled is only reachable from Submitted.
 */
export const IndentStatus = {
  Submitted: "submitted",
  Ordered: "ordered",
  Cancelled: "cancelled",
} as const
export type IndentStatusValue = (typeof IndentStatus)[keyof typeof IndentStatus]
