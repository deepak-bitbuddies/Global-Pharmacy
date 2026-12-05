import type { IndentStatusValue } from "./enums.js"

export type { PaginatedResult } from "../../../../shared/types/pagination.js"

/** Who's asking — every path that touches an existing indent takes this, so a `branch_user` can never reach another branch's indent. */
export type RequestingUser = { id: string; role: string; branchId: string | null }

// ---- Purchase Sheet (the operator's item list) ----

export type PurchaseSheetFilters = {
  branchId: string
  search?: string
  company?: string
  cursor?: string
  pageSize: number
}

export type PurchaseSheetItemDto = {
  itemId: string
  code: string | null
  name: string
  unit: string | null
  company: string | null
  /** The branch's stock from its latest Stock upload — null when the branch has no Stock row for this item. */
  currentStock: number | null
}

// ---- Indents ----

export type CreateIndentLineInput = { itemId: string; qty: number }

export type CreateIndentDto = {
  branchId: string
  note?: string
  lines: CreateIndentLineInput[]
}

export type CreatedIndentDto = { id: string; indentNo: number }

export type IndentFilters = {
  branchId?: string
  status?: IndentStatusValue
  dateFrom?: string
  dateTo?: string
  cursor?: string
  pageSize: number
}

export type IndentListItemDto = {
  id: string
  indentNo: number
  branchId: string
  branchName: string
  status: IndentStatusValue
  note: string | null
  lineCount: number
  totalQty: number
  createdByName: string
  submittedAt: Date
  orderedAt: Date | null
  cancelledAt: Date | null
}

export type IndentLineDto = {
  id: string
  itemId: string
  itemCode: string | null
  itemName: string
  unit: string | null
  company: string | null
  qty: number
  stockAtRequest: number | null
}

export type IndentDetailDto = IndentListItemDto & { lines: IndentLineDto[] }

// ---- Vendor price comparison (super_admin) ----

/** One past purchase of an item from a vendor, as recorded by a branch's Purchase upload. */
export type VendorPurchaseDto = {
  date: string
  branchName: string
  rate: number | null
  qty: number | null
  freeQty: number | null
  schemePct: number | null
  /** What each unit really cost once free goods are counted: amount ÷ (qty + free qty). */
  effectiveRate: number | null
}

export type VendorPriceDto = {
  vendor: string
  latest: VendorPurchaseDto
  purchaseCount: number
  branchCount: number
  totalQty: number
  lowestRate: number | null
  averageRate: number | null
  lowestEffectiveRate: number | null
}

export type ItemVendorPricesDto = {
  itemId: string
  /** Sorted best first — lowest latest effective rate (falling back to rate). */
  vendors: VendorPriceDto[]
}
