"use client"

import { useTranslations } from "next-intl"
import { TrashIcon } from "@phosphor-icons/react"

import { ButtonVariant, CustomButton, CustomInput, CustomTable, InputTypes, type TableHeaderColumn } from "@/components/ui"
import { CustomSize } from "@/lib/types"
import { formatNumber } from "@/utils/formatting"
import type { PurchaseSheetItem } from "../types"
import { isValidQty } from "../utils/qty"

export type IndentDraftLine = { item: PurchaseSheetItem; qty: string }

type ColumnKey = "name" | "unit" | "currentStock" | "qty" | "remove"

type IndentLinesEditorProps = {
  lines: IndentDraftLine[]
  onQtyChange: (itemId: string, qty: string) => void
  onRemove: (itemId: string) => void
}

/** The items added so far — quantity still editable, each removable — reviewed here before submitting. */
export function IndentLinesEditor({ lines, onQtyChange, onRemove }: IndentLinesEditorProps) {
  const t = useTranslations("Indents.add")
  const tCommon = useTranslations("Common")

  const columns: TableHeaderColumn<IndentDraftLine>[] = (
    [
      ["name", tCommon("item")],
      ["unit", tCommon("unit")],
      ["currentStock", t("stock")],
      ["qty", t("qty")],
      ["remove", ""],
    ] as [ColumnKey, string][]
  ).map(([key, label]) => ({ key: key as keyof IndentDraftLine, label }))

  return (
    <CustomTable<IndentDraftLine & { id: string }>
      isCompact
      showPagination={false}
      columns={columns as TableHeaderColumn<IndentDraftLine & { id: string }>[]}
      data={lines.map((line) => ({ ...line, id: line.item.itemId }))}
      rowKey="id"
      itemId="id"
      emptyText={t("emptyList")}
      renderCustomCell={(line, key) => {
        const { item } = line
        switch (key as ColumnKey) {
          case "name":
            return (
              <div className="min-w-0">
                <p className="truncate font-medium">{item.name}</p>
                {item.company && <p className="truncate text-xs text-muted-foreground">{item.company}</p>}
              </div>
            )
          case "unit":
            return item.unit ?? "-"
          case "currentStock":
            return item.currentStock === null ? "-" : formatNumber(item.currentStock)
          case "qty":
            return (
              <div className="w-28">
                <CustomInput
                  type={InputTypes.number}
                  value={line.qty}
                  onChange={(qty) => onQtyChange(item.itemId, qty)}
                  isInvalid={!isValidQty(line.qty)}
                  ariaLabel={t("qtyFor", { item: item.name })}
                  fullWidth
                />
              </div>
            )
          case "remove":
            return (
              <CustomButton variant={ButtonVariant.ghost} size={CustomSize.sm} isIconOnly onClick={() => onRemove(item.itemId)}>
                <TrashIcon className="size-4 text-danger" aria-label={t("remove", { item: item.name })} />
              </CustomButton>
            )
        }
      }}
    />
  )
}
