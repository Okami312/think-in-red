import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { StoreLayout } from "@/components/store-layout"
import { makeProduct, mockMatchMedia, renderRoutes, signInAsUser } from "@/test/utils"

jest.mock("lenis", () => jest.fn())
jest.mock("lenis/dist/lenis.css", () => ({}), { virtual: true })

const PHONE = "(max-width: 639px)"
const mouse = makeProduct({ id: 26, name: "USB Mouse", category: "mice", price: 12, available_quantity: 9 })

function renderStore(path = "/shop") {
  return renderRoutes(
    [{ element: <StoreLayout />, children: [{ path: "*", element: <p>Page content</p> }] }],
    { initialPath: path },
  )
}

function fillCart() {
  localStorage.setItem("ecommerce.cart", JSON.stringify([{ product: mouse, quantity: 2 }]))
}

describe("CartPill", () => {
  it("shows the bottom pill on phones and unfolds the checkout upwards, not the side panel", async () => {
    const media = mockMatchMedia({ [PHONE]: true })
    try {
      signInAsUser()
      fillCart()
      const user = userEvent.setup()
      renderStore()

      const pill = await screen.findByRole("button", { name: "Open checkout, 2 items" })
      expect(pill).toHaveClass("fixed", "bottom-4", "left-4", "h-14", "rounded-full")
      expect(screen.getByRole("button", { name: "Cart, 2 items" })).toHaveClass("hidden", "sm:inline-flex")
      expect(pill).toHaveTextContent("2 items")
      expect(pill).toHaveTextContent("€28.95")
      expect(pill).toHaveTextContent("incl. shipping")
      expect(pill).toHaveClass("dark", "border-white/10")
      expect(pill.querySelector(".lucide-chevron-down")).not.toBeNull()

      await user.click(pill)
      const panel = await screen.findByRole("dialog", { name: "Checkout" })
      expect(panel).toHaveClass("checkout-panel", "fixed", "inset-0")
      expect(within(panel).getByRole("heading", { name: "Checkout" })).toBeInTheDocument()
      expect(within(panel).getByRole("button", { name: "Close checkout" })).toHaveClass("size-10", "rounded-full")
      expect(await within(panel).findByRole("heading", { name: "Almost yours." })).toBeInTheDocument()
      expect(screen.queryByRole("dialog", { name: "Your Cart" })).not.toBeInTheDocument()

      // Folding back down keeps the checkout mounted but hidden.
      await user.click(within(panel).getByRole("button", { name: "Close checkout" }))
      fireEvent.animationEnd(panel)
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Checkout" })).not.toBeInTheDocument())
      expect(screen.getByRole("button", { name: "Open checkout, 2 items" })).toBeInTheDocument()
    } finally {
      media.restore()
    }
  })

  it("folds on Back and preserves the entered form state", async () => {
    const media = mockMatchMedia({ [PHONE]: true })
    try {
      signInAsUser()
      fillCart()
      const user = userEvent.setup()
      const { router } = renderStore()

      const pill = await screen.findByRole("button", { name: "Open checkout, 2 items" })
      await user.click(pill)
      const panel = await screen.findByRole("dialog", { name: "Checkout" })
      const name = await within(panel).findByDisplayValue("Bob Seller")
      await user.clear(name)
      await user.type(name, "Typed Name")

      await act(async () => {
        await router.navigate(-1)
      })
      fireEvent.animationEnd(panel)
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Checkout" })).not.toBeInTheDocument())

      await user.click(pill)
      const reopened = await screen.findByRole("dialog", { name: "Checkout" })
      expect(await within(reopened).findByDisplayValue("Typed Name")).toBeInTheDocument()
    } finally {
      media.restore()
    }
  })

  it("asks guests to sign in instead of opening the checkout", async () => {
    const media = mockMatchMedia({ [PHONE]: true })
    try {
      fillCart()
      const user = userEvent.setup()
      renderStore()

      await user.click(await screen.findByRole("button", { name: "Open checkout, 2 items" }))
      expect(await screen.findByText(/Sign in or create an account to check out/)).toBeInTheDocument()
      expect(screen.queryByRole("dialog", { name: "Checkout" })).not.toBeInTheDocument()
    } finally {
      media.restore()
    }
  })

  it("stays away on wider screens and on the checkout page", () => {
    const media = mockMatchMedia({ [PHONE]: false })
    try {
      fillCart()
      const { unmount } = renderStore()
      expect(screen.queryByRole("button", { name: /Open checkout/ })).not.toBeInTheDocument()
      unmount()

      media.set(PHONE, true)
      renderStore("/checkout")
      expect(screen.queryByRole("button", { name: /Open checkout/ })).not.toBeInTheDocument()
    } finally {
      media.restore()
    }
  })
})
