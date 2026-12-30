import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Product } from "@/lib/types"
import { ShopPage } from "@/pages/shop-page"
import { jsonResponse, makeProduct, mockFetch, pageOf, renderRoutes } from "@/test/utils"

const catalog = [
  makeProduct({ id: 1, name: "ThinkPad T470", category: "laptops", price: 199 }),
  makeProduct({
    id: 2,
    name: "ThinkPad W530",
    category: "laptops",
    price: 219,
    specs: [{ label: "Graphics", value: "NVIDIA Quadro K1000M" }],
  }),
  makeProduct({ id: 3, name: "ThinkPad Bluetooth Silent Mouse", category: "mice", price: 22 }),
]

/**
 * A stand-in for the API: enough filtering, sorting and paging for the page to
 * behave. What the page asks for is checked through lastSearch().
 */
function fakeApi(products: Product[] = catalog) {
  const fetchMock = mockFetch()
  fetchMock.mockImplementation((url) => {
    const u = new URL(String(url))
    if (u.pathname === "/products/facets") return jsonResponse({ models: ["T470", "W530"] })
    const q = u.searchParams
    const text = q.get("q")?.toLowerCase()
    let items = products
      .filter((p) => !q.get("category") || p.category === q.get("category"))
      .filter((p) => !text || JSON.stringify([p.name, p.specs]).toLowerCase().includes(text))
    if (q.get("sort") === "price_asc") items = [...items].sort((a, b) => a.price - b.price)
    const limit = Number(q.get("limit") ?? 24)
    const page = Number(q.get("page") ?? 1)
    return jsonResponse(pageOf(items.slice((page - 1) * limit, page * limit), { page, limit, total: items.length }))
  })
  return fetchMock
}

/** Query parameters of the latest full catalog request, excluding the 6-item autocomplete query. */
function lastSearch(fetchMock: ReturnType<typeof mockFetch>) {
  const urls = fetchMock.mock.calls
    .map(([url]) => new URL(String(url)))
    .filter((u) => u.pathname === "/products/search" && u.searchParams.get("limit") === "24")
  return Object.fromEntries(urls.at(-1)!.searchParams)
}

const productNames = () =>
  within(screen.getByRole("main")).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)

function renderShop(path = "/shop", products?: Product[]) {
  const fetchMock = fakeApi(products)
  const utils = renderRoutes([{ path: "/shop", element: <main><ShopPage /></main> }], { initialPath: path })
  return { ...utils, fetchMock }
}

