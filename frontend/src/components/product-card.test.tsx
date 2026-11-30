import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ProductCard } from "@/components/product-card"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders, signInAsUser } from "@/test/utils"

describe("ProductCard", () => {
  it("shows the product, its category, key specs and price, and links to it", () => {
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    expect(screen.getByRole("heading", { name: "ThinkPad T470" })).toBeInTheDocument()
    expect(screen.getByText("Laptops · Used")).toBeInTheDocument()
    // No structured specs: falls back to the first spec rows.
    expect(screen.getByText("2017 · Intel Core i5-7300U")).toBeInTheDocument()
    expect(screen.getByText(/199[.,]00/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "ThinkPad T470" })).toHaveAttribute("href", "/products/8")
  })

  it("summarises structured specs and condition", () => {
    renderWithProviders(
      <ProductCard
        product={makeProduct({
          condition: "refurbished",
          cpu: "Intel Core i5-8350U",
          ram_gb: 16,
          storage_gb: 1000,
          screen_inches: 14,
        })}
      />,
    )
    expect(screen.getByText("Laptops · Refurbished")).toBeInTheDocument()
    expect(screen.getByText("i5-8350U · 16 GB · 1 TB · 14″")).toBeInTheDocument()
  })

  it("adds the product to the cart", async () => {
    signInAsUser()
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    await userEvent.click(screen.getByRole("button", { name: "Add ThinkPad T470 to cart" }))
    const stored = JSON.parse(localStorage.getItem("ecommerce.cart")!)
    expect(stored).toEqual([expect.objectContaining({ quantity: 1, product: expect.objectContaining({ id: 8 }) })])
  })

  it("asks guests to sign in, then adds the product once they have", async () => {
    const user = userEvent.setup()
    mockFetch().mockReturnValue(
      jsonResponse({ access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b", user: { id: 7, email: "bob@example.com", name: "Bob", role: "user" } }),
    )
    renderWithProviders(<ProductCard product={makeProduct({ id: 8 })} />)
    await user.click(screen.getByRole("button", { name: "Add ThinkPad T470 to cart" }))
    expect(localStorage.getItem("ecommerce.cart")).toBe("[]")

    const dialog = await screen.findByRole("dialog", { name: "Sign In" })
    expect(dialog).toHaveTextContent("Sign in or create an account to buy.")
    await user.type(screen.getByLabelText("Email"), "bob@example.com")
    await user.type(screen.getByLabelText("Password"), "correct horse")
    await user.click(screen.getByRole("button", { name: "Sign In" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(JSON.parse(localStorage.getItem("ecommerce.cart")!)).toEqual([expect.objectContaining({ quantity: 1 })])
  })

  it("can't be added when sold out", () => {
    renderWithProviders(<ProductCard product={makeProduct({ available_quantity: 0 })} />)
    expect(screen.getByRole("button", { name: /to cart/ })).toBeDisabled()
  })

  it("shows the product photo when there is one", () => {
    renderWithProviders(<ProductCard product={makeProduct({ image_url: "/products/t470.webp" })} />)
    expect(screen.getByRole("img", { name: "ThinkPad T470" })).toHaveAttribute("src", "/products/t470.webp")
  })
})
