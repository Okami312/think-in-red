import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { WishlistPage } from "@/pages/wishlist-page"
import { makeProduct, renderWithProviders, signInAsUser } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

describe("WishlistPage", () => {
  it("lets guests open the sign-in modal from the prompt", async () => {
    const user = userEvent.setup()
    renderWithProviders(<WishlistPage />, "/wishlist")
    expect(screen.getByRole("heading", { name: "Sign in to view your wishlist" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sign In" }))
    expect(await screen.findByRole("dialog", { name: "Sign In" })).toHaveTextContent(
      "Sign in or create an account to view your wishlist.",
    )
  })

  it("shows an empty state with a way back to the shop", () => {
    signInAsUser()
    renderWithProviders(<WishlistPage />, "/wishlist")
    expect(screen.getByRole("heading", { level: 1, name: "Your wishlist" })).toBeInTheDocument()
    expect(screen.getByText("Your wishlist is empty")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop")
  })

  it("shows only the current account's items and removes them in place", async () => {
    const user = userEvent.setup()
    signInAsUser({ id: 7 })
    localStorage.setItem(
      "ecommerce.wishlist",
      JSON.stringify({
        7: [makeProduct({ id: 8, name: "ThinkPad X220" })],
        8: [makeProduct({ id: 9, name: "ThinkPad T480" })],
      }),
    )
    renderWithProviders(<WishlistPage />, "/wishlist")

    expect(screen.getByRole("heading", { level: 3, name: "ThinkPad X220" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "ThinkPad T480" })).not.toBeInTheDocument()
    expect(screen.getByText("1 saved item")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Continue shopping" })).toHaveAttribute("href", "/shop")

    await user.click(screen.getByRole("button", { name: "Remove ThinkPad X220 from wishlist" }))
    expect(await screen.findByText("Your wishlist is empty")).toBeInTheDocument()
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ecommerce.wishlist")!)
      expect(stored[7]).toEqual([])
      expect(stored[8]).toEqual([expect.objectContaining({ id: 9 })])
    })
  })
})
