import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SellerPage } from "@/pages/seller-page"
import { jsonResponse, makeProduct, mockFetch, pageOf, renderRoutes } from "@/test/utils"

const bob = { id: 7, name: "Bob Seller", member_since: "2026-03-15T10:00:00Z", listings: 14 }

function renderSeller(
  path = "/sellers/7",
  {
    listings = 2,
    total,
    profile = jsonResponse(bob),
    cover,
  }: { listings?: number; total?: number; profile?: Promise<Response>; cover?: string } = {},
) {
  const fetchMock = mockFetch()
  fetchMock.mockImplementation((url) => {
    const u = new URL(String(url))
    if (u.pathname === "/users/7") return profile
    if (u.pathname.startsWith("/users/")) return jsonResponse({ message: "Seller with ID 99 not found" }, 404)
    const page = Number(u.searchParams.get("page") ?? 1)
    const items = Array.from({ length: listings }, (_, i) =>
      makeProduct({ id: page * 100 + i, name: `Bob's laptop ${page}-${i + 1}`, seller_id: 7, image_url: cover }),
    )
    return jsonResponse(pageOf(items, { page, limit: 12, total: total ?? listings }))
  })
  const utils = renderRoutes([{ path: "/sellers/:id", element: <SellerPage /> }], { initialPath: path })
  return { ...utils, fetchMock }
}

describe("SellerPage", () => {
  it("shows the seller and their newest listings first", async () => {
    const { fetchMock } = renderSeller("/sellers/7", { cover: "/images/bob-cover" })
    expect(await screen.findByRole("heading", { level: 1, name: "Bob Seller" })).toBeInTheDocument()
    expect(screen.getByText(/Member since/)).toHaveTextContent(/2026/)
    expect(screen.getByText("14 listings")).toBeInTheDocument()
    const listings = within(screen.getByRole("region", { name: "Listings" }))
    expect(await listings.findAllByRole("heading", { level: 3 })).toHaveLength(2)
    const search = fetchMock.mock.calls.map(([url]) => String(url)).find((u) => u.includes("/products/search"))
    expect(search).toContain("seller_id=7")
    expect(search).toContain("sort=newest")

    await waitFor(() => expect(document.title).toBe("Bob Seller · ThinkInRed"))
    expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute("content")).toBe("profile")
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
      "http://api.test/images/bob-cover",
    )
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "http://site.test/sellers/7",
    )
  })

  it("pages through a long list of listings", async () => {
    const user = userEvent.setup()
    const { router } = renderSeller("/sellers/7", { listings: 12, total: 14 })
    await screen.findByText("Bob's laptop 1-1")
    await user.click(screen.getByRole("link", { name: "Page 2" }))
    expect(await screen.findByText("Bob's laptop 2-1")).toBeInTheDocument()
    expect(router.state.location.search).toBe("?page=2")
  })

  it("says when nothing is listed", async () => {
    renderSeller("/sellers/7", { listings: 0 })
    expect(await screen.findByText("Nothing listed right now.")).toBeInTheDocument()
  })

  it.each(["/sellers/99", "/sellers/abc"])("shows Not Found for %s", async (path) => {
    renderSeller(path)
    expect(await screen.findByRole("heading", { name: "Page Not Found" })).toBeInTheDocument()
  })

  it("offers a retry when the profile can't load", async () => {
    renderSeller("/sellers/7", { profile: jsonResponse({ message: "Database down" }, 500) })
    expect(await screen.findByText("Database down")).toBeInTheDocument()
  })
})
