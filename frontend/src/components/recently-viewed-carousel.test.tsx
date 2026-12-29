import { fireEvent, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RecentlyViewedCarousel } from "@/components/recently-viewed-carousel"
import { makeProduct, renderWithProviders } from "@/test/utils"

const products = [
  makeProduct({ id: 1, name: "ThinkPad T470" }),
  makeProduct({ id: 2, name: "ThinkPad X220" }),
  makeProduct({ id: 3, name: "ThinkPad W530" }),
]

function seed() {
  localStorage.setItem("ecommerce.recentlyViewed", JSON.stringify(products))
}

describe("RecentlyViewedCarousel", () => {
  it("renders stored products in order and can exclude the current product", () => {
    seed()
    const first = renderWithProviders(<RecentlyViewedCarousel />)
    const section = screen.getByRole("region", { name: "Recently viewed", exact: true })
    expect(within(section).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "ThinkPad T470",
      "ThinkPad X220",
      "ThinkPad W530",
    ])
    first.unmount()

    renderWithProviders(<RecentlyViewedCarousel excludeId={1} />)
    expect(screen.queryByRole("heading", { name: "ThinkPad T470" })).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "ThinkPad X220" })).toBeInTheDocument()
  })

  it("renders nothing when there is no history", () => {
    renderWithProviders(<RecentlyViewedCarousel />)
    expect(screen.queryByRole("region", { name: "Recently viewed", exact: true })).not.toBeInTheDocument()
  })

  it("scrolls with next/previous buttons and updates their disabled states", async () => {
    const user = userEvent.setup()
    seed()
    renderWithProviders(<RecentlyViewedCarousel />)
    const track = screen.getByRole("region", { name: "Recently viewed products" })
    Object.defineProperty(track, "clientWidth", { configurable: true, value: 256 })
    Object.defineProperty(track, "scrollWidth", { configurable: true, value: 768 })
    Object.defineProperty(track, "scrollTo", { configurable: true, value: undefined })
    fireEvent.scroll(track)

    const next = screen.getByRole("button", { name: "Next recently viewed" })
    const previous = screen.getByRole("button", { name: "Previous recently viewed" })
    expect(next).toBeEnabled()
    expect(previous).toBeDisabled()

    await user.click(next)
    await user.click(next)
    expect(track.scrollLeft).toBe(512)
    expect(next).toBeDisabled()
    expect(previous).toBeEnabled()

    await user.click(previous)
    expect(track.scrollLeft).toBe(256)
    expect(next).toBeEnabled()
  })
})
