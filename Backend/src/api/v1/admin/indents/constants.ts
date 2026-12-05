/** Upper bound on items in one indent — a guard against runaway payloads, well above any real daily order. */
export const MAX_INDENT_LINES = 500

/** Purchase Sheet page size bounds — keyset-paginated, so a page is cheap regardless of how deep the user scrolls. */
export const ITEM_PAGE_SIZE_DEFAULT = 50
export const ITEM_PAGE_SIZE_MAX = 200

/** Date filters on indents follow the business's calendar day, not the database server's (UTC). */
export const BUSINESS_TIMEZONE = "Asia/Kolkata"

export const INDENT_PAGE_SIZE_DEFAULT = 20
export const INDENT_PAGE_SIZE_MAX = 100
