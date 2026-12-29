import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ComparePage } from "@/pages/compare-page"
import type { Product } from "@/lib/types"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders } from "@/test/utils"

function specRow(table: HTMLElement, label: string) {
  return within(table).getByRole("rowheader", { name: label }).closest("tr")!
}

function cellValues(table: HTMLElement, label: string) {
  return within(specRow(table, label)).getAllByRole("cell").map((cell) => cell.textContent)
}

function seedComparison(products: Product[]) {
  localStorage.setItem("ecommerce.compare", JSON.stringify(products))
}

function mockProducts(products: Product[]) {
  return mockFetch().mockImplementation((url) => {
    const match = /\/products\/(\d+)$/.exec(String(url))
    const product = products.find((item) => item.id === Number(match?.[1]))
    return product ? jsonResponse(product) : jsonResponse({ message: "Not found" }, 404)
  })
}

async function flushQueries() {
  await act(async () => {})
}

describe("ComparePage", () => {
  it("shows an empty state with a way back to the shop", async () => {
    renderWithProviders(<ComparePage />, "/compare")
    expect(screen.getByRole("heading", { level: 1, name: "Compare products" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Nothing to compare yet" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop")
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe("Compare Products · ThinkInRed"))
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow")
  })

  it("compares aligned specs with accessible scrolling and safe long-value wrapping", async () => {
    const longValue = "X".repeat(200)
    const first = makeProduct({
      id: 1,
      name: "ThinkPad T470",
      cpu: "Intel Core i5-7300U",
      ram_gb: 8,
      storage_gb: 256,
      screen_inches: 14,
      specs: [{ label: "Released", value: "2017" }],
    })
    const second = makeProduct({
      id: 2,
      name: "ThinkPad X220",
      price: 149,
      condition: "refurbished",
      available_quantity: 1,
      seller: { id: 7, name: "Bob Seller" },
      specs: [
        { label: "CPU", value: "Intel Core i7-7600U" },
        { label: "RAM", value: "16 GB" },
        { label: "Display", value: "12.5″" },
        { label: "Long", value: longValue },
      ],
    })
    seedComparison([first, second])
    const fetchMock = mockProducts([first, second])
    renderWithProviders(<ComparePage />, "/compare")

    const table = await screen.findByRole("table", { name: "Product comparison" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await flushQueries()
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3)
    expect(within(table).getByRole("link", { name: "ThinkPad T470" })).toHaveAttribute("href", "/products/1")
    expect(within(table).getByRole("link", { name: "ThinkPad X220" })).toHaveAttribute("href", "/products/2")
    expect(cellValues(table, "Price")).toEqual(["€199.00", "€149.00"])
    expect(cellValues(table, "Condition")).toEqual(["Used", "Refurbished"])
    expect(cellValues(table, "Processor")).toEqual(["Intel Core i5-7300U", "Intel Core i7-7600U"])
    expect(cellValues(table, "Memory")).toEqual(["8 GB", "16 GB"])
    expect(cellValues(table, "Screen")).toEqual(["14″", "12.5″"])
    expect(cellValues(table, "Released")).toEqual(["2017", "—"])
    expect(cellValues(table, "Long")).toEqual(["—", longValue])
    expect(cellValues(table, "Stock quantity")).toEqual(["5", "1"])
    expect(within(specRow(table, "Seller")).getByRole("link", { name: "Bob Seller" })).toHaveAttribute(
      "href",
      "/sellers/7",
    )
    expect(within(specRow(table, "Availability")).getByText("Last One")).toBeInTheDocument()
    expect(within(specRow(table, "Long")).getByRole("rowheader")).toHaveClass("[overflow-wrap:anywhere]")
    expect(within(specRow(table, "Long")).getAllByRole("cell")[1].firstElementChild).toHaveClass(
      "[overflow-wrap:anywhere]",
    )

    const scrollRegion = screen.getByRole("region", { name: "Product comparison scroll area" })
    expect(scrollRegion).toHaveAttribute("tabindex", "0")
    expect(scrollRegion).toHaveAttribute("aria-describedby", "comparison-scroll-hint")
    expect(screen.getByText("Scroll sideways to see every product.")).toHaveClass("min-[704px]:hidden")
  })

  it("shows guidance after a removal and clears the whole selection", async () => {
    const user = userEvent.setup()
    const first = makeProduct({ id: 1, name: "ThinkPad T470" })
    const second = makeProduct({ id: 2, name: "ThinkPad X220" })
    seedComparison([first, second])
    const fetchMock = mockProducts([first, second])
    renderWithProviders(<ComparePage />, "/compare")
    await screen.findByRole("table", { name: "Product comparison" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await flushQueries()

    await user.click(screen.getByRole("button", { name: "Remove ThinkPad T470 from comparison" }))
    expect(screen.getByRole("status")).toHaveTextContent("Select at least one more product")
    expect(screen.queryByRole("link", { name: "ThinkPad T470" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "ThinkPad X220" })).toBeInTheDocument()
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("ecommerce.compare")!)).toEqual([expect.objectContaining({ id: 2 })])
    })

    await user.click(screen.getByRole("button", { name: "Clear all" }))
    expect(screen.getByRole("heading", { name: "Nothing to compare yet" })).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    await waitFor(() => expect(JSON.parse(localStorage.getItem("ecommerce.compare")!)).toEqual([]))
  })

  it("refreshes saved snapshots and removes deleted products", async () => {
    const savedFirst = makeProduct({ id: 1, name: "Saved T470", price: 100 })
    const savedSecond = makeProduct({ id: 2, name: "Old X220", price: 149 })
    const currentSecond = makeProduct({ id: 2, name: "Fresh X220", price: 222 })
    seedComparison([savedFirst, savedSecond])
    mockFetch().mockImplementation((url) => {
      if (/\/products\/1$/.test(String(url))) return jsonResponse({ message: "Gone" }, 404)
      if (/\/products\/2$/.test(String(url))) return jsonResponse(currentSecond)
      return jsonResponse({ message: "Unexpected request" }, 500)
    })
    renderWithProviders(<ComparePage />, "/compare")

    expect(await screen.findByRole("link", { name: "Fresh X220" })).toHaveAttribute("href", "/products/2")
    await waitFor(() => expect(screen.queryByRole("link", { name: "Saved T470" })).not.toBeInTheDocument())
    expect(screen.queryByRole("link", { name: "Old X220" })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("ecommerce.compare")!).map((item: { id: number }) => item.id)).toEqual([2])
    })
    expect(cellValues(screen.getByRole("table", { name: "Product comparison" }), "Price")).toEqual(["€222.00"])
  })

  it("discloses when network failures leave saved copies on screen", async () => {
    const saved = makeProduct({ id: 1, name: "Saved T470" })
    seedComparison([saved])
    mockFetch().mockReturnValue(jsonResponse({ message: "Offline" }, 500))
    renderWithProviders(<ComparePage />, "/compare")

    expect(await screen.findByRole("alert")).toHaveTextContent("Showing the saved copies")
    expect(screen.getByRole("link", { name: "Saved T470" })).toBeInTheDocument()
  })
})
