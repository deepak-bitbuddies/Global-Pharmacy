"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"

import { CustomButton, CustomCard, CustomInput, CustomPageHeader, customToast } from "@/components/ui"
import type { ApiErrorPayload } from "@/lib/axios"
import { AddItemBar } from "../components/add-item-bar"
import { IndentLinesEditor, type IndentDraftLine } from "../components/indent-lines-editor"
import { INDENT_ROUTES, formatIndentNo } from "../constants"
import { useCreateIndent } from "../hooks/use-indents"
import type { PurchaseSheetItem } from "../types"
import { isValidQty } from "../utils/qty"

/** The operator's "Place Order" screen: add items one at a time with a quantity, review the list, submit the indent. */
export function NewIndentPage() {
  const t = useTranslations("Indents")
  const router = useRouter()
  const [lines, setLines] = useState<IndentDraftLine[]>([])
  const [note, setNote] = useState("")
  const { mutate: submitIndent, isPending } = useCreateIndent()

  const allQtysValid = lines.every((line) => isValidQty(line.qty))
  const canSubmit = lines.length > 0 && allQtysValid

  /** Adding an item that's already in the list just updates its quantity — an indent never lists the same item twice. */
  const addLine = (item: PurchaseSheetItem, qty: string) => {
    const exists = lines.some((line) => line.item.itemId === item.itemId)
    setLines((prev) => (exists ? prev.map((line) => (line.item.itemId === item.itemId ? { ...line, qty } : line)) : [...prev, { item, qty }]))
    if (exists) customToast.success(t("add.updated", { item: item.name }))
  }

  const changeQty = (itemId: string, qty: string) => setLines((prev) => prev.map((line) => (line.item.itemId === itemId ? { ...line, qty } : line)))
  const removeLine = (itemId: string) => setLines((prev) => prev.filter((line) => line.item.itemId !== itemId))

  const handleSubmit = () => {
    if (!canSubmit) return
    submitIndent(
      { note: note.trim() || undefined, lines: lines.map((line) => ({ itemId: line.item.itemId, qty: Number(line.qty) })) },
      {
        onSuccess: (indent) => {
          customToast.success(t("add.submitted", { indentNo: formatIndentNo(indent.indentNo) }))
          router.push(INDENT_ROUTES.detail(indent.id))
        },
        onError: (error: ApiErrorPayload) => customToast.danger(error.message || t("add.submitFailed")),
      },
    )
  }

  return (
    <div className="space-y-3">
      <CustomPageHeader title={t("newIndentTitle")} description={t("newIndentDescription")} />

      <AddItemBar onAdd={addLine} />

      <IndentLinesEditor lines={lines} onQtyChange={changeQty} onRemove={removeLine} />

      <CustomCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <CustomInput value={note} onChange={setNote} label={t("add.note")} placeholder={t("add.notePlaceholder")} fullWidth />
        </div>
        <CustomButton onClick={handleSubmit} isDisabled={!canSubmit} loading={isPending}>
          {t("add.submit", { count: lines.length })}
        </CustomButton>
      </CustomCard>
    </div>
  )
}
