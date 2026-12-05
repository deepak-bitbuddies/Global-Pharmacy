import { and, asc, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm"

import { db, type DbOrTransaction } from "../../../../core/database/db.js"
import { decodeCursor } from "../../../../shared/helpers/cursor.js"
import { authUsers } from "../auth/model.js"
import { normalizeItemName } from "../uploads/parsers/parse-utils.js"
import { branches, items, purchaseLines, stockSnapshots } from "../uploads/model.js"
import { BUSINESS_TIMEZONE } from "./constants.js"
import type { IndentFilters, PurchaseSheetFilters } from "./dto.js"
import { IndentStatus } from "./enums.js"
import { indentLines, indents, type IndentDocument } from "./model.js"

// ---- Branch stock (from the branch's latest Stock upload) ----
//
// Every query here is a single round trip on purpose: the database is remote, so a ~250 ms network
// hop costs far more than any of these queries do (all run in single-digit milliseconds).

/**
 * Per-item stock on the branch's most recent Stock upload — summed because one item can span
 * several batch rows. The latest date is a subquery (an index-only backward scan on
 * `stock_snapshots_branch_idx`) rather than a separate lookup, saving a whole round trip.
 */
function latestBranchStock(branchId: string, itemIds?: string[]) {
  const latestDate = sql`(select max(latest.as_of_date) from ${stockSnapshots} as latest where latest.branch_id = ${branchId})`
  return db.$with("branch_stock").as(
    db
      .select({ itemId: stockSnapshots.itemId, qty: sql<number>`sum(${stockSnapshots.currentStock})`.mapWith(Number).as("qty") })
      .from(stockSnapshots)
      .where(
        and(
          eq(stockSnapshots.branchId, branchId),
          eq(stockSnapshots.asOfDate, latestDate),
          isNotNull(stockSnapshots.itemId),
          itemIds ? inArray(stockSnapshots.itemId, itemIds) : undefined,
        ),
      )
      .groupBy(stockSnapshots.itemId),
  )
}

export async function findBranchStockForItems(branchId: string, itemIds: string[]): Promise<Map<string, number>> {
  if (itemIds.length === 0) return new Map()
  const stock = latestBranchStock(branchId, itemIds)
  const rows = await db.with(stock).select({ itemId: stock.itemId, qty: stock.qty }).from(stock)
  return new Map(rows.filter((row): row is { itemId: string; qty: number } => row.itemId !== null).map((row) => [row.itemId, row.qty]))
}

// ---- Purchase Sheet ----

type ItemCursor = { n: string; id: string }

function purchaseSheetClauses(filters: PurchaseSheetFilters): SQL[] {
  const clauses: SQL[] = []
  const search = filters.search?.trim()
  if (search) {
    // Both columns carry trigram indexes, so "contains" stays an index lookup on the whole item master.
    clauses.push(or(ilike(items.normalizedName, `%${normalizeItemName(search)}%`), ilike(items.code, `%${search}%`)) as SQL)
  }
  if (filters.company) clauses.push(eq(items.company, filters.company))
  return clauses
}

/** One keyset page of the full item master, alphabetical, with the branch's current stock alongside. */
export async function getPurchaseSheetPage(filters: PurchaseSheetFilters) {
  const clauses = purchaseSheetClauses(filters)
  const cursor = decodeCursor<ItemCursor>(filters.cursor)
  const pageClauses = cursor ? [...clauses, sql`(${items.normalizedName}, ${items.id}) > (${cursor.n}, ${cursor.id}::uuid)`] : clauses
  const stock = latestBranchStock(filters.branchId)

  const [rows, [countRow]] = await Promise.all([
    db
      .with(stock)
      .select({
        itemId: items.id,
        code: items.code,
        name: items.name,
        normalizedName: items.normalizedName,
        unit: items.unit,
        company: items.company,
        currentStock: stock.qty,
      })
      .from(items)
      .leftJoin(stock, eq(stock.itemId, items.id))
      .where(and(...pageClauses))
      .orderBy(asc(items.normalizedName), asc(items.id))
      .limit(filters.pageSize + 1),
    db.select({ total: sql<number>`count(*)`.mapWith(Number) }).from(items).where(and(...clauses)),
  ])

  return { rows, total: countRow?.total ?? 0 }
}

export async function findExistingItemIds(itemIds: string[]): Promise<Set<string>> {
  if (itemIds.length === 0) return new Set()
  const rows = await db.select({ id: items.id }).from(items).where(inArray(items.id, itemIds))
  return new Set(rows.map((row) => row.id))
}

// ---- Indents ----

export async function insertIndent(
  input: { branchId: string; createdByUserId: string; note: string | null },
  lines: { itemId: string; qty: number; stockAtRequest: number | null }[],
): Promise<IndentDocument> {
  return db.transaction(async (tx: DbOrTransaction) => {
    const [indent] = await tx.insert(indents).values({ ...input, status: IndentStatus.Submitted }).returning()
    await tx.insert(indentLines).values(lines.map((line) => ({ ...line, indentId: indent.id })))
    return indent
  })
}

const INDENT_SELECTION = {
  id: indents.id,
  indentNo: indents.indentNo,
  branchId: indents.branchId,
  branchName: branches.name,
  status: indents.status,
  note: indents.note,
  createdByName: authUsers.name,
  submittedAt: indents.submittedAt,
  orderedAt: indents.orderedAt,
  cancelledAt: indents.cancelledAt,
}

// Per-indent totals as correlated subqueries — the (indent_id, item_id) unique index serves each one,
// and it keeps the list a single query instead of a follow-up aggregate per page.
const LIST_SELECTION = {
  ...INDENT_SELECTION,
  lineCount: sql<number>`(select count(*) from ${indentLines} where ${indentLines.indentId} = ${indents.id})`.mapWith(Number),
  totalQty: sql<number>`(select coalesce(sum(${indentLines.qty}), 0) from ${indentLines} where ${indentLines.indentId} = ${indents.id})`.mapWith(Number),
}

type IndentCursor = { t: string; id: string }

/** Day boundaries are the business's own (IST), not the database server's. */
const submittedDay = sql`(${indents.submittedAt} at time zone ${BUSINESS_TIMEZONE})::date`

function indentFilterClauses(filters: IndentFilters): SQL[] {
  const clauses: SQL[] = []
  if (filters.branchId) clauses.push(eq(indents.branchId, filters.branchId))
  if (filters.status) clauses.push(eq(indents.status, filters.status))
  if (filters.dateFrom) clauses.push(sql`${submittedDay} >= ${filters.dateFrom}::date`)
  if (filters.dateTo) clauses.push(sql`${submittedDay} <= ${filters.dateTo}::date`)
  return clauses
}

/** Newest first, keyset-paginated — served by the (branch|status, submitted_at) indexes. */
export async function getIndentPage(filters: IndentFilters) {
  const clauses = indentFilterClauses(filters)
  const cursor = decodeCursor<IndentCursor>(filters.cursor)
  const pageClauses = cursor ? [...clauses, sql`(${indents.submittedAt}, ${indents.id}) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`] : clauses

  const [rows, [countRow]] = await Promise.all([
    db
      .select(LIST_SELECTION)
      .from(indents)
      .innerJoin(branches, eq(branches.id, indents.branchId))
      .innerJoin(authUsers, eq(authUsers.id, indents.createdByUserId))
      .where(and(...pageClauses))
      .orderBy(desc(indents.submittedAt), desc(indents.id))
      .limit(filters.pageSize + 1),
    db.select({ total: sql<number>`count(*)`.mapWith(Number) }).from(indents).where(and(...clauses)),
  ])
  return { rows, total: countRow?.total ?? 0 }
}

export async function findIndentById(id: string) {
  const [row] = await db
    .select(INDENT_SELECTION)
    .from(indents)
    .innerJoin(branches, eq(branches.id, indents.branchId))
    .innerJoin(authUsers, eq(authUsers.id, indents.createdByUserId))
    .where(eq(indents.id, id))
    .limit(1)
  return row ?? null
}

export async function findIndentLines(indentId: string) {
  return db
    .select({
      id: indentLines.id,
      itemId: indentLines.itemId,
      itemCode: items.code,
      itemName: items.name,
      unit: items.unit,
      company: items.company,
      qty: indentLines.qty,
      stockAtRequest: indentLines.stockAtRequest,
    })
    .from(indentLines)
    .innerJoin(items, eq(items.id, indentLines.itemId))
    .where(eq(indentLines.indentId, indentId))
    .orderBy(asc(items.normalizedName))
}

/**
 * Moves a Submitted indent to its next status in one statement. `branchId`, when given, restricts it
 * to that branch's own indents (a branch_user's scope) — so the access check costs no extra round
 * trip. Returns false if nothing matched; the caller works out why only on that (rare) path.
 */
export async function transitionFromSubmitted(
  id: string,
  update: Partial<Pick<IndentDocument, "status" | "orderedAt" | "orderedByUserId" | "cancelledAt">>,
  branchId?: string,
): Promise<boolean> {
  const rows = await db
    .update(indents)
    .set({ ...update, updatedAt: new Date() })
    .where(and(eq(indents.id, id), eq(indents.status, IndentStatus.Submitted), branchId !== undefined ? eq(indents.branchId, branchId) : undefined))
    .returning({ id: indents.id })
  return rows.length > 0
}

// ---- Vendor prices (from the branches' Purchase uploads) ----

/** Every recorded purchase of an indent's items, from every branch, newest first — served by `purchase_lines_item_idx`. */
export async function findPurchasesForIndent(indentId: string) {
  return db
    .select({
      itemId: purchaseLines.itemId,
      vendor: purchaseLines.supplierGroup,
      date: purchaseLines.reportDateFrom,
      branchId: purchaseLines.branchId,
      branchName: branches.name,
      rate: purchaseLines.rate,
      qty: purchaseLines.qty,
      freeQty: purchaseLines.freeQty,
      schemePct: purchaseLines.schemePct,
      amount: purchaseLines.amount,
    })
    .from(purchaseLines)
    .innerJoin(branches, eq(branches.id, purchaseLines.branchId))
    .innerJoin(indentLines, and(eq(indentLines.itemId, purchaseLines.itemId), eq(indentLines.indentId, indentId)))
    .orderBy(desc(purchaseLines.reportDateFrom), desc(purchaseLines.createdAt))
}
