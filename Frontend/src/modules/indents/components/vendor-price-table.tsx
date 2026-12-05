"use client"

import { useLocale, useTranslations } from "next-intl"

import { ChipVariant, CustomChip, CustomTable, type TableHeaderColumn } from "@/components/ui"
import { CustomColor, CustomSize } from "@/lib/types"
import { formatCurrency, formatDisplayDate, formatNumber } from "@/utils/formatting"
import type { VendorPrice } from "../types"

type VendorColumnKey = "vendor" | "latestRate" | "scheme" | "effectiveRate" | "lastBought" | "purchaseCount" | "lowestRate" | "averageRate" | "branchCount"

type VendorRow = VendorPrice & { key: string }

const money = (value: number | null): string => (value === null ? "-" : formatCurrency(value))

/** Every vendor that has supplied one item, best price first — read-only; the vendor is chosen outside the system. */
export function VendorPriceTable({ vendors }: { vendors: VendorPrice[] }) {
  const t = useTranslations("Indents.vendors")
  const locale = useLocale()

  const columns: TableHeaderColumn<VendorRow>[] = (
    [
      ["vendor", t("vendor")],
      ["latestRate", t("latestRate")],
      ["scheme", t("scheme")],
      ["effectiveRate", t("effectiveRate")],
      ["lastBought", t("lastBought")],
      ["purchaseCount", t("purchases")],
      ["lowestRate", t("lowestRate")],
      ["averageRate", t("averageRate")],
      ["branchCount", t("branches")],
    ] as [VendorColumnKey, string][]
  ).map(([key, label]) => ({ key: key as keyof VendorRow, label }))

  if (vendors.length === 0) return <p className="py-2 text-sm text-muted-foreground">{t("noHistory")}</p>

  return (
    <CustomTable<VendorRow>
      isCompact
      noWrap
      showPagination={false}
      columns={columns}
      data={vendors.map((vendor) => ({ ...vendor, key: vendor.vendor }))}
      rowKey="key"
      itemId="key"
      renderCustomCell={(row, key) => {
        const column = key as VendorColumnKey
        const { latest } = row
        switch (column) {
          case "vendor":
            return (
              <span className="flex items-center gap-2 font-medium">
                {row.vendor}
                {row.key === vendors[0].vendor && vendors.length > 1 && <BestPriceChip />}
              </span>
            )
          case "latestRate":
            return money(latest.rate)
          case "scheme": {
            const free = latest.freeQty ? `${formatNumber(latest.qty ?? 0)} + ${formatNumber(latest.freeQty)}` : null
            const pct = latest.schemePct ? `${formatNumber(latest.schemePct)}%` : null
            return [free, pct].filter(Boolean).join(" · ") || "-"
          }
          case "effectiveRate":
            return <span className="font-semibold">{money(latest.effectiveRate)}</span>
          case "lastBought":
            return (
              <div>
                <p>{formatDisplayDate(latest.date, locale)}</p>
                <p className="text-xs text-muted-foreground">{latest.branchName}</p>
              </div>
            )
          case "purchaseCount":
            return formatNumber(row.purchaseCount)
          case "lowestRate":
            return money(row.lowestRate)
          case "averageRate":
            return money(row.averageRate)
          case "branchCount":
            return formatNumber(row.branchCount)
        }
      }}
    />
  )
}

/** Small "Best price" marker for the first (cheapest) vendor, used in the accordion heading. */
export function BestPriceChip() {
  const t = useTranslations("Indents.vendors")
  return (
    <CustomChip size={CustomSize.sm} color={CustomColor.success} variant={ChipVariant.Soft}>
      {t("bestPrice")}
    </CustomChip>
  )
}
