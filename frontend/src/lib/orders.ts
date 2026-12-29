import type { CartItem } from "@/lib/cart"
import type { Account } from "@/lib/types"

/**
 * Mock orders: the demo has no orders API, so a placed order is stored in
 * localStorage (per browser and account) and the confirmation screen reads it back.
 */
const ORDERS_KEY = "ecommerce.orders"
/** Same-tab signal that the stored orders changed (storage events only fire in other tabs). */
const ORDERS_CHANGED_EVENT = "ecommerce:orders-changed"

export const FREE_SHIPPING_THRESHOLD = 99
export const FLAT_SHIPPING = 4.95

export type OrderTotals = {
  currency: string
  subtotal: number
  shipping: number
  total: number
}

export type Order = {
  id: string
  /**
   * Composite `${role}:${id}` key of the account that placed the order, so an admin and a
   * user who share a numeric id never see each other's orders.
   * Missing only on legacy demo orders created before account history existed.
   */
  accountKey?: string
  /**
   * Legacy numeric account id, still parsed so old records remain valid.
   * The role behind a bare numeric id is unknown, so these orders stay unassigned
   * and hidden from every account — we never guess.
   */
  accountId?: number
  createdAt: string
  name: string
  email: string
  address: {
    line1: string
    city: string
    postalCode: string
    country: string
  }
  items: {
    productId: number
    name: string
    price: number
    currency: string
    quantity: number
  }[]
  totals: OrderTotals[]
  cardLast4: string
}

/** Composite key isolating accounts that share a numeric id across the admin and user tables. */
export function accountKeyFor(account: Pick<Account, "role" | "id">): string {
  return `${account.role}:${account.id}`
}

/** Shipping per currency unit: free at/above the threshold, flat rate below. */
export function shippingFor(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING
}

/** Per-currency subtotals with shipping — the same grouping as the cart sheet. */
export function totalsFor(items: CartItem[]): OrderTotals[] {
  const subtotals = new Map<string, number>()
  for (const { product, quantity } of items) {
    subtotals.set(product.currency, (subtotals.get(product.currency) ?? 0) + product.price * quantity)
  }
  return [...subtotals].map(([currency, subtotal]) => {
    const shipping = shippingFor(subtotal)
    return { currency, subtotal, shipping, total: subtotal + shipping }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === "string"
}

function isValidDate(value: unknown): value is string {
  return isString(value) && !Number.isNaN(Date.parse(value))
}

function parseAddress(value: unknown): Order["address"] | null {
  if (!isRecord(value)) return null
  if (!isString(value.line1) || !isString(value.city) || !isString(value.postalCode) || !isString(value.country)) {
    return null
  }
  return { line1: value.line1, city: value.city, postalCode: value.postalCode, country: value.country }
}

function parseItem(value: unknown): Order["items"][number] | null {
  if (!isRecord(value)) return null
  if (
    typeof value.productId !== "number" ||
    !isString(value.name) ||
    typeof value.price !== "number" ||
    !isString(value.currency) ||
    typeof value.quantity !== "number"
  ) {
    return null
  }
  return {
    productId: value.productId,
    name: value.name,
    price: value.price,
    currency: value.currency,
    quantity: value.quantity,
  }
}

function parseTotal(value: unknown): OrderTotals | null {
  if (!isRecord(value)) return null
  if (
    !isString(value.currency) ||
    typeof value.subtotal !== "number" ||
    typeof value.shipping !== "number" ||
    typeof value.total !== "number"
  ) {
    return null
  }
  return { currency: value.currency, subtotal: value.subtotal, shipping: value.shipping, total: value.total }
}

/**
 * Runtime validation for one stored entry. Malformed orders (bad items, totals, address
 * or an unparseable date) are dropped here, before any filtering, sorting or rendering,
 * so a single corrupt record cannot crash the order history.
 */
function parseOrder(value: unknown): Order | null {
  if (!isRecord(value)) return null
  if (
    !isString(value.id) ||
    !isValidDate(value.createdAt) ||
    !isString(value.name) ||
    !isString(value.email) ||
    !isString(value.cardLast4)
  ) {
    return null
  }
  const address = parseAddress(value.address)
  if (!address || !Array.isArray(value.items) || !Array.isArray(value.totals)) return null
  const items = value.items.map(parseItem)
  const totals = value.totals.map(parseTotal)
  if (items.some((item) => item === null) || totals.some((total) => total === null)) return null
  const order: Order = {
    id: value.id,
    createdAt: value.createdAt,
    name: value.name,
    email: value.email,
    address,
    items: items as Order["items"],
    totals: totals as OrderTotals[],
    cardLast4: value.cardLast4,
  }
  if (isString(value.accountKey)) order.accountKey = value.accountKey
  // Numeric-only legacy records stay valid but unassigned (no accountKey to match on).
  if (typeof value.accountId === "number") order.accountId = value.accountId
  return order
}

function parseOrders(raw: string | null): Order[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.map(parseOrder).filter((order): order is Order => order !== null)
  } catch {
    return []
  }
}

export function loadOrders(): Order[] {
  try {
    return parseOrders(localStorage.getItem(ORDERS_KEY))
  } catch {
    return []
  }
}

/** Pure newest-first filter over an already-loaded list. */
export function ordersForAccount(orders: Order[], accountKey: string): Order[] {
  return orders
    .filter((order) => order.accountKey === accountKey)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

/** Only orders explicitly assigned to this account key; legacy unassigned orders stay private. */
export function loadOrdersForAccount(accountKey: string): Order[] {
  return ordersForAccount(loadOrders(), accountKey)
}

/** Notify when the stored orders change, both across tabs (storage event) and in this tab. */
export function subscribeToOrders(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ORDERS_KEY) callback()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(ORDERS_CHANGED_EVENT, callback)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(ORDERS_CHANGED_EVENT, callback)
  }
}

let snapshotRaw: string | null | undefined
let snapshotOrders: Order[] = []

/**
 * Stable snapshot of all stored orders for useSyncExternalStore: re-parses only when the raw
 * storage string changes, so repeated reads return the same array reference (no render loop)
 * while any write — this tab, another tab, or a test seeding storage — is picked up.
 */
export function getOrdersSnapshot(): Order[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(ORDERS_KEY)
  } catch {
    raw = null
  }
  if (raw !== snapshotRaw) {
    snapshotRaw = raw
    snapshotOrders = parseOrders(raw)
  }
  return snapshotOrders
}

export type NewOrder = Pick<Order, "name" | "email" | "address" | "cardLast4"> & {
  accountKey: string
  items: CartItem[]
}

/** Thrown when the order could not be persisted; the caller must keep the cart. */
export class OrderPersistenceError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("The order could not be saved in this browser.", options)
    this.name = "OrderPersistenceError"
  }
}

export function createOrder(input: NewOrder): Order {
  const order: Order = {
    id: `TIR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    accountKey: input.accountKey,
    createdAt: new Date().toISOString(),
    name: input.name,
    email: input.email,
    address: input.address,
    cardLast4: input.cardLast4,
    items: input.items.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      price: product.price,
      currency: product.currency,
      quantity,
    })),
    totals: totalsFor(input.items),
  }
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify([...loadOrders(), order]))
  } catch (error) {
    // Storage unavailable or full — fail explicitly so the cart is kept and the user can retry.
    throw new OrderPersistenceError({ cause: error })
  }
  window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT))
  return order
}
