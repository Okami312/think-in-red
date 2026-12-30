import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useAuth } from "@/lib/auth"
import { loadOrders } from "@/lib/orders"
import { CheckoutPage } from "@/pages/checkout-page"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders, signInAsUser } from "@/test/utils"

function seedCart() {
  const product = makeProduct({ id: 1, name: "ThinkPad T480", price: 279, currency: "EUR", available_quantity: 6 })
  localStorage.setItem("ecommerce.cart", JSON.stringify([{ product, quantity: 1 }]))
}

function renderCheckout() {
  mockFetch().mockImplementation(() => jsonResponse([]))
  return renderWithProviders(<CheckoutPage />)
}

/** Buttons that drive the real auth context, so tests can sign out or switch accounts mid-checkout. */
function AuthHarness() {
  const { logout, signIn } = useAuth()
  return (
    <>
      <button onClick={logout}>Sign out</button>
      <button onClick={() => signIn("admin@example.com", "password")}>Switch to admin</button>
    </>
  )
}

/** Fetch mock that answers /auth/signin with an admin session (numeric id 1, like the signed-in user's id in some tests). */
function mockAuthFetch() {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "")
  const token = `${b64({ alg: "HS256" })}.${b64({ sub: 1, role: "admin", exp: Date.now() / 1000 + 3600 })}.sig`
  return mockFetch().mockImplementation((input) => {
    if (String(input).includes("/auth/signin")) {
      return jsonResponse({
        access_token: token,
        user: { id: 1, email: "admin@example.com", name: "Admin User", role: "admin" },
      })
    }
    return jsonResponse([])
  })
}

function renderCheckoutWithHarness() {
  mockFetch().mockImplementation(() => jsonResponse([]))
  return renderWithProviders(
    <>
      <AuthHarness />
      <CheckoutPage />
    </>,
  )
}

async function fillDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Street address"), "Torstraße 1")
  await user.type(screen.getByLabelText("Postal code"), "10119")
  await user.type(screen.getByLabelText("City"), "Berlin")
  await user.click(screen.getByRole("button", { name: "Continue" }))
  await screen.findByRole("heading", { name: "Payment" })
}

async function fillPayment(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Use test card" }))
  await user.click(screen.getByRole("button", { name: "Continue" }))
  await screen.findByText(/•••• 4242/)
}

