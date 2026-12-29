import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { ProductCard } from "@/components/product-card"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders, signInAsUser } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

const product = makeProduct({ id: 8, name: "ThinkPad X220" })

describe("WishlistButton", () => {
  beforeEach(() => jest.clearAllMocks())

  it("saves and removes a card product without touching another account's wishlist", async () => {
    const user = userEvent.setup()
    signInAsUser()
    localStorage.setItem("ecommerce.wishlist", JSON.stringify({ 8: [makeProduct({ id: 9 })] }))
    renderWithProviders(<ProductCard product={product} />)

    await user.click(screen.getByRole("button", { name: "Add ThinkPad X220 to wishlist" }))
    const savedButton = screen.getByRole("button", { name: "Remove ThinkPad X220 from wishlist" })
    expect(savedButton).toHaveAttribute("aria-pressed", "true")
    expect(savedButton).toHaveAttribute("data-variant", "default")
    expect(savedButton).not.toHaveClass("bg-background/85")
    expect(toast.success).toHaveBeenCalledWith("Saved ThinkPad X220 to your wishlist")
    await waitFor(() => expect(JSON.parse(localStorage.getItem("ecommerce.wishlist")!)[7]).toHaveLength(1))

    await user.click(screen.getByRole("button", { name: "Remove ThinkPad X220 from wishlist" }))
    expect(toast.success).toHaveBeenCalledWith("Removed ThinkPad X220 from your wishlist")
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ecommerce.wishlist")!)
      expect(stored[7]).toEqual([])
      expect(stored[8]).toEqual([expect.objectContaining({ id: 9 })])
    })
  })

  it("saves a guest's heart click to the account they sign into", async () => {
    const user = userEvent.setup()
    mockFetch().mockReturnValue(
      jsonResponse({
        access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b",
        user: { id: 7, email: "bob@example.com", name: "Bob", role: "user" },
      }),
    )
    renderWithProviders(<ProductCard product={product} />)

    await user.click(screen.getByRole("button", { name: "Add ThinkPad X220 to wishlist" }))
    const dialog = await screen.findByRole("dialog", { name: "Sign In" })
    expect(dialog).toHaveTextContent("Sign in or create an account to save items to your wishlist.")
    await user.type(screen.getByLabelText("Email"), "bob@example.com")
    await user.type(screen.getByLabelText("Password"), "correct horse")
    await user.click(screen.getByRole("button", { name: "Sign In" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("ecommerce.wishlist")!)[7]).toEqual([
        expect.objectContaining({ id: 8 }),
      ])
    })
    expect(screen.getByRole("button", { name: "Remove ThinkPad X220 from wishlist" })).toHaveAttribute("aria-pressed", "true")
  })
})
