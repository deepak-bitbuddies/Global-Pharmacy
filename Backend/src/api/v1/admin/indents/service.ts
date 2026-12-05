import { ForbiddenError, NotFoundError, ValidationError } from "../../../../shared/errors/index.js"
import { SystemRoleCode } from "../../../../shared/enums/index.js"
import { buildPage } from "../../../../shared/helpers/cursor.js"
import type {
  CreateIndentDto,
  CreatedIndentDto,
  IndentDetailDto,
  IndentFilters,
  IndentListItemDto,
  ItemVendorPricesDto,
  PaginatedResult,
  PurchaseSheetFilters,
  PurchaseSheetItemDto,
  RequestingUser,
  VendorPriceDto,
  VendorPurchaseDto,
} from "./dto.js"
import { IndentStatus } from "./enums.js"
import type { IndentDocument } from "./model.js"
import {
  findBranchStockForItems,
  findExistingItemIds,
  findIndentById,
  findIndentLines,
  findPurchasesForIndent,
  getIndentPage,
  getPurchaseSheetPage,
  insertIndent,
  transitionFromSubmitted,
} from "./repository.js"

// The database is remote, so every function here batches its queries into as few sequential round
// trips as possible (independent queries run together via Promise.all) — that, not query cost, is
// what decides how fast these screens feel.

const toNumberOrNull = (value: number | string | null): number | null => (value === null ? null : Number(value))

/** A branch_user only ever reaches their own branch's indents; `undefined` means unrestricted (super_admin). A branch_user with no branch is refused outright rather than falling through to "unrestricted". */
function branchScopeOf(user: RequestingUser): string | undefined {
  if (user.role !== SystemRoleCode.BRANCH_USER) return undefined
  if (!user.branchId) throw new ForbiddenError("This account isn't linked to a branch")
  return user.branchId
}

type IndentHeader = NonNullable<Awaited<ReturnType<typeof findIndentById>>>

/** A `branch_user` reaching another branch's indent gets NotFound, not Forbidden — so ids can't be probed. */
function assertAccessible(indent: IndentHeader | null, user: RequestingUser): IndentHeader {
  const scope = branchScopeOf(user)
  if (!indent || (scope !== undefined && indent.branchId !== scope)) throw new NotFoundError("Indent not found")
  return indent
}

// ---- Purchase Sheet ----

export async function getPurchaseSheet(filters: PurchaseSheetFilters): Promise<PaginatedResult<PurchaseSheetItemDto>> {
  const { rows, total } = await getPurchaseSheetPage(filters)
  const page = buildPage(rows, filters.pageSize, (last) => ({ n: last.normalizedName, id: last.itemId }))
  return {
    ...page,
    total,
    rows: page.rows.map((row) => ({
      itemId: row.itemId,
      code: row.code,
      name: row.name,
      unit: row.unit,
      company: row.company,
      currentStock: row.currentStock ?? null,
    })),
  }
}

// ---- Indents ----

/** Returns just the new indent's id and number — the client opens its detail page next anyway, so re-reading it here would be a wasted round trip. */
export async function createIndent(input: CreateIndentDto, user: RequestingUser): Promise<CreatedIndentDto> {
  const itemIds = input.lines.map((line) => line.itemId)
  const [existing, stockByItem] = await Promise.all([findExistingItemIds(itemIds), findBranchStockForItems(input.branchId, itemIds)])
  if (existing.size !== itemIds.length) throw new ValidationError("One or more items no longer exist — please refresh the item list and try again")

  const indent = await insertIndent(
    { branchId: input.branchId, createdByUserId: user.id, note: input.note || null },
    input.lines.map((line) => ({ itemId: line.itemId, qty: line.qty, stockAtRequest: stockByItem.get(line.itemId) ?? null })),
  )
  return { id: indent.id, indentNo: indent.indentNo }
}

export async function listIndents(filters: IndentFilters): Promise<PaginatedResult<IndentListItemDto>> {
  const { rows, total } = await getIndentPage(filters)
  const page = buildPage(rows, filters.pageSize, (last) => ({ t: last.submittedAt.toISOString(), id: last.id }))
  return { ...page, total }
}

export async function getIndentDetail(id: string, user: RequestingUser): Promise<IndentDetailDto> {
  // Lines are fetched alongside the header; if the access check then fails they're simply discarded.
  const [header, lines] = await Promise.all([findIndentById(id), findIndentLines(id)])
  const indent = assertAccessible(header, user)
  return {
    ...indent,
    lineCount: lines.length,
    totalQty: lines.reduce((sum, line) => sum + Number(line.qty), 0),
    lines: lines.map((line) => ({ ...line, qty: Number(line.qty), stockAtRequest: toNumberOrNull(line.stockAtRequest) })),
  }
}

