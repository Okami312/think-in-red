import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { ProductCard } from "@/components/product-card"
import { ProductPage } from "@/pages/product-page"
import type { Product } from "@/lib/types"
import { jsonResponse, makeProduct, mockFetch, mockMatchMedia, pageOf, renderRoutes, signInAsUser } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

const t470 = makeProduct({
  id: 1,
  name: "ThinkPad T470",
  available_quantity: 3,
  image_url: "/products/t470.webp",
  gallery: ["/products/t470-2.webp", "/images/up-1"],
  description: "Line one.\nLine two.",
})
const related = [2, 3, 4, 5, 6].map((id) => makeProduct({ id, name: `Laptop ${id}` }))
const mouse = makeProduct({ id: 9, name: "Mouse", category: "mice" })

function renderProduct(path: string, products: Product[] = [t470, ...related, mouse], one?: () => Promise<Response>) {
  mockFetch().mockImplementation((url) => {
    const m = /\/products\/(\d+)$/.exec(String(url))
    if (m) {
      if (one) return one()
      const p = products.find((x) => x.id === Number(m[1]))
      return p ? jsonResponse(p) : jsonResponse({ message: "Product with ID 99 not found" }, 404)
    }
    const search = /\/products\/search\?(.*)$/.exec(String(url))
    if (search) {
      const q = new URLSearchParams(search[1])
      const limit = Number(q.get("limit") ?? 24)
      const matches = products.filter((p) => p.category === q.get("category"))
      return jsonResponse(pageOf(matches.slice(0, limit), { limit, total: matches.length }))
    }
    return jsonResponse(products)
  })
  return renderRoutes(
    [
      { path: "/products/:id", element: <ProductPage /> },
      { path: "/shop", element: <ProductCard product={t470} /> },
    ],
    { initialPath: path },
  )
}

