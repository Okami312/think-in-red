import {
  accountKeyFor,
  createOrder,
  FLAT_SHIPPING,
  loadOrders,
  loadOrdersForAccount,
  OrderPersistenceError,
  shippingFor,
  totalsFor,
} from "@/lib/orders"
import { makeOrder, makeProduct } from "@/test/utils"

describe("shippingFor", () => {
  it("is free at or above the threshold", () => {
    expect(shippingFor(99)).toBe(0)
    expect(shippingFor(279)).toBe(0)
  })

  it("is a flat rate below the threshold", () => {
    expect(shippingFor(12)).toBe(FLAT_SHIPPING)
    expect(shippingFor(98.99)).toBe(FLAT_SHIPPING)
  })
})

describe("totalsFor", () => {
  it("groups per currency with shipping", () => {
    const items = [
      { product: makeProduct({ id: 1, price: 50, currency: "EUR" }), quantity: 1 },
      { product: makeProduct({ id: 2, price: 30, currency: "EUR" }), quantity: 2 },
      { product: makeProduct({ id: 3, price: 200, currency: "USD" }), quantity: 1 },
    ]
    expect(totalsFor(items)).toEqual([
      { currency: "EUR", subtotal: 110, shipping: 0, total: 110 },
      { currency: "USD", subtotal: 200, shipping: 0, total: 200 },
    ])
  })

  it("adds flat shipping below the threshold", () => {
    const items = [{ product: makeProduct({ id: 1, price: 20, currency: "EUR" }), quantity: 1 }]
    expect(totalsFor(items)).toEqual([
      { currency: "EUR", subtotal: 20, shipping: FLAT_SHIPPING, total: 20 + FLAT_SHIPPING },
    ])
  })
})

describe("accountKeyFor", () => {
  it("combines role and id so equal numeric ids in different roles stay distinct", () => {
    expect(accountKeyFor({ role: "admin", id: 1 })).toBe("admin:1")
    expect(accountKeyFor({ role: "user", id: 1 })).toBe("user:1")
    expect(accountKeyFor({ role: "admin", id: 1 })).not.toBe(accountKeyFor({ role: "user", id: 1 }))
  })
})

describe("createOrder", () => {
  it("stores the order with its composite account key, id and item snapshots", () => {
    const items = [{ product: makeProduct({ id: 7, name: "ThinkPad X220", price: 169, currency: "EUR" }), quantity: 2 }]
    const order = createOrder({
      accountKey: "user:7",
      name: "Bob Seller",
      email: "bob@example.com",
      address: { line1: "Torstraße 1", city: "Berlin", postalCode: "10119", country: "Germany" },
      items,
      cardLast4: "4242",
    })

    expect(order.id).toMatch(/^TIR-[A-Z0-9]{6}$/)
    expect(order.accountKey).toBe("user:7")
    expect(order.items).toEqual([
      { productId: 7, name: "ThinkPad X220", price: 169, currency: "EUR", quantity: 2 },
    ])
    expect(order.totals[0].total).toBeCloseTo(338)
    expect(loadOrders()).toEqual([order])
  })

  it("throws and stores nothing when the persistence write fails", () => {
    const existing = makeOrder({ id: "TIR-KEEP01", accountKey: "user:7" })
    localStorage.setItem("ecommerce.orders", JSON.stringify([existing]))
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })
    try {
      expect(() =>
        createOrder({
          accountKey: "user:7",
          name: "Bob Seller",
          email: "bob@example.com",
          address: { line1: "Torstraße 1", city: "Berlin", postalCode: "10119", country: "Germany" },
          items: [{ product: makeProduct(), quantity: 1 }],
          cardLast4: "4242",
        }),
      ).toThrow(OrderPersistenceError)
    } finally {
      setItem.mockRestore()
    }
    expect(loadOrders().map((order) => order.id)).toEqual(["TIR-KEEP01"])
  })
})

