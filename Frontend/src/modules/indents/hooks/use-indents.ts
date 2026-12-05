"use client"

import { useMemo } from "react"

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { CursorPaginationParams } from "@/types/pagination"
import { ITEM_SEARCH_PAGE_SIZE, indentsQueryKeys } from "../constants"
import {
  cancelIndent,
  createIndent,
  getBranchOptions,
  getIndent,
  getIndentVendorPrices,
  getIndents,
  getPurchaseSheet,
  markIndentOrdered,
} from "../api/indents-api"
import type { IndentFilters } from "../types"

/** Option lists barely change during a session — no need to refetch them on every mount. */
const OPTIONS_STALE_TIME_MS = 10 * 60 * 1000

/**
 * The item picker's results: server-side search over the full item master, one page at a time —
 * each page continues from the previous one's cursor, so scrolling the dropdown keeps appending.
 */
export function useItemSearch(search: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: indentsQueryKeys.itemSearch(search),
    queryFn: ({ pageParam }) => getPurchaseSheet({ search }, { cursor: pageParam, pageSize: ITEM_SEARCH_PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.meta.hasNextPage ? (lastPage.meta.nextCursor ?? undefined) : undefined),
    placeholderData: keepPreviousData,
  })
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.data) ?? [], [query.data])
  return { ...query, items }
}

export function useIndents(filters: IndentFilters, pagination: CursorPaginationParams) {
  return useQuery({
    queryKey: indentsQueryKeys.list(filters, pagination.cursor, pagination.pageSize),
    queryFn: () => getIndents(filters, pagination),
    placeholderData: keepPreviousData,
  })
}

export function useIndent(id: string) {
  return useQuery({ queryKey: indentsQueryKeys.detail(id), queryFn: () => getIndent(id) })
}

/** Only fetched for the super admin — the endpoint is super_admin-only. */
export function useIndentVendorPrices(id: string, enabled: boolean) {
  return useQuery({ queryKey: indentsQueryKeys.vendorPrices(id), queryFn: () => getIndentVendorPrices(id), enabled })
}

export function useBranchOptions(enabled: boolean) {
  return useQuery({ queryKey: indentsQueryKeys.branches, queryFn: getBranchOptions, enabled, staleTime: OPTIONS_STALE_TIME_MS })
}

export function useCreateIndent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createIndent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: indentsQueryKeys.all }),
  })
}

export function useMarkIndentOrdered() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markIndentOrdered,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: indentsQueryKeys.all }),
  })
}

export function useCancelIndent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelIndent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: indentsQueryKeys.all }),
  })
}
