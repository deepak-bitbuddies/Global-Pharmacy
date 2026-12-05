"use client"

import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { ArrowLeftIcon } from "@phosphor-icons/react"

import {
  ButtonVariant,
  ConfirmVariant,
  CustomAccordion,
  CustomButton,
  CustomCard,
  CustomEmptyState,
  CustomPageHeader,
  CustomSpinner,
  CustomTable,
  customToast,
  useConfirm,
  type TableHeaderColumn,
} from "@/components/ui"
import type { ApiErrorPayload } from "@/lib/axios"
import { CustomSize } from "@/lib/types"
import { useAuthStore } from "@/providers"
import { SystemRoleCode } from "@/store/auth-store"
import { formatCurrency, formatNumber } from "@/utils/formatting"
import { IndentStatusChip } from "../components/indent-status-chip"
import { BestPriceChip, VendorPriceTable } from "../components/vendor-price-table"
import { INDENT_ROUTES, formatIndentNo } from "../constants"
import { useCancelIndent, useIndent, useIndentVendorPrices, useMarkIndentOrdered } from "../hooks/use-indents"
import { IndentStatus, type IndentDetail, type IndentLine, type ItemVendorPrices } from "../types"

const qty = (value: number | null): string => (value === null ? "-" : formatNumber(value))

export function IndentDetailPage({ id }: { id: string }) {
  const t = useTranslations("Indents")
  const router = useRouter()
  const isSuperAdmin = useAuthStore((state) => state.user?.role) === SystemRoleCode.SuperAdmin
  const { data: indent, isLoading, isError } = useIndent(id)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <CustomSpinner />
      </div>
    )
  }
  if (isError || !indent) return <CustomEmptyState title={t("detail.notFoundTitle")} description={t("detail.notFoundDescription")} />

  return (
    <div className="space-y-3">
      <CustomPageHeader
        title={formatIndentNo(indent.indentNo)}
        description={t("detail.description", { branch: indent.branchName })}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CustomButton variant={ButtonVariant.ghost} startContent={<ArrowLeftIcon className="size-4" />} onClick={() => router.push(INDENT_ROUTES.list)}>
              {t("detail.back")}
            </CustomButton>
            <IndentActions indent={indent} isSuperAdmin={isSuperAdmin} />
          </div>
        }
      />
      <IndentSummary indent={indent} />
      {isSuperAdmin ? <LinesWithVendorPrices indent={indent} /> : <LinesTable lines={indent.lines} />}
    </div>
  )
}

function IndentActions({ indent, isSuperAdmin }: { indent: IndentDetail; isSuperAdmin: boolean }) {
  const t = useTranslations("Indents.detail")
  const confirm = useConfirm()
  const { mutate: markOrdered, isPending: isMarking } = useMarkIndentOrdered()
  const { mutate: cancel, isPending: isCancelling } = useCancelIndent()

  if (indent.status !== IndentStatus.Submitted) return null

  const handleMarkOrdered = async () => {
    const confirmed = await confirm({ title: t("markOrderedTitle"), description: t("markOrderedDescription"), confirmLabel: t("markOrdered") })
    if (!confirmed) return
    markOrdered(indent.id, {
      onSuccess: () => customToast.success(t("markedOrdered")),
      onError: (error: ApiErrorPayload) => customToast.danger(error.message || t("actionFailed")),
    })
  }

  const handleCancel = async () => {
    const confirmed = await confirm({ title: t("cancelTitle"), description: t("cancelDescription"), variant: ConfirmVariant.danger, confirmLabel: t("cancel") })
    if (!confirmed) return
    cancel(indent.id, {
      onSuccess: () => customToast.success(t("cancelled")),
      onError: (error: ApiErrorPayload) => customToast.danger(error.message || t("actionFailed")),
    })
  }

  return (
    <>
      <CustomButton variant={ButtonVariant.dangerSoft} onClick={handleCancel} loading={isCancelling}>
        {t("cancel")}
      </CustomButton>
      {isSuperAdmin && (
        <CustomButton onClick={handleMarkOrdered} loading={isMarking}>
          {t("markOrdered")}
        </CustomButton>
      )}
    </>
  )
}