describe("loadOrdersForAccount", () => {
  it("returns only that account's orders, newest first, and excludes legacy unassigned orders", () => {
    const older = makeOrder({ id: "TIR-OLD001", accountKey: "user:7", createdAt: "2025-01-01T10:00:00.000Z" })
    const newer = makeOrder({ id: "TIR-NEW001", accountKey: "user:7", createdAt: "2026-02-01T10:00:00.000Z" })
    const other = makeOrder({ id: "TIR-OTHER", accountKey: "user:8", createdAt: "2026-03-01T10:00:00.000Z" })
    const legacy = makeOrder({ id: "TIR-LEGACY", accountKey: undefined, createdAt: "2026-04-01T10:00:00.000Z" })
    localStorage.setItem("ecommerce.orders", JSON.stringify([older, other, legacy, newer]))

    expect(loadOrdersForAccount("user:7").map((order) => order.id)).toEqual(["TIR-NEW001", "TIR-OLD001"])
    expect(loadOrdersForAccount("user:8").map((order) => order.id)).toEqual(["TIR-OTHER"])
    expect(loadOrdersForAccount("user:99")).toEqual([])
  })

  it("isolates an admin and a user who share the same numeric id", () => {
    const adminOrder = makeOrder({
      id: "TIR-ADMIN1",
      accountKey: "admin:1",
      name: "Admin User",
      email: "admin@example.com",
    })
    const userOrder = makeOrder({
      id: "TIR-USER01",
      accountKey: "user:1",
      name: "Regular User",
      email: "user1@example.com",
    })
    localStorage.setItem("ecommerce.orders", JSON.stringify([adminOrder, userOrder]))

    const adminView = loadOrdersForAccount("admin:1")
    expect(adminView.map((order) => order.id)).toEqual(["TIR-ADMIN1"])
    expect(adminView.some((order) => order.email === "user1@example.com")).toBe(false)

    const userView = loadOrdersForAccount("user:1")
    expect(userView.map((order) => order.id)).toEqual(["TIR-USER01"])
    expect(userView.some((order) => order.email === "admin@example.com")).toBe(false)
  })

  it("keeps numeric-only legacy records valid but unassigned — never guessed into an account", () => {
    const legacy = makeOrder({ id: "TIR-LEGACY", accountKey: undefined, accountId: 7 })
    localStorage.setItem("ecommerce.orders", JSON.stringify([legacy]))

    // The record still parses…
    expect(loadOrders().map((order) => order.id)).toEqual(["TIR-LEGACY"])
    // …but no account can claim it, whichever role numeric id 7 might have.
    expect(loadOrdersForAccount("user:7")).toEqual([])
    expect(loadOrdersForAccount("admin:7")).toEqual([])
  })

  it("ignores corrupt or non-array storage", () => {
    localStorage.setItem("ecommerce.orders", "{not json")
    expect(loadOrdersForAccount("user:7")).toEqual([])
    localStorage.setItem("ecommerce.orders", "{}")
    expect(loadOrdersForAccount("user:7")).toEqual([])
  })

  it("drops malformed entries but keeps the valid orders around them", () => {
    const valid = makeOrder({ id: "TIR-VALID1", accountKey: "user:7" })
    const malformed: unknown[] = [
      null,
      "not an order",
      42,
      { id: "TIR-NODATE" }, // missing everything else
      { ...valid, id: "TIR-BADDATE", createdAt: "not-a-date" },
      { ...valid, id: "TIR-NOITEMS", items: "none" },
      { ...valid, id: "TIR-BADITEM", items: [{ productId: "x", name: "Bad" }] },
      { ...valid, id: "TIR-NOADDR", address: { line1: "Torstraße 1" } },
      { ...valid, id: "TIR-BADTOTAL", totals: [{ currency: "EUR", subtotal: "lots" }] },
      { ...valid, id: "TIR-NONAME", name: 123 },
    ]
    localStorage.setItem("ecommerce.orders", JSON.stringify([malformed[0], valid, ...malformed.slice(1)]))

    expect(loadOrders().map((order) => order.id)).toEqual(["TIR-VALID1"])
    expect(loadOrdersForAccount("user:7").map((order) => order.id)).toEqual(["TIR-VALID1"])
  })

  it("sorts newest first even when another entry has an invalid date", () => {
    const older = makeOrder({ id: "TIR-OLD001", accountKey: "user:7", createdAt: "2025-01-01T10:00:00.000Z" })
    const newer = makeOrder({ id: "TIR-NEW001", accountKey: "user:7", createdAt: "2026-02-01T10:00:00.000Z" })
    const broken = { ...makeOrder({ id: "TIR-BROKEN", accountKey: "user:7" }), createdAt: "yesterday-ish" }
    localStorage.setItem("ecommerce.orders", JSON.stringify([older, broken, newer]))

    expect(loadOrdersForAccount("user:7").map((order) => order.id)).toEqual(["TIR-NEW001", "TIR-OLD001"])
  })
})
