import { act, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createOrder } from "@/lib/orders"
import { OrdersPage } from "@/pages/orders-page"
import { makeOrder, makeProduct, renderWithProviders, signInAsAdmin, signInAsUser } from "@/test/utils"

describe("OrdersPage", () => {
  it("asks guests to sign in without opening the modal automatically", async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("heading", { name: "Sign in to view your orders" })).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sign In" }))
    expect(await screen.findByRole("dialog", { name: "Sign In" })).toHaveTextContent(
      "Sign in or create an account to view your order history.",
    )
  })

  it("shows an empty state for an account with no orders", () => {
    signInAsUser({ id: 7 })
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("heading", { level: 1, name: "Order history" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop")
  })

  it("shows only the current account's orders, newest first, with items and totals", () => {
    signInAsUser({ id: 7 })
    const older = makeOrder({ id: "TIR-OLD001", accountKey: "user:7", createdAt: "2025-01-01T10:00:00.000Z" })
    const newer = makeOrder({
      id: "TIR-NEW001",
      accountKey: "user:7",
      createdAt: "2026-02-03T10:00:00.000Z",
      items: [
        { productId: 1, name: "ThinkPad T480", price: 279, currency: "EUR", quantity: 2 },
        { productId: 2, name: "ThinkPad Mouse", price: 20, currency: "EUR", quantity: 1 },
      ],
      totals: [{ currency: "EUR", subtotal: 578, shipping: 0, total: 578 }],
    })
    const other = makeOrder({ id: "TIR-OTHER", accountKey: "user:8", createdAt: "2026-03-01T10:00:00.000Z" })
    const legacy = makeOrder({ id: "TIR-LEGACY", accountKey: undefined, createdAt: "2026-04-01T10:00:00.000Z" })
    localStorage.setItem("ecommerce.orders", JSON.stringify([older, other, legacy, newer]))
    renderWithProviders(<OrdersPage />, "/orders")

    expect(screen.getByText("2 mock orders · newest first")).toBeInTheDocument()
    expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
      "Order TIR-NEW001",
      "Order TIR-OLD001",
    ])
    expect(screen.queryByRole("article", { name: "Order TIR-OTHER" })).not.toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "Order TIR-LEGACY" })).not.toBeInTheDocument()

    const card = screen.getByRole("article", { name: "Order TIR-NEW001" })
    expect(within(card).getByText("Items").nextSibling).toHaveTextContent("3")
    expect(within(card).getByRole("link", { name: "ThinkPad T480" })).toHaveAttribute("href", "/products/1")
    expect(within(card).getByText("Qty 2 × €279.00")).toBeInTheDocument()
    expect(within(card).getByText("€558.00")).toBeInTheDocument()
    expect(within(card).getByText("Total").nextSibling).toHaveTextContent("€578.00")
    expect(within(card).getByText(/Torstraße 1/)).toBeInTheDocument()
    expect(within(card).getByText(/Mock card •••• 4242/)).toBeInTheDocument()
    expect(within(card).getByText("Mock order")).toBeInTheDocument()
  })

  it("shows a subtotal only when shipping costs something", () => {
    signInAsUser({ id: 7 })
    const free = makeOrder({
      id: "TIR-FREE01",
      accountKey: "user:7",
      totals: [{ currency: "EUR", subtotal: 199, shipping: 0, total: 199 }],
    })
    const paid = makeOrder({
      id: "TIR-PAID01",
      accountKey: "user:7",
      totals: [{ currency: "EUR", subtotal: 42, shipping: 4.95, total: 46.95 }],
    })
    localStorage.setItem("ecommerce.orders", JSON.stringify([free, paid]))
    renderWithProviders(<OrdersPage />, "/orders")

    const freeCard = within(screen.getByRole("article", { name: "Order TIR-FREE01" }))
    expect(freeCard.queryByText("Subtotal")).not.toBeInTheDocument()
    expect(freeCard.getByText("Shipping").nextSibling).toHaveTextContent("Free")

    const paidCard = within(screen.getByRole("article", { name: "Order TIR-PAID01" }))
    expect(paidCard.getByText("Subtotal").nextSibling).toHaveTextContent("€42.00")
    expect(paidCard.getByText("Shipping").nextSibling).toHaveTextContent("€4.95")
    expect(paidCard.getByText("Total").nextSibling).toHaveTextContent("€46.95")
  })

  it("never shows an admin and a user with the same numeric id each other's orders or personal details", () => {
    const userOrder = makeOrder({
      id: "TIR-USER01",
      accountKey: "user:1",
      name: "Regular User",
      email: "user1@example.com",
      address: { line1: "Userstreet 5", city: "Hamburg", postalCode: "20095", country: "Germany" },
    })
    const adminOrder = makeOrder({
      id: "TIR-ADMIN1",
      accountKey: "admin:1",
      name: "Admin User",
      email: "admin@example.com",
      address: { line1: "Adminallee 9", city: "Munich", postalCode: "80331", country: "Germany" },
    })
    localStorage.setItem("ecommerce.orders", JSON.stringify([userOrder, adminOrder]))

    // Signed in as the admin (numeric id 1): only the admin's order and details are visible.
    signInAsAdmin()
    const adminView = renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("article", { name: "Order TIR-ADMIN1" })).toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "Order TIR-USER01" })).not.toBeInTheDocument()
    expect(screen.queryByText(/Userstreet 5/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Regular User/)).not.toBeInTheDocument()
    adminView.unmount()

    // Signed in as the user (same numeric id 1): only the user's order and details are visible.
    signInAsUser({ id: 1, name: "Regular User", email: "user1@example.com" })
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("article", { name: "Order TIR-USER01" })).toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "Order TIR-ADMIN1" })).not.toBeInTheDocument()
    expect(screen.queryByText(/Adminallee 9/)).not.toBeInTheDocument()
    expect(screen.queryByText(/admin@example.com/)).not.toBeInTheDocument()
  })

  it("keeps numeric-only legacy orders hidden from every account", () => {
    signInAsUser({ id: 7 })
    const legacy = makeOrder({ id: "TIR-LEGACY", accountKey: undefined, accountId: 7 })
    localStorage.setItem("ecommerce.orders", JSON.stringify([legacy]))
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument()
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
  })

  it("renders valid orders and skips malformed entries without crashing", () => {
    signInAsUser({ id: 7 })
    const valid = makeOrder({ id: "TIR-VALID1", accountKey: "user:7" })
    const brokenDate = { ...valid, id: "TIR-BROKEN", createdAt: "not-a-date" }
    const brokenItems = { ...valid, id: "TIR-BADITEM", items: [{ productId: "x" }] }
    localStorage.setItem(
      "ecommerce.orders",
      JSON.stringify([brokenDate, null, valid, brokenItems, { id: 123 }, "junk"]),
    )
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("article", { name: "Order TIR-VALID1" })).toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "Order TIR-BROKEN" })).not.toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "Order TIR-BADITEM" })).not.toBeInTheDocument()
    expect(screen.getByText("1 mock order · newest first")).toBeInTheDocument()
  })

  it("shows an order placed in the same tab without a reload", () => {
    signInAsUser({ id: 7 })
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument()

    act(() => {
      createOrder({
        accountKey: "user:7",
        name: "Bob Seller",
        email: "bob@example.com",
        address: { line1: "Torstraße 1", city: "Berlin", postalCode: "10119", country: "Germany" },
        items: [{ product: makeProduct(), quantity: 1 }],
        cardLast4: "4242",
      })
    })
    expect(screen.getByRole("article", { name: /^Order TIR-/ })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "No orders yet" })).not.toBeInTheDocument()
  })

  it("refreshes when another tab changes the stored orders", () => {
    signInAsUser({ id: 7 })
    renderWithProviders(<OrdersPage />, "/orders")
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument()

    act(() => {
      localStorage.setItem(
        "ecommerce.orders",
        JSON.stringify([makeOrder({ id: "TIR-TAB001", accountKey: "user:7" })]),
      )
      window.dispatchEvent(new StorageEvent("storage", { key: "ecommerce.orders" }))
    })
    expect(screen.getByRole("article", { name: "Order TIR-TAB001" })).toBeInTheDocument()

    // Orders of other accounts arriving the same way stay hidden.
    act(() => {
      localStorage.setItem(
        "ecommerce.orders",
        JSON.stringify([makeOrder({ id: "TIR-TAB002", accountKey: "user:8" })]),
      )
      window.dispatchEvent(new StorageEvent("storage", { key: "ecommerce.orders" }))
    })
    expect(screen.queryByRole("article", { name: "Order TIR-TAB002" })).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument()
  })
})