function IndentSummary({ indent }: { indent: IndentDetail }) {
  const t = useTranslations("Indents.detail")
  const locale = useLocale()
  const dateTime = (value: string | null) => (value ? new Date(value).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : null)

  const facts: [string, React.ReactNode][] = [
    [t("status"), <IndentStatusChip key="status" status={indent.status} />],
    [t("requestedBy"), indent.createdByName],
    [t("submittedOn"), dateTime(indent.submittedAt)],
    [t("items"), formatNumber(indent.lineCount)],
    [t("totalQty"), formatNumber(indent.totalQty)],
    ...(indent.orderedAt ? ([[t("orderedOn"), dateTime(indent.orderedAt)]] as [string, React.ReactNode][]) : []),
    ...(indent.cancelledAt ? ([[t("cancelledOn"), dateTime(indent.cancelledAt)]] as [string, React.ReactNode][]) : []),
  ]

  return (
    <CustomCard className="space-y-3 p-4">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="truncate font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {indent.note && (
        <p className="text-sm">
          <span className="text-muted-foreground">{t("note")}: </span>
          {indent.note}
        </p>
      )}
    </CustomCard>
  )
}

/** What the operator sees: the items they asked for. */
function LinesTable({ lines }: { lines: IndentLine[] }) {
  const t = useTranslations("Indents.detail")
  const tCommon = useTranslations("Common")
  const columns: TableHeaderColumn<IndentLine>[] = [
    { key: "itemName", label: tCommon("item") },
    { key: "company", label: tCommon("company") },
    { key: "unit", label: tCommon("unit") },
    { key: "qty", label: t("orderQty") },
    { key: "stockAtRequest", label: t("stockAtRequest") },
  ]
  return (
    <CustomTable<IndentLine>
      isCompact
      showPagination={false}
      columns={columns}
      data={lines}
      rowKey="id"
      itemId="id"
      renderCustomCell={(line, key) => {
        if (key === "itemName") return <LineItemName line={line} />
        if (key === "qty" || key === "stockAtRequest") return qty(line[key])
        return line[key] ?? "-"
      }}
    />
  )
}

/** What the super admin sees: each requested item, expandable into its vendor price comparison. */
function LinesWithVendorPrices({ indent }: { indent: IndentDetail }) {
  const t = useTranslations("Indents.detail")
  const { data: prices, isLoading } = useIndentVendorPrices(indent.id, true)
  const pricesByItem = new Map<string, ItemVendorPrices>((prices ?? []).map((entry) => [entry.itemId, entry]))

  return (
    <CustomCard className="p-2">
      <p className="px-2 pt-1 text-xs text-muted-foreground">{t("vendorHint")}</p>
      <CustomAccordion
        items={indent.lines.map((line) => {
          const vendors = pricesByItem.get(line.itemId)?.vendors ?? []
          const best = vendors[0]
          return {
            key: line.id,
            title: (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 pr-2 text-left">
                <LineItemName line={line} />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span>
                    <span className="text-muted-foreground">{t("orderQty")}: </span>
                    <span className="font-semibold">{qty(line.qty)}</span>
                  </span>
                  <span>
                    <span className="text-muted-foreground">{t("stockAtRequest")}: </span>
                    {qty(line.stockAtRequest)}
                  </span>
                  {isLoading ? (
                    <CustomSpinner size={CustomSize.sm} />
                  ) : best ? (
                    <span className="flex items-center gap-2">
                      <BestPriceChip />
                      <span className="font-semibold">{best.vendor}</span>
                      <span>{formatCurrency(best.latest.effectiveRate ?? best.latest.rate ?? 0)}</span>
                      <span className="text-muted-foreground">{t("vendorCount", { count: vendors.length })}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t("noVendorHistory")}</span>
                  )}
                </div>
              </div>
            ),
            content: <VendorPriceTable vendors={vendors} />,
          }
        })}
      />
    </CustomCard>
  )
}

function LineItemName({ line }: { line: IndentLine }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{line.itemName}</p>
      {line.company && <p className="truncate text-xs text-muted-foreground">{line.company}</p>}
    </div>
  )
}
