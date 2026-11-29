/**
 * Guests may open this many different product pages before being asked to
 * sign in. Re-opening one they've already seen doesn't count again.
 *
 * Kept in the browser only: it's a nudge to sign up, not access control. The
 * catalogue itself is public (GET /products returns every product).
 */
export const GUEST_VIEW_LIMIT = 5

const KEY = "ecommerce.viewed"

export function viewedProducts(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(raw) ? raw.filter((x): x is number => Number.isInteger(x)) : []
  } catch {
    return []
  }
}

/** Whether a guest may open this product now (already seen, or under the limit). */
export function canGuestView(id: number, viewed = viewedProducts()): boolean {
  return viewed.includes(id) || viewed.length < GUEST_VIEW_LIMIT
}

/** Free views left once this product is counted (doesn't record anything). */
export function remainingAfterViewing(id: number, viewed = viewedProducts()): number {
  const count = viewed.includes(id) ? viewed.length : viewed.length + 1
  return Math.max(0, GUEST_VIEW_LIMIT - count)
}

/** Counts a product as seen; returns how many free views are left. */
export function recordGuestView(id: number): number {
  const viewed = viewedProducts()
  if (!viewed.includes(id) && viewed.length < GUEST_VIEW_LIMIT) {
    viewed.push(id)
    try {
      localStorage.setItem(KEY, JSON.stringify(viewed))
    } catch {
      // storage unavailable — the guest just isn't metered
    }
  }
  return Math.max(0, GUEST_VIEW_LIMIT - viewed.length)
}
