import { specSheet } from "@/lib/listing"
import type { Product } from "@/lib/types"

export const COMPARE_LIMIT = 3

const SPEC_LABEL_ALIASES = new Map([
  ["CPU", "Processor"],
  ["RAM", "Memory"],
  ["Display", "Screen"],
  ["Keyboard layout", "Keyboard"],
])

/** Align older free-form spec names with the structured labels used by newer listings. */
export function canonicalSpecLabel(label: string) {
  return SPEC_LABEL_ALIASES.get(label) ?? label
}

export type ComparisonSpecRow = { label: string; values: string[] }

/** Union of all spec rows, in selection order, with a placeholder for missing values. */
export function comparisonSpecRows(products: Product[]): ComparisonSpecRow[] {
  const sheets = products.map((product) => specSheet(product))
  const labels: string[] = []

  for (const sheet of sheets) {
    for (const spec of sheet) {
      const label = canonicalSpecLabel(spec.label)
      if (!labels.includes(label)) labels.push(label)
    }
  }

  return labels.map((label) => ({
    label,
    values: sheets.map((sheet) => {
      const match = sheet.find((spec) => canonicalSpecLabel(spec.label) === label)
      return match?.value.trim() ? match.value : "—"
    }),
  }))
}
