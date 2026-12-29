import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { Product } from "@/lib/types"

const STORAGE_KEY = "ecommerce.recentlyViewed"
const LIMIT = 8

type RecentlyViewedState = {
  items: Product[]
  record: (product: Product) => void
}

const RecentlyViewedContext = createContext<RecentlyViewedState | null>(null)

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false
  const product = value as Partial<Product>
  return typeof product.id === "number" && typeof product.name === "string"
}

function load(): Product[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(parsed) ? parsed.filter(isProduct).slice(0, LIMIT) : []
  } catch {
    return []
  }
}

/** Browser-local product history, newest first. Guests and accounts share it on this browser. */
export function RecentlyViewedProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Product[]>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Storage can be unavailable; the in-memory history still works.
    }
  }, [items])

  const record = useCallback((product: Product) => {
    setItems((previous) => [product, ...previous.filter((item) => item.id !== product.id)].slice(0, LIMIT))
  }, [])

  const value = useMemo(() => ({ items, record }), [items, record])
  return <RecentlyViewedContext.Provider value={value}>{children}</RecentlyViewedContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRecentlyViewed() {
  const context = useContext(RecentlyViewedContext)
  if (!context) throw new Error("useRecentlyViewed must be used inside <RecentlyViewedProvider>")
  return context
}