describe("ProductPage", () => {
  beforeEach(() => jest.clearAllMocks())

  it("shows the product: breadcrumb, price, description, specs and stock", async () => {
    renderProduct("/products/1")
    expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" })
    expect(within(crumbs).getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop")
    expect(within(crumbs).getByRole("link", { name: "Laptops" })).toHaveAttribute("href", "/shop?category=laptops")
    expect(screen.getByText("€199.00")).toBeInTheDocument()
    expect(screen.getByText(/Line one\./)).toBeInTheDocument()
    expect(screen.getByText("Intel Core i5-7300U")).toBeInTheDocument()
    expect(screen.getByText("In stock").nextSibling).toHaveTextContent("3")
  })

  it("goes back to the shop list it was opened from, also by way of a related product", async () => {
    const user = userEvent.setup()
    const { router } = renderProduct("/shop?category=laptops&page=2")
    await user.click(screen.getByRole("link", { name: "ThinkPad T470" }))
    await user.click(await screen.findByRole("link", { name: "Laptop 2" }))
    await screen.findByRole("heading", { level: 1, name: "Laptop 2" })

    await user.click(screen.getByRole("link", { name: "Back to the shop" }))
    expect(router.state.location).toMatchObject({ pathname: "/shop", search: "?category=laptops&page=2" })
  })

  it("goes back to the whole shop when it wasn't opened from there", async () => {
    renderProduct("/products/1")
    expect(await screen.findByRole("link", { name: "Back to the shop" })).toHaveAttribute("href", "/shop")
  })

  it("uses dynamic product data and the uploaded cover in social metadata", async () => {
    renderProduct("/products/1", [
      makeProduct({
        id: 1,
        name: "ThinkPad X220",
        description: "A classic 12-inch ThinkPad.",
        image_url: "/images/x220-cover",
      }),
    ])
    expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad X220" })).toBeInTheDocument()

    await waitFor(() => expect(document.title).toBe("ThinkPad X220 · ThinkInRed"))
    expect(document.head.querySelector('meta[property="og:description"]')?.getAttribute("content")).toBe(
      "A classic 12-inch ThinkPad.",
    )
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
      "http://api.test/images/x220-cover",
    )
    expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute("content")).toBe("product")
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "http://site.test/products/1",
    )
  })

  it("switches gallery photos with dots and previous/next, resolving uploaded ones against the API", async () => {
    const user = userEvent.setup()
    renderProduct("/products/1")
    const controls = await screen.findByRole("group", { name: "Product images" })
    expect(within(controls).getAllByRole("button")).toHaveLength(5)
    expect(within(controls).getByRole("button", { name: "Previous image" })).toBeInTheDocument()
    expect(within(controls).getByRole("button", { name: "Next image" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "ThinkPad T470" })).toHaveAttribute("src", "/products/t470.webp")

    await user.click(within(controls).getByRole("button", { name: "Show image 3 of 3" }))
    expect(within(controls).getByRole("button", { name: "Show image 3 of 3" })).toHaveAttribute("aria-pressed", "true")
    expect(await screen.findByRole("img", { name: "ThinkPad T470 — image 3" })).toHaveAttribute("src", "http://api.test/images/up-1")

    await user.click(within(controls).getByRole("button", { name: "Next image" }))
    expect(within(controls).getByRole("button", { name: "Show image 1 of 3" })).toHaveAttribute("aria-pressed", "true")
    await user.click(within(controls).getByRole("button", { name: "Previous image" }))
    expect(within(controls).getByRole("button", { name: "Show image 3 of 3" })).toHaveAttribute("aria-pressed", "true")
  })

  it("loads the main photo right away (it's the LCP) and uses 44px dot controls instead of thumbnails", async () => {
    renderProduct("/products/1")
    const main = await screen.findByRole("img", { name: "ThinkPad T470" })
    expect(main).toHaveAttribute("loading", "eager")
    expect(main).toHaveAttribute("fetchpriority", "high")
    const controls = screen.getByRole("group", { name: "Product images" })
    expect(within(controls).getByRole("button", { name: "Previous image" })).toHaveClass("size-11")
    expect(within(controls).getByRole("button", { name: "Next image" })).toHaveClass("size-11")
    expect(within(controls).getByRole("button", { name: "Show image 1 of 3" })).toHaveClass("size-11")
    expect(controls.querySelectorAll("img")).toHaveLength(0)
  })

  it("hides the image dot controls with fewer than two photos", async () => {
    renderProduct("/products/2")
    await screen.findByRole("heading", { level: 1, name: "Laptop 2" })
    expect(screen.queryByRole("group", { name: "Product images" })).not.toBeInTheDocument()
  })

  it("adds the chosen quantity to the cart, capped at what's in stock", async () => {
    const user = userEvent.setup()
    signInAsUser()
    renderProduct("/products/1")
    await screen.findByRole("heading", { level: 1 })
    const plus = screen.getByRole("button", { name: "Increase quantity" })
    const minus = screen.getByRole("button", { name: "Decrease quantity" })
    expect(minus).toBeDisabled()
    await user.click(plus)
    await user.click(plus)
    expect(plus).toBeDisabled() // 3 in stock
    await user.click(minus)

    await user.click(screen.getByRole("button", { name: "Add to Cart" }))
    expect(toast.success).toHaveBeenCalledWith("Added 2 × ThinkPad T470 to cart")
    expect(JSON.parse(localStorage.getItem("ecommerce.cart")!)).toEqual([expect.objectContaining({ quantity: 2 })])

    // Only 1 left to add; then the button explains why it's disabled.
    expect(plus).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Add to Cart" }))
    expect(screen.getByRole("button", { name: "All Stock Is in Your Cart" })).toBeDisabled()
  })

  it("saves the product to the wishlist from the detail page", async () => {
    const user = userEvent.setup()
    signInAsUser()
    renderProduct("/products/1")
    await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })

    const add = screen.getByRole("button", { name: "Add ThinkPad T470 to wishlist" })
    expect(add).toHaveTextContent("Add to Wishlist")
    expect(add).toHaveClass("max-sm:size-14!", "max-sm:flex-none")
    expect(add.querySelector("span")).toHaveClass("max-sm:hidden")
    expect(add.parentElement).toHaveClass("flex-row")
    await user.click(add)
    expect(toast.success).toHaveBeenCalledWith("Saved ThinkPad T470 to your wishlist")
    expect(screen.getByRole("button", { name: "Remove ThinkPad T470 from wishlist" })).toHaveTextContent("Saved to Wishlist")
    expect(JSON.parse(localStorage.getItem("ecommerce.wishlist")!)[7]).toEqual([
      expect.objectContaining({ id: 1 }),
    ])
  })

  it("adds the product to comparison from the detail page without requiring an account", async () => {
    const user = userEvent.setup()
    renderProduct("/products/1")
    await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })

    const add = screen.getByRole("button", { name: "Compare ThinkPad T470" })
    expect(add).toHaveTextContent("Compare")
    expect(add).toHaveClass("max-sm:size-14!", "max-sm:flex-none")
    expect(add.querySelector("span")).toHaveClass("max-sm:hidden")
    expect(add.parentElement).toHaveClass("flex-row")
    await user.click(add)
    expect(screen.getByRole("button", { name: "Compare ThinkPad T470" })).toHaveTextContent("Compare")
    expect(screen.getByRole("button", { name: "Compare ThinkPad T470" })).toHaveAttribute("aria-pressed", "true")
    expect(toast.success).toHaveBeenCalledWith("Added ThinkPad T470 to comparison")
    expect(JSON.parse(localStorage.getItem("ecommerce.compare")!)).toEqual([expect.objectContaining({ id: 1 })])
  })

  it("on phones shows wishlist and compare as icons beside a primary Add to Cart button below the stepper", async () => {
    const media = mockMatchMedia({ "(max-width: 639px)": true })
    try {
      const user = userEvent.setup()
      signInAsUser()
      renderProduct("/products/1")
      await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })

      const container = screen.getByRole("button", { name: "Decrease quantity" }).parentElement!
        .parentElement as HTMLElement
      expect(container).toHaveClass("mt-8", "w-full", "flex-col")
      expect(container).not.toHaveClass("mx-auto", "max-w-80")
      const stepper = container.firstElementChild as HTMLElement
      const actions = container.lastElementChild as HTMLElement
      expect(stepper).toHaveClass("max-sm:w-full")
      expect(stepper.querySelector("[aria-live]")).toHaveClass("max-sm:text-lg")
      expect(actions).toHaveClass("flex", "items-center", "gap-2")
      const wishlist = within(actions).getByRole("button", { name: "Add ThinkPad T470 to wishlist" })
      const compare = within(actions).getByRole("button", { name: "Compare ThinkPad T470" })
      const buy = within(actions).getByRole("button", { name: "Add to Cart" })
      expect(wishlist.parentElement).toBe(actions)
      expect(compare.parentElement).toBe(actions)
      expect(buy.parentElement).toBe(actions)
      expect(buy).toHaveClass("h-14!", "flex-1", "rounded-full", "text-lg!")
      expect(buy).toHaveTextContent("Add to Cart")

      await user.click(buy)
      expect(toast.success).toHaveBeenCalledWith("Added 1 × ThinkPad T470 to cart")
    } finally {
      media.restore()
    }
  })

  it("records the view and shows other recently viewed products", async () => {
    localStorage.setItem(
      "ecommerce.recentlyViewed",
      JSON.stringify([makeProduct({ id: 8, name: "ThinkPad X220" })]),
    )
    renderProduct("/products/1")
    expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ecommerce.recentlyViewed")!)
      expect(stored.map((product: { id: number }) => product.id)).toEqual([1, 8])
    })
    const carousel = screen.getByRole("region", { name: "Recently viewed" })
    expect(within(carousel).getByRole("heading", { level: 3, name: "ThinkPad X220" })).toBeInTheDocument()
    expect(within(carousel).queryByRole("heading", { name: "ThinkPad T470" })).not.toBeInTheDocument()
  })

  it("can't be bought before its sale date, and says when it can", async () => {
    renderProduct("/products/1", [makeProduct({ id: 1, sold_from: "2099-03-01" })])
    expect(await screen.findByText("Available to order from Mar 1, 2099.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeDisabled()
  })

  it("replaces the buy button with faded text when sold out on phones", async () => {
    const media = mockMatchMedia({ "(max-width: 639px)": true })
    try {
      renderProduct("/products/1", [makeProduct({ id: 1, available_quantity: 0 })])
      await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })

      const note = screen.getByText("Not available now")
      expect(note.tagName).toBe("SPAN")
      expect(note).toHaveClass("flex-1", "text-muted-foreground", "opacity-60", "max-sm:h-14", "max-sm:text-lg")
      expect(screen.queryByRole("button", { name: "Add to Cart" })).not.toBeInTheDocument()
      expect(screen.getByText("Sold Out")).toBeInTheDocument()
      const actions = screen.getByRole("button", { name: "Decrease quantity" }).parentElement!.parentElement!
        .lastElementChild as HTMLElement
      expect(within(actions).getByText("Not available now")).toBe(note)
    } finally {
      media.restore()
    }
  })

  it("replaces the buy button with faded text when discontinued on desktop", async () => {
    renderProduct("/products/1", [makeProduct({ id: 1, sold_to: "2000-01-01" })])
    await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })

    const note = screen.getByText("Not available now")
    expect(note.tagName).toBe("SPAN")
    expect(note).toHaveClass("h-9", "flex-1", "text-muted-foreground", "opacity-60")
    expect(screen.queryByRole("button", { name: "Add to Cart" })).not.toBeInTheDocument()
    expect(screen.getByText("Discontinued")).toBeInTheDocument()
  })

  it("shows up to four related products from the same category", async () => {
    renderProduct("/products/1")
    const section = (await screen.findByRole("heading", { name: "More Laptops" })).closest("section")!
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Laptop 2",
      "Laptop 3",
      "Laptop 4",
      "Laptop 5",
    ])
  })

  it("hides related products when there are none; the spec sheet keeps condition and stock", async () => {
    renderProduct("/products/9", [makeProduct({ id: 9, name: "Mouse", category: "mice", specs: [] })])
    await screen.findByRole("heading", { level: 1, name: "Mouse" })
    const sheet = screen.getByRole("heading", { name: "Specifications" }).closest("section")!
    expect(within(sheet).getAllByRole("term").map((dt) => dt.textContent)).toEqual(["Condition", "In stock"])
    expect(screen.queryByRole("heading", { name: /^More / })).not.toBeInTheDocument()
  })

  it.each(["/products/99", "/products/abc", "/products/0"])("shows Not Found for %s", async (path) => {
    renderProduct(path)
    expect(await screen.findByRole("heading", { name: "Page Not Found" })).toBeInTheDocument()
  })

  it("offers a retry when the server fails", async () => {
    const user = userEvent.setup()
    let fail = true
    renderProduct("/products/1", undefined, () => (fail ? jsonResponse({ message: "Database down" }, 500) : jsonResponse(t470)))
    expect(await screen.findByText("Database down")).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole("button", { name: /Try again/i }))
    expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()
  })
  it("links to the seller's page, with the listing date and without the store's promises", async () => {
    renderProduct("/products/1", [
      makeProduct({ id: 1, seller_id: 7, seller: { id: 7, name: "Bob Seller" }, created_at: "2026-11-02T12:00:00Z" }),
    ])
    expect(await screen.findByRole("link", { name: "Bob Seller" })).toHaveAttribute("href", "/sellers/7")
    expect(screen.getByText(/Sold by/)).toHaveTextContent(/Listed .*2026/)
    expect(screen.queryByText("Tested before shipping")).not.toBeInTheDocument()
  })

  it("shows the condition, key specs and one merged spec sheet", async () => {
    renderProduct("/products/1", [
      makeProduct({
        id: 1,
        condition: "refurbished",
        cpu: "Intel Core i5-7300U",
        ram_gb: 16,
        storage_gb: 512,
        battery_health: 91,
        keyboard_layout: "de",
        specs: [
          { label: "Released", value: "2017" },
          { label: "Memory", value: "16 GB DDR4" }, // agrees, adds detail: kept
          { label: "Storage", value: "256 GB SSD" }, // out of date: replaced
        ],
      }),
    ])
    await screen.findByRole("heading", { level: 1 })
    expect(screen.getAllByText("Refurbished")).toHaveLength(2) // badge + spec sheet
    expect(screen.getByText("i5-7300U · 16 GB · 512 GB")).toBeInTheDocument()
    const rows = within(screen.getByRole("heading", { name: "Specifications" }).closest("section")!)
      .getAllByRole("term")
      .map((dt) => `${dt.textContent}: ${dt.nextElementSibling?.textContent}`)
    expect(rows).toEqual([
      "Condition: Refurbished",
      "Processor: Intel Core i5-7300U",
      "Memory: 16 GB DDR4",
      "Storage: 512 GB",
      "Battery health: 91%",
      "Keyboard: German",
      "Released: 2017",
      "In stock: 5",
    ])
  })

  it("hides the sold-by line for the store's own products", async () => {
    renderProduct("/products/2")
    await screen.findByRole("heading", { level: 1, name: "Laptop 2" })
    expect(screen.queryByText(/Sold by/)).not.toBeInTheDocument()
    expect(screen.getByText("Tested before shipping")).toBeInTheDocument()
  })

  it("asks guests to sign in before adding to the cart", async () => {
    const user = userEvent.setup()
    renderProduct("/products/1")
    await screen.findByRole("heading", { level: 1 })
    await user.click(screen.getByRole("button", { name: "Add to Cart" }))
    expect(await screen.findByRole("dialog", { name: "Sign In" })).toHaveTextContent("Sign in or create an account to buy.")
    expect(toast.success).not.toHaveBeenCalled()
    expect(localStorage.getItem("ecommerce.cart")).toBe("[]")
  })

  describe("guest view limit", () => {
    const viewed = () => JSON.parse(localStorage.getItem("ecommerce.viewed") ?? "[]")

    it("counts each product once and says how many free views are left", async () => {
      renderProduct("/products/1")
      await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })
      expect(screen.getByText(/4 free product views left\./)).toBeInTheDocument()
      expect(viewed()).toEqual([1])
    })

    it("doesn't count a product the guest has already seen", async () => {
      localStorage.setItem("ecommerce.viewed", JSON.stringify([1, 2, 3, 4, 5]))
      renderProduct("/products/3")
      await screen.findByRole("heading", { level: 1, name: "Laptop 3" })
      expect(screen.getByText(/This is your last free product view\./)).toBeInTheDocument()
      expect(viewed()).toEqual([1, 2, 3, 4, 5])
    })

    it("after five products, hides the details and opens the sign-in modal", async () => {
      localStorage.setItem("ecommerce.viewed", JSON.stringify([2, 3, 4, 5, 6]))
      renderProduct("/products/1")
      const dialog = await screen.findByRole("dialog", { name: "Sign In" })
      expect(dialog).toHaveTextContent("You've viewed 5 products.")
      // The open modal hides the page behind it from assistive tech, hence `hidden: true`.
      expect(screen.getByRole("heading", { name: "Sign in to keep browsing", hidden: true })).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Add to Cart", hidden: true })).not.toBeInTheDocument()
      expect(viewed()).toEqual([2, 3, 4, 5, 6])
    })

    it("lets the guest keep browsing once they sign in from the modal", async () => {
      const user = userEvent.setup()
      localStorage.setItem("ecommerce.viewed", JSON.stringify([2, 3, 4, 5, 6]))
      renderProduct("/products/1")
      await screen.findByRole("dialog", { name: "Sign In" })
      const fetchMock = globalThis.fetch as jest.Mock
      const products = fetchMock.getMockImplementation()!
      fetchMock.mockImplementation((url: string, init?: RequestInit) =>
        String(url).endsWith("/auth/signin")
          ? jsonResponse({ access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b", user: { id: 7, email: "b@x.io", name: "Bob", role: "user" } })
          : products(url, init),
      )
      await user.type(screen.getByLabelText("Email"), "b@x.io")
      await user.type(screen.getByLabelText("Password"), "correct horse")
      await user.click(screen.getByRole("button", { name: "Sign In" }))
      expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()
      expect(screen.queryByText(/free product view/)).not.toBeInTheDocument()
    })

    it("doesn't apply to signed-in visitors", async () => {
      signInAsUser()
      localStorage.setItem("ecommerce.viewed", JSON.stringify([2, 3, 4, 5, 6]))
      renderProduct("/products/1")
      expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()
      expect(screen.queryByText(/free product view/)).not.toBeInTheDocument()
    })

    it("doesn't count pages that weren't found", async () => {
      renderProduct("/products/99")
      await screen.findByRole("heading", { name: "Page Not Found" })
      expect(viewed()).toEqual([])
    })
  })
})
