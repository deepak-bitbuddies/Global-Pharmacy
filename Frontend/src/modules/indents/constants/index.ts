import type { IndentFilters } from "../types"

export const indentsQueryKeys = {
  all: ["indents"] as const,
  list: (filters: IndentFilters, cursor: string | undefined, pageSize: number | undefined) => ["indents", "list", filters, cursor, pageSize] as const,
  detail: (id: string) => ["indents", "detail", id] as const,
  vendorPrices: (id: string) => ["indents", "vendor-prices", id] as const,
  itemSearch: (search: string | undefined) => ["indents", "item-search", search] as const,
  branches: ["indents", "branches"] as const,
}

export const INDENT_ROUTES = {
  list: "/indents",
  create: "/indents/new",
  detail: (id: string) => `/indents/${id}`,
}

/** Shown as "IND-00042" — the running number padded so lists line up. */
export const formatIndentNo = (indentNo: number): string => `IND-${String(indentNo).padStart(5, "0")}`

/** How many matches the item picker shows per search — enough to find an item, small enough to stay instant. */
export const ITEM_SEARCH_PAGE_SIZE = 30
export const INDENT_LIST_PAGE_SIZE = 20
