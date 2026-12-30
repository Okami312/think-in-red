import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ProductCard } from "@/components/product-card"
import { StoreLayout } from "@/components/store-layout"
import { loadOrders } from "@/lib/orders"
import { jsonResponse, makeProduct, mockFetch, mockMatchMedia, renderRoutes, signInAsUser } from "@/test/utils"

const PHONE = "(max-width: 639px)"
const mouse = makeProduct({ id: 26, name: "USB Mouse", category: "mice", price: 12, available_quantity: 9 })

function renderShop(path = "/shop") {
  return renderRoutes(
    [{ element: <StoreLayout />, children: [{ path: "*", element: <ProductCard product={mouse} /> }] }],
    { initialPath: path },
  )
}

function fillCart(quantity = 1) {
  localStorage.setItem("ecommerce.cart", JSON.stringify([{ product: mouse, quantity }]))
}

const pill = () => screen.getByRole("button", { name: /^Check out/ })
const queryPill = () => screen.queryByRole("button", { name: /^Check out/ })

async function unfold(user: ReturnType<typeof userEvent.setup>) {
  await user.click(pill())
  return screen.findByRole("dialog", { name: "Checkout" })
}

/** jsdom plays no CSS animations, so announce the end of the folding one. */
async function finishFolding(panel: HTMLElement) {
  await waitFor(() => expect(panel).toHaveAttribute("data-state", "closed"))
  fireEvent.animationEnd(panel)
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
}

async function placeOrder(user: ReturnType<typeof userEvent.setup>, panel: HTMLElement) {
  const inPanel = within(panel)
  await user.type(inPanel.getByLabelText("Street address"), "Torstraße 1")
  await user.type(inPanel.getByLabelText("Postal code"), "10119")
  await user.type(inPanel.getByLabelText("City"), "Berlin")
  await user.click(inPanel.getByRole("button", { name: "Continue" }))
  await user.click(await inPanel.findByRole("button", { name: "Use test card" }))
  await user.click(inPanel.getByRole("button", { name: "Continue" }))
  await user.click(await inPanel.findByRole("button", { name: "Place order" }))
}

describe("CartPill", () => {
  let media: ReturnType<typeof mockMatchMedia>
  beforeEach(() => {
    // reduced motion: jsdom can't animate the cart badge in the header
    media = mockMatchMedia({ [PHONE]: true, "(prefers-reduced-motion: reduce)": true })
    mockFetch().mockImplementation(() => jsonResponse([]))
  })
  afterEach(() => media.restore())

  it("appears after buying, with the item count and the total including shipping", async () => {
    signInAsUser()
    const user = userEvent.setup()
    renderShop()
    expect(queryPill()).not.toBeInTheDocument()

    const buy = screen.getByRole("button", { name: "Buy USB Mouse" })
    await user.click(buy)
    expect(pill()).toHaveTextContent(/1 item€16.95incl. shipping$/)
    await user.click(buy)
    expect(pill()).toHaveTextContent(/2 items€28.95incl. shipping$/)
  })

  it("stays away on wider screens and on the checkout page itself", () => {
    fillCart()
    const { unmount } = renderShop("/checkout")
    expect(queryPill()).not.toBeInTheDocument()
    unmount()

    media.set(PHONE, false)
    renderShop()
    expect(queryPill()).not.toBeInTheDocument()
  })

  it("unfolds into the checkout, and the Back button folds it without losing what was typed", async () => {
    signInAsUser()
    fillCart()
    const user = userEvent.setup()
    const { router } = renderShop()
    const panel = await unfold(user)
    await user.type(within(panel).getByLabelText("Street address"), "Torstraße 1")

    await act(() => router.navigate(-1))
    await finishFolding(panel)
    expect(router.state.location.pathname).toBe("/shop")

    expect(within(await unfold(user)).getByLabelText("Street address")).toHaveValue("Torstraße 1")
  })

  it("asks guests to sign in before unfolding", async () => {
    fillCart()
    const user = userEvent.setup()
    mockFetch().mockReturnValue(
      jsonResponse({
        access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b",
        user: { id: 7, email: "bob@example.com", name: "Bob", role: "user" },
      }),
    )
    renderShop()
    await user.click(pill())
    const signIn = within(await screen.findByRole("dialog", { name: "Sign In" }))
    await user.type(signIn.getByLabelText("Email"), "bob@example.com")
    await user.type(signIn.getByLabelText("Password"), "correct horse")
    await user.click(signIn.getByRole("button", { name: "Sign In" }))

    const panel = await screen.findByRole("dialog", { name: "Checkout" })
    expect(within(panel).getByLabelText("Name")).toHaveValue("Bob")
  })

  it("stays open for the receipt, then starts the next checkout from scratch", async () => {
    signInAsUser()
    fillCart()
    const user = userEvent.setup()
    renderShop()
    const panel = await unfold(user)
    await placeOrder(user, panel)
    expect(await within(panel).findByRole("heading", { name: "Thank you, Bob." })).toBeInTheDocument()
    expect(loadOrders()).toHaveLength(1)

    await user.click(within(panel).getByRole("button", { name: "Close" }))
    await finishFolding(panel)
    expect(queryPill()).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Buy USB Mouse" }))
    expect(within(await unfold(user)).getByLabelText("Street address")).toHaveValue("")
  })

  it("cancels the order when folded while it is processed, and can place it again", async () => {
    signInAsUser()
    fillCart()
    const user = userEvent.setup()
    renderShop()
    const panel = await unfold(user)
    await placeOrder(user, panel)
    expect(within(panel).getByRole("status")).toHaveTextContent("Processing your order")

    await user.click(within(panel).getByRole("button", { name: /^Close checkout/ }))
    await finishFolding(panel)
    expect(loadOrders()).toHaveLength(0)
    expect(pill()).toHaveTextContent("1 item")

    expect(within(await unfold(user)).getByRole("button", { name: "Place order" })).toBeInTheDocument()
  })
})
