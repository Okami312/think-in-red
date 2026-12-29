import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SellPage } from "@/pages/sell-page"
import { jsonResponse, makeProduct, mockFetch, renderRoutes, signInAsAdmin, signInAsUser } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

const mine = [
  makeProduct({ id: 40, name: "My T480", seller_id: 7, seller: { id: 7, name: "Bob Seller" } }),
  makeProduct({ id: 41, name: "Spare Dock", category: "other", seller_id: 7, seller: { id: 7, name: "Bob Seller" } }),
]

const renderSell = (path = "/sell") => renderRoutes([{ path: "/sell", element: <SellPage /> }], { initialPath: path })

describe("SellPage", () => {
  it("asks guests to sign in, opening the modal", async () => {
    renderSell()
    expect(await screen.findByRole("dialog", { name: "Sign In" })).toHaveTextContent("Sign in or create a free account to sell your gear.")
    expect(screen.getByRole("heading", { name: "Sell your gear", hidden: true })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe("Sell Your Gear · ThinkInRed"))
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex,nofollow")
  })

  it("points admins to the admin panel", () => {
    signInAsAdmin()
    renderSell()
    expect(screen.getByRole("link", { name: /Open Admin Panel/ })).toHaveAttribute("href", "/admin")
  })

  it("lists the user's own listings", async () => {
    signInAsUser()
    const fetchMock = mockFetch().mockReturnValue(jsonResponse(mine))
    renderSell()
    expect(await screen.findByRole("link", { name: "My T480" })).toHaveAttribute("href", "/products/40")
    expect(screen.getByRole("link", { name: "Spare Dock" })).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://api.test/products/mine")
    expect((init!.headers as Record<string, string>).Authorization).toMatch(/^Bearer /)
  })

  it("has an empty state", async () => {
    signInAsUser()
    mockFetch().mockReturnValue(jsonResponse([]))
    renderSell()
    expect(await screen.findByText("You haven't listed anything yet.")).toBeInTheDocument()
  })

  it("opens the listing form without the admin-only Featured switch", async () => {
    const user = userEvent.setup()
    signInAsUser()
    mockFetch().mockReturnValue(jsonResponse(mine))
    renderSell()
    await user.click(await screen.findByRole("button", { name: "New Listing" }))
    const dialog = screen.getByRole("dialog", { name: "New Listing" })
    expect(within(dialog).getByRole("button", { name: "Publish Listing" })).toBeInTheDocument()
    expect(within(dialog).queryByLabelText("Featured")).not.toBeInTheDocument()
  })

  it("opens the form straight away from ?new=1", async () => {
    signInAsUser()
    mockFetch().mockReturnValue(jsonResponse([]))
    const { router } = renderSell("/sell?new=1")
    expect(await screen.findByRole("dialog", { name: "New Listing" })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.search).toBe(""))
  })

  it("asks before deleting a listing", async () => {
    const user = userEvent.setup()
    signInAsUser()
    mockFetch().mockReturnValue(jsonResponse(mine))
    renderSell()
    await user.click(await screen.findByRole("button", { name: "Delete Spare Dock" }))
    expect(screen.getByRole("alertdialog", { name: "Delete Spare Dock?" })).toBeInTheDocument()
  })
})
