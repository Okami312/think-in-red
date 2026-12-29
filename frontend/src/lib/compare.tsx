import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { COMPARE_LIMIT } from "@/lib/comparison"
import type { Product } from "@/lib/types"

const STORAGE_KEY = "ecommerce.compare"

export type CompareToggleResult = "added" | "removed" | "limit"

type CompareState = {
  items: Product[]
  count: number
  has: (productId: number) => boolean
  toggle: (product: Product) => CompareToggleResult
  remove: (productId: number) => void
  clear: () => void
}

const CompareContext = createContext<CompareState | null>(null)

function isNullableString(value: unknown) {
  return value === null || value === undefined || typeof value === "string"
}

function isNullableNumber(value: unknown) {
  return value === null || value === undefined || (typeof value === "number" && Number.isFinite(value))
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false
  const product = value as Partial<Product>
  return (
    typeof product.id === "number" &&
    Number.isFinite(product.id) &&
    typeof product.name === "string" &&
    typeof product.category === "string" &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    typeof product.currency === "string" &&
    typeof product.available_quantity === "number" &&
    Number.isFinite(product.available_quantity) &&
    typeof product.condition === "string" &&
    isNullableString(product.image_url) &&
    isNullableString(product.sold_from) &&
    isNullableString(product.sold_to) &&
    isNullableString(product.model) &&
    isNullableString(product.cpu) &&
    isNullableNumber(product.ram_gb) &&
    isNullableNumber(product.storage_gb) &&
    isNullableNumber(product.screen_inches) &&
    isNullableNumber(product.battery_health) &&
    isNullableString(product.keyboard_layout) &&
    Array.isArray(product.specs) &&
    product.specs.every((spec) => {
      if (!spec || typeof spec !== "object") return false
      const row = spec as { label?: unknown; value?: unknown }
      return typeof row.label === "string" && typeof row.value === "string"
    }) &&
    (product.seller == null ||
      (typeof product.seller === "object" &&
        typeof product.seller.id === "number" &&
        Number.isFinite(product.seller.id) &&
        typeof product.seller.name === "string"))
  )
}

function load(): Product[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    if (!Array.isArray(parsed)) return []
    const seen = new Set<number>()
    return parsed
      .filter(isProduct)
      .filter((product) => {
        if (seen.has(product.id)) return false
        seen.add(product.id)
        return true
      })
      .slice(0, COMPARE_LIMIT)
  } catch {
    return []
  }
}

/** Browser-local comparison selection, shared by guests and accounts on this browser. */
export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Product[]>(load)
  const itemsRef = useRef(items)

  useEffect(() => {
    itemsRef.current = items
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Storage can be unavailable; the in-memory comparison still works.
    }
  }, [items])

  const toggle = useCallback((product: Product): CompareToggleResult => {
    const current = itemsRef.current
    const saved = current.some((item) => item.id === product.id)
    if (!saved && current.length >= COMPARE_LIMIT) return "limit"

    const next = saved
      ? current.filter((item) => item.id !== product.id)
      : [...current, product]
    itemsRef.current = next
    setItems(next)
    return saved ? "removed" : "added"
  }, [])

  const remove = useCallback((productId: number) => {
    const next = itemsRef.current.filter((item) => item.id !== productId)
    itemsRef.current = next
    setItems(next)
  }, [])

  const clear = useCallback(() => {
    itemsRef.current = []
    setItems([])
  }, [])

  const value = useMemo<CompareState>(
    () => ({
      items,
      count: items.length,
      has: (productId) => items.some((item) => item.id === productId),
      toggle,
      remove,
      clear,
    }),
    [items, toggle, remove, clear],
  )

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCompare() {
  const context = useContext(CompareContext)
  if (!context) throw new Error("useCompare must be used inside <CompareProvider>")
  return context
}
