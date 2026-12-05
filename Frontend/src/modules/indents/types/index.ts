/** Mirrors the backend's `IndentStatus` (`indents/enums.ts`) value-for-value. */
export enum IndentStatus {
  Submitted = "submitted",
  Ordered = "ordered",
  Cancelled = "cancelled",
}

export type BranchOption = {
  id: string
  name: string
}

// ---- Purchase Sheet ----

export type PurchaseSheetFilters = {
  search?: string
}

export type PurchaseSheetItem = {
  itemId: string
  code: string | null
  name: string
  unit: string | null
  company: string | null
  /** From the branch's latest Stock upload — null when the branch has no stock record for this item. */
  currentStock: number | null
}

// ---- Indents ----

export type CreateIndentInput = {
  note?: string
  lines: { itemId: string; qty: number }[]
}

/** What submitting returns — just enough to open the new indent's page. */
export type CreatedIndent = { id: string; indentNo: number }

export type IndentFilters = {
  branchId?: string
  status?: IndentStatus
}

export type IndentListItem = {
  id: string
  indentNo: number
  branchId: string
  branchName: string
  status: IndentStatus
  note: string | null
  lineCount: number
  totalQty: number
  createdByName: string
  submittedAt: string
  orderedAt: string | null
  cancelledAt: string | null
}

export type IndentLine = {
  id: string
  itemId: string
  itemCode: string | null
  itemName: string
  unit: string | null
  company: string | null
  qty: number
  stockAtRequest: number | null
}

export type IndentDetail = IndentListItem & { lines: IndentLine[] }

// ---- Vendor prices (super admin) ----

export type VendorPurchase = {
  date: string
  branchName: string
  rate: number | null
  qty: number | null
  freeQty: number | null
  schemePct: number | null
  effectiveRate: number | null
}

export type VendorPrice = {
  vendor: string
  latest: VendorPurchase
  purchaseCount: number
  branchCount: number
  totalQty: number
  lowestRate: number | null
  averageRate: number | null
  lowestEffectiveRate: number | null
}

export type ItemVendorPrices = {
  itemId: string
  /** Best price first. */
  vendors: VendorPrice[]
}
