import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { ProductCard } from "@/components/product-card"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders, signInAsUser } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

describe("ProductCard", () => {
  it("shows the product's name and price, and links to it", () => {
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    expect(screen.getByRole("heading", { name: "ThinkPad T470" })).toBeInTheDocument()
    expect(screen.getByText(/199[.,]00/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "ThinkPad T470" })).toHaveAttribute("href", "/products/8")
  })

  it("adds the product to the cart", async () => {
    signInAsUser()
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    await userEvent.click(screen.getByRole("button", { name: "Buy ThinkPad T470" }))
    const stored = JSON.parse(localStorage.getItem("ecommerce.cart")!)
    expect(stored).toEqual([expect.objectContaining({ quantity: 1, product: expect.objectContaining({ id: 8 }) })])
  })

  it("replaces Buy with faded text once all the stock is in the cart", async () => {
    signInAsUser()
    renderWithProviders(<ProductCard product={makeProduct({ id: 8, available_quantity: 1 })} />)
    await userEvent.click(screen.getByRole("button", { name: "Buy ThinkPad T470" }))
    expect(toast.success).toHaveBeenCalledWith("Added ThinkPad T470 to cart")

    jest.mocked(toast.success).mockClear()
    jest.mocked(toast.error).mockClear()
    const note = screen.getByText("Not available now")
    expect(note.tagName).toBe("SPAN")
    expect(note).toHaveClass("h-9", "text-muted-foreground", "opacity-60")
    expect(screen.queryByRole("button", { name: "Buy ThinkPad T470" })).not.toBeInTheDocument()

    await userEvent.click(note)
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem("ecommerce.cart")!)).toEqual([expect.objectContaining({ quantity: 1 })])
  })

  it("asks guests to sign in, then adds the product once they have", async () => {
    const user = userEvent.setup()
    mockFetch().mockReturnValue(
      jsonResponse({ access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b", user: { id: 7, email: "bob@example.com", name: "Bob", role: "user" } }),
    )
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    await user.click(screen.getByRole("button", { name: "Buy ThinkPad T470" }))
    expect(localStorage.getItem("ecommerce.cart")).toBe("[]")

    const dialog = await screen.findByRole("dialog", { name: "Sign In" })
    expect(dialog).toHaveTextContent("Sign in or create an account to buy.")
    await user.type(screen.getByLabelText("Email"), "bob@example.com")
    await user.type(screen.getByLabelText("Password"), "correct horse")
    await user.click(screen.getByRole("button", { name: "Sign In" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(JSON.parse(localStorage.getItem("ecommerce.cart")!)).toEqual([expect.objectContaining({ quantity: 1 })])
  })

  it("says why instead of offering Buy when it can't be bought", () => {
    renderWithProviders(<ProductCard product={makeProduct({ available_quantity: 0 })} />)
    expect(screen.queryByRole("button", { name: /^Buy/ })).not.toBeInTheDocument()
    expect(screen.getByText("Sold Out")).toBeInTheDocument()
  })

  it("shows the product photo when there is one", () => {
    renderWithProviders(<ProductCard product={makeProduct({ image_url: "/products/t470.webp" })} />)
    expect(screen.getByRole("img", { name: "ThinkPad T470" })).toHaveAttribute("src", "/products/t470.webp")
  })
})
