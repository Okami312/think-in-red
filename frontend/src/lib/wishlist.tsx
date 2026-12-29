import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useAuth } from "@/lib/auth"
import type { Product } from "@/lib/types"

const WISHLIST_KEY = "ecommerce.wishlist"
const ACCOUNT_KEY = "ecommerce.account"
const LEGACY_ADMIN_KEY = "ecommerce.admin"

type WishlistsByAccount = Record<string, Product[]>

type WishlistState = {
  items: Product[]
  count: number
  has: (productId: number) => boolean
  toggle: (product: Product) => void
}

const WishlistContext = createContext<WishlistState | null>(null)

function load(): WishlistsByAccount {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, items]) => Array.isArray(items))) as WishlistsByAccount
  } catch {
    return {}
  }
}

/**
 * Read the account at action time. Auth saves it before running a post-sign-in
 * action, so a heart clicked as a guest is saved to the new account, not a guest.
 * undefined means storage is unavailable; null means there is no signed-in account.
 */
function storedAccountKey(): string | null | undefined {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY) ?? localStorage.getItem(LEGACY_ADMIN_KEY)
    if (!raw) return null
    const account = JSON.parse(raw) as { id?: unknown }
    return typeof account.id === "number" || typeof account.id === "string" ? String(account.id) : null
  } catch {
    return undefined
  }
}

/** Browser-only wishlists, kept separate for each account on this browser. */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { account } = useAuth()
  const accountKey = account ? String(account.id) : null
  const accountKeyRef = useRef(accountKey)
  const [wishlists, setWishlists] = useState<WishlistsByAccount>(load)

  useEffect(() => {
    accountKeyRef.current = accountKey
  }, [accountKey])

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlists))
    } catch {
      // Storage can be unavailable; the in-memory wishlist still works.
    }
  }, [wishlists])

  const toggle = useCallback((product: Product) => {
    const storedKey = storedAccountKey()
    const key = storedKey === undefined ? accountKeyRef.current : storedKey
    if (!key) return
    setWishlists((previous) => {
      const current = previous[key] ?? []
      const saved = current.some((item) => item.id === product.id)
      return {
        ...previous,
        [key]: saved ? current.filter((item) => item.id !== product.id) : [...current, product],
      }
    })
  }, [])

  const items = useMemo(() => (accountKey ? (wishlists[accountKey] ?? []) : []), [accountKey, wishlists])
  const value = useMemo<WishlistState>(
    () => ({
      items,
      count: items.length,
      has: (productId) => items.some((item) => item.id === productId),
      toggle,
    }),
    [items, toggle],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWishlist() {
  const context = useContext(WishlistContext)
  if (!context) throw new Error("useWishlist must be used inside <WishlistProvider>")
  return context
}
