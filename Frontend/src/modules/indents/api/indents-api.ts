import { api } from "@/lib/axios"
import type { CursorPaginationParams, PaginatedResponse } from "@/types/pagination"
import type {
  BranchOption,
  CreateIndentInput,
  CreatedIndent,
  IndentDetail,
  IndentFilters,
  IndentListItem,
  ItemVendorPrices,
  PurchaseSheetFilters,
  PurchaseSheetItem,
} from "../types"

const BASE = "/admin/indents"

export async function getPurchaseSheet(filters: PurchaseSheetFilters, pagination: CursorPaginationParams): Promise<PaginatedResponse<PurchaseSheetItem>> {
  const { data } = await api.get<PaginatedResponse<PurchaseSheetItem>>(`${BASE}/purchase-sheet`, { params: { ...filters, ...pagination } })
  return data
}

export async function createIndent(input: CreateIndentInput): Promise<CreatedIndent> {
  const { data } = await api.post<{ data: CreatedIndent }>(BASE, input)
  return data.data
}

export async function getIndents(filters: IndentFilters, pagination: CursorPaginationParams): Promise<PaginatedResponse<IndentListItem>> {
  const { data } = await api.get<PaginatedResponse<IndentListItem>>(BASE, { params: { ...filters, ...pagination } })
  return data
}

export async function getIndent(id: string): Promise<IndentDetail> {
  const { data } = await api.get<{ data: IndentDetail }>(`${BASE}/${id}`)
  return data.data
}

export async function getIndentVendorPrices(id: string): Promise<ItemVendorPrices[]> {
  const { data } = await api.get<{ data: ItemVendorPrices[] }>(`${BASE}/${id}/vendor-prices`)
  return data.data
}

export async function markIndentOrdered(id: string): Promise<IndentDetail> {
  const { data } = await api.patch<{ data: IndentDetail }>(`${BASE}/${id}/ordered`)
  return data.data
}

export async function cancelIndent(id: string): Promise<IndentDetail> {
  const { data } = await api.patch<{ data: IndentDetail }>(`${BASE}/${id}/cancel`)
  return data.data
}

// Branch filter options — the same endpoint the report filters already use, called through this
// module's own API layer so it doesn't reach into the reports module's internals.
export async function getBranchOptions(): Promise<BranchOption[]> {
  const { data } = await api.get<{ data: BranchOption[] }>("/admin/reports/branches")
  return data.data
}
