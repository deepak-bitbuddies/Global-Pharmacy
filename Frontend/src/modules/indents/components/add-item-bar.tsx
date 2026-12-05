"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { PlusIcon } from "@phosphor-icons/react"

import { CustomAutoComplete, CustomButton, CustomCard, CustomInput, InputTypes } from "@/components/ui"
import { useDebounce } from "@/hooks/use-debounce"
import { formatNumber } from "@/utils/formatting"
import { useItemSearch } from "../hooks/use-indents"
import type { PurchaseSheetItem } from "../types"
import { isValidQty } from "../utils/qty"

type AddItemBarProps = {
  onAdd: (item: PurchaseSheetItem, qty: string) => void
}

/**
 * Pick one item, enter its quantity, add it to the indent. The item master is too big to load whole,
 * so the dropdown searches on the server as you type and loads further matches as you scroll.
 */
export function AddItemBar({ onAdd }: AddItemBarProps) {
  const t = useTranslations("Indents.add")
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebounce(search)
  const [selected, setSelected] = useState<PurchaseSheetItem | null>(null)
  const [qty, setQty] = useState("")
  const { items, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage } = useItemSearch(debouncedSearch || undefined)

  const canAdd = selected !== null && isValidQty(qty)

  const handleAdd = () => {
    if (!selected || !canAdd) return
    onAdd(selected, qty)
    setSelected(null)
    setQty("")
    setSearch("")
  }

  return (
    <CustomCard className="p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 flex-1">
          <CustomAutoComplete<PurchaseSheetItem>
            label={t("item")}
            placeholder={t("searchPlaceholder")}
            itemsData={items}
            value={selected ? [selected] : []}
            onChange={(items) => setSelected(items[0] ?? null)}
            inputValue={search}
            onInputChange={setSearch}
            isLoading={isFetching && !isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            hasMore={hasNextPage}
            isLoadingMore={isFetchingNextPage}
            disableLocalFilter
            displayKey="name"
            idKey="itemId"
            fullWidth
            renderItem={(item) => (
              <div className="flex w-full min-w-0 items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  {item.company && <p className="truncate text-xs text-muted-foreground">{item.company}</p>}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t("stock")}: {item.currentStock === null ? "-" : formatNumber(item.currentStock)}
                </span>
              </div>
            )}
          />
        </div>
        <div className="md:w-32">
          <CustomInput
            type={InputTypes.number}
            label={t("qty")}
            value={qty}
            onChange={setQty}
            placeholder="0"
            fullWidth
            onKeyDown={(event) => {
              if (event.key === "Enter") handleAdd()
            }}
          />
        </div>
        <CustomButton startContent={<PlusIcon className="size-4" />} onClick={handleAdd} isDisabled={!canAdd}>
          {t("addButton")}
        </CustomButton>
      </div>
      {selected && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("currentStockHint", { stock: selected.currentStock === null ? "-" : formatNumber(selected.currentStock), unit: selected.unit ?? "" })}
        </p>
      )}
    </CustomCard>
  )
}