describe("CheckoutPage", () => {
  it("asks guests to sign in first", async () => {
    seedCart()
    renderCheckout()
    expect(screen.getByRole("heading", { name: "Sign in to checkout" })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe("Checkout · ThinkInRed"))
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex,nofollow")
  })

  it("shows an empty state when the cart is empty", () => {
    signInAsUser()
    renderCheckout()
    expect(screen.getByRole("heading", { name: "Your cart is empty" })).toBeInTheDocument()
  })

  it("changes quantity and removes items from the order summary", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckout()

    await user.click(screen.getByLabelText("Increase quantity of ThinkPad T480"))
    // the quantity readout sits between the two buttons; €558.00 shows up as line, subtotal and total
    expect(screen.getByLabelText("Decrease quantity of ThinkPad T480").nextSibling).toHaveTextContent("2")
    expect(within(screen.getByLabelText("Order summary")).getAllByText("€558.00").length).toBeGreaterThan(0)

    await user.click(screen.getByLabelText("Remove ThinkPad T480"))
    expect(await screen.findByRole("heading", { name: "Your cart is empty" })).toBeInTheDocument()
  })

  it("validates the details step before continuing", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckout()

    // Name and email are prefilled from the account.
    expect(screen.getByLabelText("Name")).toHaveValue("Bob Seller")
    expect(screen.getByLabelText("Email")).toHaveValue("bob@example.com")

    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(await screen.findByText("Enter your street address")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Contact & shipping" })).toBeInTheDocument()
  })

  it("rejects an invalid card number", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckout()

    await fillDetails(user)
    await user.type(screen.getByLabelText("Card number"), "1234123412341234")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(await screen.findByText("Enter a valid 16-digit card number")).toBeInTheDocument()
  })

  it("places a demo order, clears the cart and stores the order under the composite account key", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckout()

    await fillDetails(user)
    await fillPayment(user)

    // Review shows the masked card and the address.
    expect(screen.getByText(/Torstraße 1/)).toBeInTheDocument()

    // The printer takes over: processing, then printing the receipt, then confirmed.
    await user.click(screen.getByRole("button", { name: "Place order" }))
    expect(screen.getByRole("status")).toHaveTextContent("Processing your order")
    expect(screen.getByText("€279.00")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Place order" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Back to the shop" })).not.toBeInTheDocument()

    expect(await screen.findByText(/TIR-[A-Z0-9]{6}/, {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Printing your receipt")
    expect(screen.getByRole("heading", { name: /Thank you, Bob/ })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Back to the shop" })).toHaveAttribute("href", "/shop")
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Order confirmed"))
    await waitFor(() => expect(document.title).toBe("Order Confirmed · ThinkInRed"))

    // Cart cleared, order stored with free shipping over €99.
    expect(JSON.parse(localStorage.getItem("ecommerce.cart") ?? "[]")).toHaveLength(0)
    const orders = loadOrders()
    expect(orders).toHaveLength(1)
    expect(orders[0].accountKey).toBe("user:7")
    expect(orders[0].cardLast4).toBe("4242")
    expect(orders[0].totals[0].total).toBeCloseTo(279)
    expect(screen.getByRole("link", { name: "View order history" })).toHaveAttribute("href", "/orders")
  })

  it("hides entered details behind the auth gate after sign-out", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckoutWithHarness()

    await fillDetails(user)
    await fillPayment(user)
    expect(screen.getByText(/Torstraße 1/)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sign out" }))
    expect(screen.getByRole("heading", { name: "Sign in to checkout" })).toBeInTheDocument()
    expect(screen.queryByText(/Torstraße 1/)).not.toBeInTheDocument()
    expect(screen.queryByText(/•••• 4242/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Street address")).not.toBeInTheDocument()
  })

  it("hides the confirmation behind the auth gate after sign-out", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckoutWithHarness()

    await fillDetails(user)
    await fillPayment(user)
    await user.click(screen.getByRole("button", { name: "Place order" }))
    expect(await screen.findByText(/TIR-[A-Z0-9]{6}/, {}, { timeout: 4000 })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sign out" }))
    expect(screen.getByRole("heading", { name: "Sign in to checkout" })).toBeInTheDocument()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(screen.queryByText(/Thank you, Bob/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Torstraße 1/)).not.toBeInTheDocument()
  })

  it("resets all checkout state when the account switches, so the new account cannot see or submit the old one's data", async () => {
    signInAsUser({ id: 7, name: "Bob Seller" })
    seedCart()
    const user = userEvent.setup()
    mockAuthFetch()
    renderWithProviders(
      <>
        <AuthHarness />
        <CheckoutPage />
      </>,
    )

    await fillDetails(user)
    await fillPayment(user)
    expect(screen.getByText(/Torstraße 1/)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Switch to admin" }))
    // The new account gets a fresh checkout on the details step, prefilled from its own account.
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Admin User"))
    expect(screen.getByLabelText("Email")).toHaveValue("admin@example.com")
    expect(screen.getByLabelText("Street address")).toHaveValue("")
    expect(screen.queryByText(/Torstraße 1/)).not.toBeInTheDocument()
    expect(screen.queryByText(/•••• 4242/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Place order" })).not.toBeInTheDocument()
  })

  it("aborts placement without writing or clearing the cart when the account changes mid-wait", async () => {
    signInAsUser({ id: 7 })
    seedCart()
    const user = userEvent.setup()
    mockAuthFetch()
    renderWithProviders(
      <>
        <AuthHarness />
        <CheckoutPage />
      </>,
    )

    await fillDetails(user)
    await fillPayment(user)
    await user.click(screen.getByRole("button", { name: "Place order" }))
    // Switch accounts while the simulated payment wait is still running.
    await user.click(screen.getByRole("button", { name: "Switch to admin" }))
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Admin User"))

    // Let the original 1200 ms wait elapse: nothing may be written or cleared.
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(loadOrders()).toEqual([])
    expect(JSON.parse(localStorage.getItem("ecommerce.cart") ?? "[]")).toHaveLength(1)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("aborts placement without writing or clearing the cart when the page unmounts mid-wait", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    const view = renderCheckout()

    await fillDetails(user)
    await fillPayment(user)
    await user.click(screen.getByRole("button", { name: "Place order" }))
    view.unmount()

    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(loadOrders()).toEqual([])
    expect(JSON.parse(localStorage.getItem("ecommerce.cart") ?? "[]")).toHaveLength(1)
  })

  it("keeps the cart and offers a retry when the order cannot be persisted", async () => {
    signInAsUser()
    seedCart()
    const user = userEvent.setup()
    renderCheckout()

    await fillDetails(user)
    await fillPayment(user)

    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })
    try {
      await user.click(screen.getByRole("button", { name: "Place order" }))
      expect(await screen.findByRole("alert", {}, { timeout: 4000 })).toHaveTextContent(/cart is unchanged/)

      // No confirmation, nothing stored, cart untouched, retry available.
      expect(screen.queryByRole("status")).not.toBeInTheDocument()
      expect(loadOrders()).toEqual([])
      expect(JSON.parse(localStorage.getItem("ecommerce.cart") ?? "[]")).toHaveLength(1)
      expect(screen.getByRole("button", { name: "Place order" })).toBeEnabled()
    } finally {
      setItem.mockRestore()
    }

    // Retry succeeds once storage works again.
    await user.click(screen.getByRole("button", { name: "Place order" }))
    expect(await screen.findByText(/TIR-[A-Z0-9]{6}/, {}, { timeout: 4000 })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem("ecommerce.cart") ?? "[]")).toHaveLength(0)
    const orders = loadOrders()
    expect(orders).toHaveLength(1)
    expect(orders[0].accountKey).toBe("user:7")
  })
})
