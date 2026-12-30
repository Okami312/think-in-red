import { act, render, screen, waitFor } from "@testing-library/react"
import App from "@/App"
import { jsonResponse, makeOrder, makeProduct, mockFetch, signInAsAdmin, signInAsUser, pageOf } from "@/test/utils"

jest.mock("lenis", () => jest.fn())
jest.mock("lenis/dist/lenis.css", () => ({}), { virtual: true })

/**
 * App's browser router is created once at import time and follows the real
 * history, so tests move it like a browser would: pushState + popstate.
 */
async function renderAppAt(path: string) {
  act(() => {
    window.history.pushState(null, "", path)
    window.dispatchEvent(new PopStateEvent("popstate"))
  })
  await act(async () => {
    render(<App />)
  })
}

async function expectTitle(title: string) {
  await waitFor(() => expect(document.title).toBe(title))
}

function metaContent(selector: string) {
  return document.head.querySelector(selector)?.getAttribute("content") ?? null
}

describe("App routes", () => {
  beforeEach(() => {
    mockFetch().mockImplementation((url) => {
      const t470 = makeProduct({ id: 1, name: "ThinkPad T470" })
      if (/\/products\/1$/.test(String(url))) return jsonResponse(t470)
      if (/\/products\/search/.test(String(url))) return jsonResponse(pageOf([t470]))
      if (/\/products\/facets/.test(String(url))) return jsonResponse({ models: [] })
      if (/\/users\/7$/.test(String(url)))
        return jsonResponse({ id: 7, name: "Bob Seller", member_since: "2026-01-15T10:00:00Z", listings: 1 })
      return jsonResponse([t470])
    })
  })

  it("serves the home page inside the store layout", async () => {
    await renderAppAt("/")
    expect(
      screen.getByRole("heading", { level: 1, name: "Every machine has a past. Give it a future." }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Skip to Content" })).toBeInTheDocument()
    await expectTitle("ThinkInRed — ThinkPad laptops, monitors & gear")
  })

  it("redirects signed-in users from the landing page to the shop", async () => {
    signInAsUser()
    await renderAppAt("/")
    expect(await screen.findByRole("heading", { level: 1, name: "Shop All" })).toBeInTheDocument()
    expect(window.location.pathname).toBe("/shop")
    expect(
      screen.queryByRole("heading", { level: 1, name: "Every machine has a past. Give it a future." }),
    ).not.toBeInTheDocument()
    await expectTitle("Shop All · ThinkInRed")
  })

  it("serves the shop", async () => {
    await renderAppAt("/shop")
    expect(await screen.findByRole("heading", { level: 1, name: "Shop All" })).toBeInTheDocument()
    await expectTitle("Shop All · ThinkInRed")
  })

  it("serves seller pages", async () => {
    await renderAppAt("/sellers/7")
    expect(await screen.findByRole("heading", { level: 1, name: "Bob Seller" })).toBeInTheDocument()
    await expectTitle("Bob Seller · ThinkInRed")
    expect(metaContent('meta[property="og:type"]')).toBe("profile")
  })

  it("serves product pages", async () => {
    await renderAppAt("/products/1")
    expect(await screen.findByRole("heading", { level: 1, name: "ThinkPad T470" })).toBeInTheDocument()
    await expectTitle("ThinkPad T470 · ThinkInRed")
    expect(metaContent('meta[property="og:title"]')).toBe("ThinkPad T470 · ThinkInRed")
    expect(metaContent('meta[property="og:type"]')).toBe("product")
  })

  it("serves the comparison page", async () => {
    await renderAppAt("/compare")
    expect(await screen.findByRole("heading", { level: 1, name: "Compare products" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Nothing to compare yet" })).toBeInTheDocument()
    await expectTitle("Compare Products · ThinkInRed")
    expect(metaContent('meta[name="robots"]')).toBe("noindex,nofollow")
  })

  it("serves order history for the signed-in account", async () => {
    signInAsUser({ id: 7 })
    localStorage.setItem("ecommerce.orders", JSON.stringify([makeOrder({ id: "TIR-ABC123", accountKey: "user:7" })]))
    await renderAppAt("/orders")
    expect(await screen.findByRole("heading", { level: 1, name: "Order history" })).toBeInTheDocument()
    expect(screen.getByRole("article", { name: "Order TIR-ABC123" })).toBeInTheDocument()
    await expectTitle("Order History · ThinkInRed")
    expect(metaContent('meta[name="robots"]')).toBe("noindex,nofollow")
  })

  it("serves the wishlist to a signed-in user", async () => {
    signInAsUser()
    await renderAppAt("/wishlist")
    expect(await screen.findByRole("heading", { level: 1, name: "Your wishlist" })).toBeInTheDocument()
    expect(screen.getByText("Your wishlist is empty")).toBeInTheDocument()
    await expectTitle("Your Wishlist · ThinkInRed")
    expect(metaContent('meta[name="robots"]')).toBe("noindex,nofollow")
  })

  it("shows Not Found for unknown paths", async () => {
    await renderAppAt("/nope")
    expect(screen.getByRole("heading", { name: "Page Not Found" })).toBeInTheDocument()
    await expectTitle("Page Not Found · ThinkInRed")
    expect(metaContent('meta[name="robots"]')).toBe("noindex,nofollow")
  })

  it("loads the admin pages on demand: login when signed out…", async () => {
    await renderAppAt("/admin/login")
    expect(await screen.findByRole("button", { name: "Sign In" })).toBeInTheDocument()
    await expectTitle("Admin Sign In · ThinkInRed")
  })

  it("…and the product list when signed in", async () => {
    signInAsAdmin()
    await renderAppAt("/admin")
    expect(await screen.findByRole("heading", { level: 1, name: "Products" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument()
    await expectTitle("Product Admin · ThinkInRed")
  })

  it("restores public metadata after noindex routes", async () => {
    await renderAppAt("/")
    await expectTitle("ThinkInRed — ThinkPad laptops, monitors & gear")
    expect(metaContent('meta[name="robots"]')).toBeNull()
    expect(metaContent('meta[property="og:type"]')).toBe("website")
  })
})
