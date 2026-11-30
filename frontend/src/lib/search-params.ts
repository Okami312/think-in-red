import { isCategory } from "@/lib/categories"
import { conditionLabel, formatStorage, hasComputerSpecs, isCondition, isKeyboardLayout, keyboardLayoutLabel } from "@/lib/listing"
import { SEARCH_SORTS, type ProductSearch, type SearchSort } from "@/lib/products"

/** URL keys the shop's filters use. They match the API's query parameters. */
export const FILTER_KEYS = [
  "condition",
  "model",
  "min_price",
  "max_price",
  "min_ram",
  "min_storage",
  "min_battery",
  "keyboard_layout",
] as const
export type FilterKey = (typeof FILTER_KEYS)[number]

/** Filters that only make sense for computers (see hasComputerSpecs). */
export const SPEC_FILTER_KEYS: readonly FilterKey[] = ["model", "min_ram", "min_storage", "min_battery", "keyboard_layout"]

function number(value: string | null, { int = false, min = 0, max = Number.POSITIVE_INFINITY } = {}) {
  if (value == null || value.trim() === "") return undefined
  const n = Number(value)
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) return undefined
  return n
}

/**
 * Reads the shop's search from the URL. Unknown or malformed values are
 * dropped, so an old or hand-edited link still shows sensible results.
 * Undefined keys are left out, keeping the React Query key stable.
 */
export function searchFromParams(params: URLSearchParams): ProductSearch {
  const category = params.get("category")
  const conditions = [...new Set((params.get("condition") ?? "").split(",").filter(isCondition))]
  const sort = params.get("sort")
  const layout = params.get("keyboard_layout")
  const specs = hasComputerSpecs(category)
  const page = number(params.get("page"), { int: true, min: 1 })

  const search: ProductSearch = {
    q: params.get("q")?.trim() || undefined,
    category: isCategory(category) ? category : undefined,
    condition: conditions.length > 0 ? conditions : undefined,
    min_price: number(params.get("min_price")),
    max_price: number(params.get("max_price")),
    model: specs ? params.get("model")?.trim() || undefined : undefined,
    min_ram: specs ? number(params.get("min_ram"), { int: true, min: 1 }) : undefined,
    min_storage: specs ? number(params.get("min_storage"), { int: true, min: 1 }) : undefined,
    min_battery: specs ? number(params.get("min_battery"), { int: true, max: 100 }) : undefined,
    keyboard_layout: specs && isKeyboardLayout(layout) ? layout : undefined,
    sort: sort && sort !== "featured" && sort in SEARCH_SORTS ? (sort as SearchSort) : undefined,
    page: page && page > 1 ? page : undefined,
  }
  return Object.fromEntries(Object.entries(search).filter(([, v]) => v !== undefined)) as ProductSearch
}

export type ActiveFilter = {
  key: FilterKey
  label: string
  /** For conditions: which one to remove (the others stay). */
  value?: string
}

/** The filters in effect, as removable chips. Search text and category have their own controls. */
export function activeFilters(search: ProductSearch): ActiveFilter[] {
  const chips: ActiveFilter[] = []
  for (const c of search.condition ?? []) chips.push({ key: "condition", value: c, label: conditionLabel(c) })
  if (search.model) chips.push({ key: "model", label: `Model ${search.model}` })
  if (search.min_price !== undefined) chips.push({ key: "min_price", label: `Price from ${search.min_price}` })
  if (search.max_price !== undefined) chips.push({ key: "max_price", label: `Price up to ${search.max_price}` })
  if (search.min_ram !== undefined) chips.push({ key: "min_ram", label: `${search.min_ram} GB+ RAM` })
  if (search.min_storage !== undefined)
    chips.push({ key: "min_storage", label: `${formatStorage(search.min_storage)}+ storage` })
  if (search.min_battery !== undefined) chips.push({ key: "min_battery", label: `Battery ${search.min_battery}%+` })
  if (search.keyboard_layout)
    chips.push({ key: "keyboard_layout", label: `${keyboardLayoutLabel(search.keyboard_layout)} keyboard` })
  return chips
}
