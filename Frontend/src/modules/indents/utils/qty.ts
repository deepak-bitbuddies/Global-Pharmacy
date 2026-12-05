/** Quantities are typed as text (so the box can be empty mid-edit); a usable one is a finite number above zero. */
export const isValidQty = (qty: string): boolean => qty.trim() !== "" && Number.isFinite(Number(qty)) && Number(qty) > 0
