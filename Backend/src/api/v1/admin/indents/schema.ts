import { z } from "zod"

import { INDENT_PAGE_SIZE_DEFAULT, INDENT_PAGE_SIZE_MAX, ITEM_PAGE_SIZE_DEFAULT, ITEM_PAGE_SIZE_MAX, MAX_INDENT_LINES } from "./constants.js"
import { IndentStatus, type IndentStatusValue } from "./enums.js"

// Same-literal tuple cast as `expenses/schema.ts`, so `z.enum` keeps the real union instead of `string`.
const statusValues = Object.values(IndentStatus) as [IndentStatusValue, ...IndentStatusValue[]]

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A valid date is required")

export const purchaseSheetQuerySchema = z.object({
  search: z.string().trim().optional(),
  company: z.string().trim().min(1).optional(),
  cursor: z.string().optional(),
  pageSize: z.coerce.number().int().min(1).max(ITEM_PAGE_SIZE_MAX).default(ITEM_PAGE_SIZE_DEFAULT),
})

export const createIndentSchema = z.object({
  note: z.string().trim().max(1000).optional(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid("Invalid item"),
        qty: z.coerce.number().positive("Quantity must be greater than 0"),
      }),
    )
    .min(1, "Add at least one item")
    .max(MAX_INDENT_LINES, `An indent can have at most ${MAX_INDENT_LINES} items`)
    .refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length, "Each item can appear only once"),
})

export const indentFiltersSchema = z.object({
  branchId: z.string().uuid().optional(),
  status: z.enum(statusValues).optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  cursor: z.string().optional(),
  pageSize: z.coerce.number().int().min(1).max(INDENT_PAGE_SIZE_MAX).default(INDENT_PAGE_SIZE_DEFAULT),
})

export const indentIdParamSchema = z.object({
  id: z.string().uuid("Invalid indent id"),
})
