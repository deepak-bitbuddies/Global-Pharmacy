"use client"

import { useTranslations } from "next-intl"

import { renderStatusCell, type StatusColorMap } from "@/components/ui"
import { CustomColor } from "@/lib/types"
import { IndentStatus } from "../types"

const STATUS_COLOR_MAP: StatusColorMap<IndentStatus> = {
  [IndentStatus.Submitted]: CustomColor.warning,
  [IndentStatus.Ordered]: CustomColor.success,
  [IndentStatus.Cancelled]: CustomColor.default,
}

export function IndentStatusChip({ status }: { status: IndentStatus }) {
  const t = useTranslations("Indents.status")
  return renderStatusCell(status, STATUS_COLOR_MAP, {
    [IndentStatus.Submitted]: t("submitted"),
    [IndentStatus.Ordered]: t("ordered"),
    [IndentStatus.Cancelled]: t("cancelled"),
  })
}