type SubmittedTransition = Partial<Pick<IndentDocument, "status" | "orderedAt" | "orderedByUserId" | "cancelledAt">>

/** One UPDATE does the move and the access check together; only if it matches nothing do we look up why. */
async function moveFromSubmitted(id: string, user: RequestingUser, update: SubmittedTransition, wrongStatusMessage: string): Promise<IndentDetailDto> {
  const moved = await transitionFromSubmitted(id, update, branchScopeOf(user))
  if (!moved) {
    assertAccessible(await findIndentById(id), user)
    throw new ValidationError(wrongStatusMessage)
  }
  return getIndentDetail(id, user)
}

/** super_admin only (enforced at the route) — the order itself was placed outside the system; this just records that it's done. */
export function markIndentOrdered(id: string, user: RequestingUser): Promise<IndentDetailDto> {
  return moveFromSubmitted(id, user, { status: IndentStatus.Ordered, orderedAt: new Date(), orderedByUserId: user.id }, "Only a submitted indent can be marked as ordered")
}

/** The branch can withdraw its own request, and the super admin can cancel any — but only while it's still Submitted. */
export function cancelIndent(id: string, user: RequestingUser): Promise<IndentDetailDto> {
  return moveFromSubmitted(id, user, { status: IndentStatus.Cancelled, cancelledAt: new Date() }, "Only a submitted indent can be cancelled")
}

// ---- Vendor price comparison ----

/** Vendor names come straight from the Purchase uploads' party headings — grouped case/space-insensitively so the same vendor never splits in two. */
const vendorKey = (name: string): string => name.trim().replace(/\s+/g, " ").toUpperCase()

type PurchaseRow = Awaited<ReturnType<typeof findPurchasesForIndent>>[number]

function toVendorPurchase(row: PurchaseRow): VendorPurchaseDto {
  const qty = toNumberOrNull(row.qty)
  const freeQty = toNumberOrNull(row.freeQty)
  const units = (qty ?? 0) + (freeQty ?? 0)
  return {
    date: row.date,
    branchName: row.branchName,
    rate: toNumberOrNull(row.rate),
    qty,
    freeQty,
    schemePct: toNumberOrNull(row.schemePct),
    effectiveRate: units > 0 ? Number(row.amount) / units : null,
  }
}

const minOf = (values: (number | null)[]): number | null => {
  const present = values.filter((value): value is number => value !== null)
  return present.length ? Math.min(...present) : null
}

/** `vendorRows` arrive newest first, so the first one is the vendor's latest purchase. */
function summariseVendor(vendorRows: PurchaseRow[]): VendorPriceDto {
  const purchases = vendorRows.map(toVendorPurchase)
  const rates = purchases.map((purchase) => purchase.rate).filter((rate): rate is number => rate !== null)
  return {
    vendor: vendorRows[0].vendor.trim(),
    latest: purchases[0],
    purchaseCount: purchases.length,
    branchCount: new Set(vendorRows.map((row) => row.branchId)).size,
    totalQty: purchases.reduce((sum, purchase) => sum + (purchase.qty ?? 0), 0),
    lowestRate: minOf(rates),
    averageRate: rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : null,
    lowestEffectiveRate: minOf(purchases.map((purchase) => purchase.effectiveRate)),
  }
}

const bestPriceOf = (vendor: VendorPriceDto): number => vendor.latest.effectiveRate ?? vendor.latest.rate ?? Number.POSITIVE_INFINITY

/** super_admin only (enforced at the route) — every vendor that has supplied each of the indent's items, from every branch's purchase history, best price first. */
export async function getIndentVendorPrices(id: string, user: RequestingUser): Promise<ItemVendorPricesDto[]> {
  const [header, lines, purchases] = await Promise.all([findIndentById(id), findIndentLines(id), findPurchasesForIndent(id)])
  assertAccessible(header, user)

  const byItemVendor = new Map<string, Map<string, PurchaseRow[]>>()
  for (const row of purchases) {
    if (!row.itemId) continue
    const vendors = byItemVendor.get(row.itemId) ?? new Map<string, PurchaseRow[]>()
    const key = vendorKey(row.vendor)
    vendors.set(key, [...(vendors.get(key) ?? []), row])
    byItemVendor.set(row.itemId, vendors)
  }

  return lines.map((line) => ({
    itemId: line.itemId,
    vendors: [...(byItemVendor.get(line.itemId)?.values() ?? [])].map(summariseVendor).sort((a, b) => bestPriceOf(a) - bestPriceOf(b)),
  }))
}
