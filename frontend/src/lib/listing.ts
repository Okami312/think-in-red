import type { Product } from "@/lib/types"

// Fixed listing values. Keep in sync with ecommerce-main/src/products/listing.ts.

export const CONDITIONS = [
  { value: "new", label: "New", hint: "Unused, in its original packaging" },
  { value: "refurbished", label: "Refurbished", hint: "Restored and tested to work like new" },
  { value: "used", label: "Used", hint: "Works fully and shows signs of use" },
  { value: "for_parts", label: "For Parts", hint: "Doesn’t work fully; for repair or parts" },
] as const

export type Condition = (typeof CONDITIONS)[number]["value"]

export const CONDITION_VALUES = CONDITIONS.map((c) => c.value) as [Condition, ...Condition[]]

export function isCondition(value: string | null | undefined): value is Condition {
  return CONDITIONS.some((c) => c.value === value)
}

export function conditionLabel(value: string) {
  return CONDITIONS.find((c) => c.value === value)?.label ?? value
}

export const KEYBOARD_LAYOUTS = [
  { value: "us", label: "US English" },
  { value: "uk", label: "UK English" },
  { value: "de", label: "German" },
  { value: "fr", label: "French" },
  { value: "it", label: "Italian" },
  { value: "es", label: "Spanish" },
  { value: "nordic", label: "Nordic" },
  { value: "other", label: "Other" },
] as const

export type KeyboardLayout = (typeof KEYBOARD_LAYOUTS)[number]["value"]

export const KEYBOARD_LAYOUT_VALUES = KEYBOARD_LAYOUTS.map((l) => l.value) as [KeyboardLayout, ...KeyboardLayout[]]

export function isKeyboardLayout(value: string | null | undefined): value is KeyboardLayout {
  return KEYBOARD_LAYOUTS.some((l) => l.value === value)
}

export function keyboardLayoutLabel(value: string) {
  return KEYBOARD_LAYOUTS.find((l) => l.value === value)?.label ?? value
}

/** Categories whose listings have computer specs (model, CPU, RAM…). */
export const SPEC_CATEGORIES: readonly string[] = ["laptops", "desktops"]

export function hasComputerSpecs(category: string | null | undefined) {
  return !category || SPEC_CATEGORIES.includes(category)
}

/** 512 → "512 GB", 1000 → "1 TB", 1500 → "1.5 TB". */
export function formatStorage(gb: number) {
  return gb >= 1000 ? `${Number((gb / 1000).toFixed(1))} TB` : `${gb} GB`
}

/** 14 → 14″, 12.5 → 12.5″ */
export function formatScreen(inches: number) {
  return `${inches}″`
}

/** "Intel Core i7-10510U" → "i7-10510U": short enough for a product card. */
export function shortCpu(cpu: string) {
  return cpu
    .replace(/,.*$/, "")
    .replace(/^(Intel|AMD)\s+/i, "")
    .replace(/^Core\s+/i, "")
    .trim()
}

/** Label/value rows for a product's structured specs, skipping empty ones. */
export function structuredSpecs(product: Product): { label: string; value: string }[] {
  const rows: [string, string | null][] = [
    ["Condition", conditionLabel(product.condition)],
    ["Model", product.model],
    ["Processor", product.cpu],
    ["Memory", product.ram_gb != null ? `${product.ram_gb} GB` : null],
    ["Storage", product.storage_gb != null ? formatStorage(product.storage_gb) : null],
    ["Screen", product.screen_inches != null ? formatScreen(product.screen_inches) : null],
    ["Battery health", product.battery_health != null ? `${product.battery_health}%` : null],
    ["Keyboard", product.keyboard_layout ? keyboardLayoutLabel(product.keyboard_layout) : null],
  ]
  return rows.filter((r): r is [string, string] => Boolean(r[1])).map(([label, value]) => ({ label, value }))
}

/**
 * One line for a product card, e.g. "i7-10510U · 16 GB · 512 GB · 14″".
 * Falls back to the first spec rows for listings without structured specs.
 */
export function cardSpecs(product: Product): string {
  const parts = [
    product.cpu && shortCpu(product.cpu),
    product.ram_gb != null && `${product.ram_gb} GB`,
    product.storage_gb != null && formatStorage(product.storage_gb),
    product.screen_inches != null && formatScreen(product.screen_inches),
  ].filter(Boolean)
  if (parts.length > 0) return parts.join(" · ")
  return product.specs
    .filter((s) => s.label !== "Condition")
    .slice(0, 2)
    .map((s) => s.value)
    .join(" · ")
}

/** Older listings name some rows differently, e.g. "Display" for the screen. */
const SPEC_ALIASES: Record<string, string[]> = {
  Processor: ["CPU"],
  Memory: ["RAM"],
  Screen: ["Display"],
  Keyboard: ["Keyboard layout"],
}

const squash = (s: string) => s.toLowerCase().replace(/[\s″"”]/g, "")

/**
 * The product page's spec sheet: structured specs first, then the free-form rows.
 * Where both describe the same thing, one row is kept: the free-form wording when
 * it agrees and adds detail ("16 GB DDR4" for 16 GB), otherwise the structured
 * value, which is what the shop's filters use.
 */
export function specSheet(product: Product): { label: string; value: string }[] {
  const free = [...product.specs]
  const rows = structuredSpecs(product).map((row) => {
    const labels = [row.label, ...(SPEC_ALIASES[row.label] ?? [])]
    const i = free.findIndex((s) => labels.includes(s.label))
    if (i === -1) return row
    const [match] = free.splice(i, 1)
    return squash(match.value).includes(squash(row.value)) ? match : row
  })
  return [...rows, ...free]
}