describe("ShopPage", () => {
  it("lists the first page of products", async () => {
    const { fetchMock } = renderShop()
    expect(await screen.findByText("ThinkPad Bluetooth Silent Mouse")).toBeInTheDocument()
    expect(productNames()).toHaveLength(3)
    expect(screen.getByText("3 products")).toBeInTheDocument()
    expect(lastSearch(fetchMock)).toEqual({ limit: "24" })
  })

  it("uses a large Shop All header with the result count beside the title", async () => {
    renderShop()
    const heading = await screen.findByRole("heading", { level: 1, name: "Shop All" })
    const header = heading.closest("header")!
    expect(heading).toHaveClass("text-4xl", "sm:text-5xl", "lg:text-6xl", "text-white")
    expect(within(header).queryByText("Shop")).not.toBeInTheDocument()
    expect(within(header).queryByText(/Every ThinkPad listing/)).not.toBeInTheDocument()
    expect(await within(header).findByText("3 products")).toBeInTheDocument()
  })

  it("asks for the category in the URL", async () => {
    const { fetchMock } = renderShop("/shop?category=mice")
    expect(await screen.findByRole("heading", { level: 1, name: "Mice" })).toBeInTheDocument()
    await waitFor(() => expect(productNames()).toEqual(["ThinkPad Bluetooth Silent Mouse"]))
    expect(lastSearch(fetchMock)).toMatchObject({ category: "mice" })
    await waitFor(() => expect(document.title).toBe("Mice · ThinkInRed"))
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "http://site.test/shop?category=mice",
    )
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
      "http://site.test/shop?category=mice",
    )
  })

  it("leaves category navigation to the header instead of duplicate tabs", async () => {
    renderShop("/shop?category=laptops")
    expect(await screen.findByRole("heading", { level: 1, name: "Laptops" })).toBeInTheDocument()
    expect(screen.queryByRole("tablist", { name: "Categories" })).not.toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "Mice" })).not.toBeInTheDocument()
  })

  it("searches through the API once typing pauses", async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderShop()
    await screen.findByText("ThinkPad T470")
    await user.type(screen.getByLabelText("Search products"), "quadro")
    await waitFor(() => expect(productNames()).toEqual(["ThinkPad W530"]))
    expect(lastSearch(fetchMock)).toMatchObject({ q: "quadro" })
  })

  it("commits an autocomplete suggestion to the URL catalog search", async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderShop()
    await screen.findByText("ThinkPad T470")
    const input = screen.getByRole("combobox", { name: "Search products" })

    await user.type(input, "w530")
    const option = await screen.findByRole("option", { name: /ThinkPad W530/ }, { timeout: 3000 })
    await user.click(option)

    expect(input).toHaveValue("ThinkPad W530")
    expect(new URLSearchParams(router.state.location.search).get("q")).toBe("ThinkPad W530")
    await waitFor(() => expect(productNames()).toEqual(["ThinkPad W530"]))
    expect(lastSearch(fetchMock)).toMatchObject({ q: "ThinkPad W530", limit: "24" })
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })

  it("shows an empty state with a way back", async () => {
    const user = userEvent.setup()
    renderShop()
    await screen.findByText("ThinkPad T470")
    await user.type(screen.getByLabelText("Search products"), "no such thing")
    expect(await screen.findByText("No matches")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Clear Filters" })).toHaveAttribute("href", "/shop")
  })

  it("shows an error with a retry when the API is down, and recovers", async () => {
    const user = userEvent.setup()
    const fetchMock = fakeApi()
    const working = fetchMock.getMockImplementation()!
    let down = true
    fetchMock.mockImplementation((url, init) => {
      if (down && String(url).includes("/products/search")) {
        down = false
        return Promise.reject(new TypeError("Failed to fetch"))
      }
      return working(url, init)
    })
    renderRoutes([{ path: "/shop", element: <main><ShopPage /></main> }], { initialPath: "/shop" })
    expect(await screen.findByText("Something Went Wrong")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(await screen.findByText("ThinkPad T470")).toBeInTheDocument()
  })

  it("sorts through the API and keeps the default out of the URL", async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderShop()
    await screen.findByText("ThinkPad T470")
    const sortBy = async (label: string) => {
      await user.click(screen.getByRole("combobox", { name: "Sort by" }))
      await user.click(screen.getByRole("option", { name: label }))
    }
    await sortBy("Price: low to high")
    await waitFor(() =>
      expect(productNames()).toEqual(["ThinkPad Bluetooth Silent Mouse", "ThinkPad T470", "ThinkPad W530"]),
    )
    expect(router.state.location.search).toBe("?sort=price_asc")
    expect(lastSearch(fetchMock)).toMatchObject({ sort: "price_asc" })
    await sortBy("Newest listings")
    expect(router.state.location.search).toBe("?sort=newest")
    await sortBy("Featured")
    expect(router.state.location.search).toBe("")
  })

  it("ignores unknown values in the URL", async () => {
    const { fetchMock } = renderShop("/shop?sort=cheapest&category=phones&condition=mint&min_ram=lots")
    await screen.findByText("ThinkPad T470")
    expect(screen.getByRole("heading", { level: 1, name: "Shop All" })).toBeInTheDocument()
    expect(lastSearch(fetchMock)).toEqual({ limit: "24" })
  })

  it("filters by condition, shown as a removable chip", async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderShop()
    await screen.findByText("ThinkPad T470")
    await user.click(screen.getByRole("button", { name: "Refurbished" }))
    await user.click(screen.getByRole("button", { name: "Used" }))
    expect(router.state.location.search).toBe("?condition=refurbished%2Cused")
    expect(screen.getByRole("button", { name: "Refurbished" })).toHaveAttribute("aria-pressed", "true")
    await waitFor(() => expect(lastSearch(fetchMock)).toMatchObject({ condition: "refurbished,used" }))

    await user.click(screen.getByRole("button", { name: "Remove filter: Refurbished" }))
    expect(router.state.location.search).toBe("?condition=used")
    await user.click(screen.getByRole("button", { name: "Clear all" }))
    expect(router.state.location.search).toBe("")
  })

  it("applies a price range on Enter, ignoring what isn't a price", async () => {
    const user = userEvent.setup()
    const { router } = renderShop()
    await screen.findByText("ThinkPad T470")
    await user.type(screen.getByLabelText("Minimum price"), "100")
    await user.type(screen.getByLabelText("Maximum price"), "abc{Enter}")
    expect(router.state.location.search).toBe("?min_price=100")
    expect(screen.getByLabelText("Maximum price")).toHaveValue("")
    expect(screen.getByRole("button", { name: "Remove filter: Price from 100" })).toBeInTheDocument()
  })

  it("filters by computer specs, which only show for computers", async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderShop("/shop?category=laptops")
    await screen.findByText("ThinkPad T470")
    await user.click(screen.getByRole("combobox", { name: "Memory" }))
    await user.click(screen.getByRole("option", { name: "16 GB or more" }))
    await user.click(screen.getByRole("combobox", { name: "Model" }))
    const modelMenu = await screen.findByRole("listbox")
    expect(modelMenu).toHaveClass("w-(--radix-select-trigger-width)")
    expect(modelMenu.querySelector('[data-position="popper"]')).not.toBeNull()
    await user.click(await screen.findByRole("option", { name: "W530" }))
    expect(router.state.location.search).toBe("?category=laptops&min_ram=16&model=W530")
    await waitFor(() => expect(lastSearch(fetchMock)).toMatchObject({ min_ram: "16", model: "W530" }))

    await act(() => router.navigate("/shop?category=mice"))
    expect(screen.queryByRole("combobox", { name: "Memory" })).not.toBeInTheDocument()
  })

  it("pages through results, and goes back to page 1 when a filter changes", async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 30 }, (_, i) => makeProduct({ id: i + 1, name: `Laptop ${i + 1}` }))
    const { router, fetchMock } = renderShop("/shop", many)
    await screen.findByText("Laptop 1")
    expect(screen.getByText("30 products · page 1 of 2")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Page 1" })).toHaveAttribute("aria-current", "page")

    await user.click(screen.getByRole("link", { name: "Next page" }))
    expect(await screen.findByText("Laptop 25")).toBeInTheDocument()
    expect(router.state.location.search).toBe("?page=2")
    expect(lastSearch(fetchMock)).toMatchObject({ page: "2" })
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "New" }))
    expect(router.state.location.search).toBe("?condition=new")
  })

  it("writes the search to the URL after typing pauses, and removes it when cleared", async () => {
    const user = userEvent.setup()
    const { router } = renderShop()
    await screen.findByText("ThinkPad T470")
    await user.type(screen.getByLabelText("Search products"), "mouse")
    await waitFor(() => expect(router.state.location.search).toBe("?q=mouse"))
    await user.clear(screen.getByLabelText("Search products"))
    await waitFor(() => expect(router.state.location.search).toBe(""))
  })

  it("follows search changes from links and the back button", async () => {
    const { router } = renderShop("/shop?q=quadro")
    await waitFor(() => expect(productNames()).toEqual(["ThinkPad W530"]))
    expect(screen.getByLabelText("Search products")).toHaveValue("quadro")
    await act(() => router.navigate("/shop?q=mouse"))
    expect(screen.getByLabelText("Search products")).toHaveValue("mouse")
    await waitFor(() => expect(productNames()).toEqual(["ThinkPad Bluetooth Silent Mouse"]))
  })
})
