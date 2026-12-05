"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { PlusIcon } from "@phosphor-icons/react"

import { ButtonVariant, CustomButton, CustomPageHeader, CustomSelectFilter, CustomTable, type TableHeaderColumn } from "@/components/ui"
import { useCursorPagination } from "@/hooks/use-cursor-pagination"
import { CustomSize } from "@/lib/types"
import { useAuthStore } from "@/providers"
import { SystemRoleCode } from "@/store/auth-store"
import { formatNumber } from "@/utils/formatting"
import { IndentStatusChip } from "../components/indent-status-chip"
import { INDENT_LIST_PAGE_SIZE, INDENT_ROUTES, formatIndentNo } from "../constants"
import { useBranchOptions, useIndents } from "../hooks/use-indents"
import { IndentStatus, type BranchOption, type IndentFilters, type IndentListItem } from "../types"

type StatusOption = { id: IndentStatus; label: string }

export function IndentsListPage() {
  const t = useTranslations("Indents")
  const tCommon = useTranslations("Common")
  const locale = useLocale()
  const router = useRouter()
  const isSuperAdmin = useAuthStore((state) => state.user?.role) === SystemRoleCode.SuperAdmin
  const [filters, setFilters] = useState<IndentFilters>({})
  const pagination = useCursorPagination(INDENT_LIST_PAGE_SIZE)
  const { data, isLoading, isError } = useIndents(filters, { cursor: pagination.cursor, pageSize: pagination.pageSize })
  const { data: branches } = useBranchOptions(isSuperAdmin)

  const statusOptions: StatusOption[] = Object.values(IndentStatus).map((status) => ({ id: status, label: t(`status.${status}`) }))

  const changeFilters = (next: IndentFilters) => {
    setFilters(next)
    pagination.reset()
  }

  const columns: TableHeaderColumn<IndentListItem>[] = [
    { key: "indentNo", label: t("list.indentNo") },
    ...(isSuperAdmin ? [{ key: "branchName" as const, label: tCommon("branch") }] : []),
    { key: "submittedAt", label: t("list.submittedOn") },
    { key: "lineCount", label: t("list.items") },
    { key: "totalQty", label: t("list.totalQty") },
    { key: "createdByName", label: t("list.requestedBy") },
    { key: "status", label: t("list.status") },
    { key: "id", label: "" },
  ]

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <CustomPageHeader
        title={t("title")}
        description={isSuperAdmin ? t("descriptionSupervisor") : t("descriptionOperator")}
        actions={
          !isSuperAdmin && (
            <CustomButton startContent={<PlusIcon className="size-4" />} onClick={() => router.push(INDENT_ROUTES.create)}>
              {t("newIndent")}
            </CustomButton>
          )
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        {isSuperAdmin && (
          <CustomSelectFilter<BranchOption>
            className="sm:w-64"
            data={branches ?? []}
            value={branches?.find((branch) => branch.id === filters.branchId)}
            onChange={(value) => changeFilters({ ...filters, branchId: value[0]?.id })}
            displayKey="name"
            idKey="id"
            placeholder={t("list.allBranches")}
            ariaLabel={tCommon("branch")}
          />
        )}
        <CustomSelectFilter<StatusOption>
          className="sm:w-48"
          data={statusOptions}
          value={statusOptions.find((option) => option.id === filters.status)}
          onChange={(value) => changeFilters({ ...filters, status: value[0]?.id })}
          displayKey="label"
          idKey="id"
          placeholder={t("list.allStatuses")}
          ariaLabel={t("list.status")}
        />
      </div>

      <CustomTable<IndentListItem>
        fillHeight
        noWrap
        isError={isError}
        columns={columns}
        data={data?.data ?? []}
        loading={isLoading}
        rowKey="id"
        itemId="id"
        totalItems={data?.meta?.total ?? 0}
        emptyText={isSuperAdmin ? t("list.emptySupervisor") : t("list.emptyOperator")}
        onRowsPerPageChange={pagination.setPageSize}
        cursorPagination={{
          page: pagination.page,
          totalPages: data?.meta?.totalPages,
          hasNextPage: data?.meta?.hasNextPage ?? false,
          hasPreviousPage: pagination.page > 1,
          onNext: () => pagination.goNext(data?.meta?.nextCursor ?? null),
          onPrevious: pagination.goPrevious,
        }}
        renderCustomCell={(indent, key) => {
          if (key === "indentNo") return <span className="font-medium">{formatIndentNo(indent.indentNo)}</span>
          if (key === "submittedAt") return new Date(indent.submittedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })
          if (key === "lineCount" || key === "totalQty") return formatNumber(indent[key])
          if (key === "status") return <IndentStatusChip status={indent.status} />
          if (key === "id") {
            return (
              <CustomButton variant={ButtonVariant.ghost} size={CustomSize.sm} onClick={() => router.push(INDENT_ROUTES.detail(indent.id))}>
                {t("list.view")}
              </CustomButton>
            )
          }
          return indent[key] ?? "-"
        }}
      />
    </div>
  )
}
