import { index, numeric, pgTable, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { authUsers } from "../auth/model.js"
import { branches, items } from "../uploads/model.js"
import type { IndentStatusValue } from "./enums.js"

/**
 * A branch's request to buy items (the "Indent"). Raised by a branch_user from the Purchase Sheet,
 * reviewed by a super_admin against vendor prices drawn from past purchases (`purchase_lines`).
 * Vendor choice and the actual order both happen outside this system, so nothing about a chosen
 * vendor is stored — only who asked for what, and whether it has been ordered yet.
 */
export const indents = pgTable(
  "indents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Human-friendly running number shown as "IND-00042" — the uuid stays the real key.
    indentNo: serial("indent_no").notNull().unique(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => authUsers.id),
    status: text("status").notNull().$type<IndentStatusValue>(),
    note: text("note"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    orderedAt: timestamp("ordered_at", { withTimezone: true }),
    orderedByUserId: uuid("ordered_by_user_id").references(() => authUsers.id),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Both list views (a branch's own indents / every indent for the super admin, newest first,
    // optionally by status) are served from these without a sort step.
    index("indents_branch_submitted_idx").on(table.branchId, table.submittedAt),
    index("indents_status_submitted_idx").on(table.status, table.submittedAt),
  ],
)

export type IndentDocument = typeof indents.$inferSelect
export type NewIndentDocument = typeof indents.$inferInsert

export const indentLines = pgTable(
  "indent_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    indentId: uuid("indent_id")
      .notNull()
      .references(() => indents.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    qty: numeric("qty", { precision: 14, scale: 2, mode: "number" }).notNull(),
    // The branch's stock of this item when the indent was raised (from its latest Stock upload) —
    // frozen so the reviewer sees what the branch saw, not whatever later uploads say. Null when the
    // branch had no Stock row for the item at all (e.g. a brand-new item for that branch).
    stockAtRequest: numeric("stock_at_request", { precision: 14, scale: 2, mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("indent_lines_indent_item_unique").on(table.indentId, table.itemId)],
)

export type IndentLineDocument = typeof indentLines.$inferSelect
export type NewIndentLineDocument = typeof indentLines.$inferInsert
