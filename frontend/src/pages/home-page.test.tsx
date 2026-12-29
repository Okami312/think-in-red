import { fireEvent, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useReducedMotion } from "motion/react"
import { HomePage } from "@/pages/home-page"
import type { Product } from "@/lib/types"
import { jsonResponse, makeProduct, mockFetch, mockMatchMedia, renderWithProviders, signInAsUser } from "@/test/utils"

// Each test chooses whether the visitor prefers reduced motion.
jest.mock("motion/react", () => ({ ...jest.requireActual("motion/react"), useReducedMotion: jest.fn(() => false) }))
const reduceMotion = (on: boolean) => (useReducedMotion as jest.Mock).mockReturnValue(on)

const released = (year: string) => [{ label: "Released", value: year }]
const catalog: Product[] = [
  makeProduct({ id: 1, name: "ThinkPad X1 Carbon Gen 8", featured: true, specs: released("2020"), image_url: "/products/x1-carbon-gen-8.webp" }),
  makeProduct({ id: 2, name: "ThinkPad 25", featured: true, specs: released("2017"), image_url: "/products/tp25.webp" }),
  makeProduct({ id: 3, name: "ThinkPad X220", featured: true, specs: released("2011") }),
  makeProduct({ id: 4, name: "ThinkPad T470", specs: released("2017") }),
  makeProduct({ id: 5, name: "ThinkCentre M920q", category: "desktops", featured: true, specs: released("2018") }),
  makeProduct({ id: 6, name: "TrackPoint Keyboard II", category: "keyboards", specs: [] }),
]

function renderHome(products: Product[] | (() => Promise<Response>) = catalog) {
  mockFetch().mockImplementation(typeof products === "function" ? products : () => jsonResponse(products))
  return renderWithProviders(<HomePage />)
}

describe("HomePage", () => {
  let mm: ReturnType<typeof mockMatchMedia>
  beforeEach(() => {
    reduceMotion(false)
    mm = mockMatchMedia({ "(min-width: 768px)": true })
  })
  afterEach(() => mm.restore())

  it("introduces the store with stats from the catalog", async () => {
    renderHome()
    expect(screen.getByRole("heading", { level: 1, name: "Every machine has a past. Give it a future." })).toBeInTheDocument()
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!
    expect(within(hero).getByRole("link", { name: /Shop Laptops/ })).toHaveAttribute("href", "/shop?category=laptops")
    // The hero's visual is a full-bleed dark product shot with the copy overlaid.
    expect(within(hero).getByRole("img", { name: "ThinkPad X1 Carbon Gen 8" })).toBeInTheDocument()
    expect(await screen.findByLabelText("4")).toBeInTheDocument() // laptops counted up
  })

  it("lists laptop and desktop model names in the marquee", async () => {
    renderHome()
    const marquee = await screen.findByRole("region", { name: "Models in the catalog" })
    // Shortened names; the duplicate row for the loop is hidden from screen readers.
    expect(within(marquee).getAllByText("X220")).toHaveLength(2)
    expect(within(marquee).getAllByText("M920q")).toHaveLength(2)
    expect(within(marquee).queryByText(/Keyboard/)).not.toBeInTheDocument()
  })

  it("shows every category with its product count", async () => {
    renderHome()
    const laptops = (await screen.findByRole("heading", { level: 3, name: "Laptops" })).closest("a")!
    expect(laptops).toHaveAttribute("href", "/shop?category=laptops")
    expect(await within(laptops).findByText(/4 products/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "View All" })).toHaveAttribute("href", "/shop")
  })

  it("spotlights the first featured laptop", async () => {
    renderHome()
    const details = await screen.findByRole("link", { name: /View Details/ })
    expect(details).toHaveAttribute("href", "/products/1")
  })

  it("builds the decade timeline from release years", async () => {
    renderHome()
    const years = await screen.findAllByRole("heading", { level: 3, name: /^20\d\d$/ })
    expect(years.map((h) => h.textContent)).toEqual(["2011", "2017", "2018", "2020"])
  })

  it("features other featured products (not the spotlight one)", async () => {
    renderHome()
    const section = (await screen.findByText(/04 — Featured/)).closest("section")!
    await within(section).findByText("ThinkPad 25")
    expect(within(section).queryByText("ThinkPad X1 Carbon Gen 8")).not.toBeInTheDocument()
    expect(within(section).getByText("ThinkCentre M920q")).toBeInTheDocument()
  })

  it("shows more than four featured cards when the catalog has them", async () => {
    const extras = Array.from({ length: 3 }, (_, index) =>
      makeProduct({ id: 100 + index, name: `Extra Featured ${index + 1}`, featured: true, specs: [] }),
    )
    renderHome([...catalog, ...extras])
    const track = await screen.findByRole("region", { name: "Featured products carousel" })
    expect(await within(track).findByText("Extra Featured 3")).toBeInTheDocument()
    expect(within(track).getAllByRole("heading", { level: 3 })).toHaveLength(6)
    expect(within(track).queryByText("ThinkPad X1 Carbon Gen 8")).not.toBeInTheDocument()
  })

  it("scrolls featured products manually with accessible controls and edge states", async () => {
    const user = userEvent.setup()
    renderHome()
    const track = await screen.findByRole("region", { name: "Featured products carousel" })
    expect(track).toHaveAttribute("tabindex", "0")
    expect(track).not.toHaveAttribute("aria-describedby")
    expect(screen.queryByText("Scroll sideways or use the arrows to browse.")).not.toBeInTheDocument()
    expect(within(track).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "ThinkPad 25",
      "ThinkPad X220",
      "ThinkCentre M920q",
    ])

    Object.defineProperty(track, "clientWidth", { configurable: true, value: 256 })
    Object.defineProperty(track, "scrollWidth", { configurable: true, value: 768 })
    Object.defineProperty(track, "scrollTo", { configurable: true, value: undefined })
    fireEvent.scroll(track)
    const next = screen.getByRole("button", { name: "Next featured products" })
    const previous = screen.getByRole("button", { name: "Previous featured products" })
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

  it("explains how to feature products when none are", async () => {
    renderHome(catalog.map((p) => ({ ...p, featured: false })))
    expect(await screen.findByText(/Nothing featured yet/)).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /View Details/ })).not.toBeInTheDocument()
  })

  it("leaves out the marquee and timeline when nothing qualifies", async () => {
    renderHome([makeProduct({ id: 9, name: "Bag", category: "bags", specs: [] })])
    await screen.findByText(/Nothing featured yet/)
    expect(screen.queryByRole("region", { name: "Models in the catalog" })).not.toBeInTheDocument()
    expect(screen.queryByText(/03 — The decade/)).not.toBeInTheDocument()
  })

  it("shows an error with a retry when products can't load", async () => {
    const user = userEvent.setup()
    let fail = true
    renderHome(() => (fail ? jsonResponse({ message: "Server down" }, 500) : jsonResponse(catalog)))
    expect(await screen.findByText("Server down")).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(await screen.findByRole("link", { name: /View Details/ })).toBeInTheDocument()
  })

  it("asks guests to sign in before the hero links take them to the shop", async () => {
    const user = userEvent.setup()
    const { router } = renderHome()
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!
    await user.click(within(hero).getByRole("link", { name: /Shop Laptops/ }))
    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("Sign in or create a free account to browse the catalog.")
    expect(router.state.location.pathname).toBe("/")
  })

  it("lets signed-in visitors follow the hero links straight away", async () => {
    signInAsUser()
    const user = userEvent.setup()
    const { router } = renderHome()
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!
    await user.click(within(hero).getByRole("link", { name: "Browse Everything" }))
    expect(router.state.location.pathname).toBe("/shop")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("does not render a separate outro after the featured section", () => {
    renderHome()
    expect(screen.queryByRole("heading", { name: "THINK IN RED" })).not.toBeInTheDocument()
    expect(screen.queryByText(/Every machine is tested and cleaned/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Browse the Catalog" })).not.toBeInTheDocument()
  })

  it("shows recently viewed products from this browser", async () => {
    localStorage.setItem(
      "ecommerce.recentlyViewed",
      JSON.stringify([makeProduct({ id: 8, name: "ThinkPad T480" })]),
    )
    renderHome()
    const carousel = await screen.findByRole("region", { name: "Recently viewed", exact: true })
    expect(within(carousel).getByRole("heading", { level: 3, name: "ThinkPad T480" })).toBeInTheDocument()
  })

  describe("category rail layout", () => {
    it("uses the default 3D layout and controls independently of featured products", async () => {
      const user = userEvent.setup()
      const { container } = renderHome()
      await screen.findByRole("link", { name: /View Details/ })
      const carousel = screen.getByRole("region", { name: "Categories carousel" })
      const section = carousel.closest("section")!
      expect(container.querySelector(".sticky.h-screen")).toBeNull()
      expect(section.style.height).toBe("")
      expect(carousel).toHaveAttribute("aria-roledescription", "carousel")
      expect(carousel).toHaveClass("h-[540px]", "md:h-[620px]")
      expect(carousel.querySelector(".snap-x")).toBeNull()
      expect(carousel).toHaveAttribute("tabindex", "0")
      expect(within(carousel).getByRole("button", { name: "Start autoplay" })).toBeInTheDocument()
      expect(within(carousel).getByRole("button", { name: "Go to slide 1: Laptops" })).toBeInTheDocument()
      expect(within(carousel).getByText("01")).toBeInTheDocument()
      expect(within(carousel).getByText(/Ultralights to mobile workstations · 4 products/)).toBeInTheDocument()
      expect(screen.getByText("Slide 1 of 7: Laptops")).toBeInTheDocument()

      await user.click(within(carousel).getByRole("button", { name: "Next slide" }))
      expect(screen.getByText("Slide 2 of 7: Monitors")).toBeInTheDocument()
      expect(screen.getByRole("link", { name: "View Monitors" })).toHaveAttribute("href", "/shop?category=monitors")

      await user.click(within(carousel).getByRole("button", { name: "Go to slide 7: Other" }))
      expect(screen.getByText("Slide 7 of 7: Other")).toBeInTheDocument()
      fireEvent.keyDown(carousel, { key: "ArrowRight" })
      expect(screen.getByText("Slide 1 of 7: Laptops")).toBeInTheDocument()
      expect(section.style.height).toBe("")
    })

    it("uses the same draggable 3D deck on mobile", async () => {
      mm.set("(min-width: 768px)", false)
      mm.set("(max-width: 639px)", true)
      const { container } = renderHome()
      await screen.findByRole("link", { name: /View Details/ })
      const carousel = screen.getByRole("region", { name: "Categories carousel" })
      expect(carousel).toHaveAttribute("aria-roledescription", "carousel")
      expect(within(carousel).getByRole("button", { name: "Next slide" })).toBeInTheDocument()
      expect(screen.getByRole("link", { name: "View Laptops" })).toHaveAttribute("draggable", "false")
      expect(container.querySelector(".sticky.h-screen")).toBeNull()
      expect(carousel.querySelector(".snap-x")).toBeNull()
    })

    it("keeps reduced-motion navigation manual and shows category counts", async () => {
      reduceMotion(true)
      mm.set("(prefers-reduced-motion: reduce)", true)
      renderHome()
      await screen.findByRole("link", { name: /View Details/ })
      const carousel = screen.getByRole("region", { name: "Categories carousel" })
      expect(carousel).toHaveAttribute("aria-roledescription", "carousel")
      expect(within(carousel).queryByRole("button", { name: "Start autoplay" })).not.toBeInTheDocument()
      expect(carousel.querySelector(".snap-x")).toBeNull()
      const laptops = screen.getByRole("link", { name: "View Laptops" })
      expect(await within(laptops).findByText(/4 products/)).toHaveTextContent("4 products")
      expect(screen.getByText("Slide 1 of 7: Laptops")).toBeInTheDocument()
    })
  })

  it("animates the hero when the motion preference is unknown", async () => {
    ;(useReducedMotion as jest.Mock).mockReturnValue(null)
    renderHome()
    expect(await screen.findByRole("link", { name: /View Details/ })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument()
  })
})
