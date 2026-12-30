import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { StoreLayout } from "@/components/store-layout"
import { makeProduct, renderRoutes } from "@/test/utils"

jest.mock("lenis", () => jest.fn())

// jsdom can't scroll, so capture the header's scroll handler and drive it directly.
let onScrollY: ((y: number) => void) | undefined
let previousY = 0
jest.mock("motion/react", () => {
  const actual = jest.requireActual("motion/react")
  return {
    ...actual,
    useScroll: () => ({ scrollY: { getPrevious: () => previousY } }),
    useMotionValueEvent: (_value: unknown, _event: string, cb: (y: number) => void) => {
      onScrollY = cb
    },
  }
})
jest.mock("lenis/dist/lenis.css", () => ({}), { virtual: true })

function renderStore(path = "/") {
  return renderRoutes(
    [{ element: <StoreLayout />, children: [{ path: "*", element: <p>Page content</p> }] }],
    { initialPath: path },
  )
}

/** Simulates the page scrolling from the last position to `y`. */
function scrollTo(y: number) {
  act(() => onScrollY!(y))
  previousY = y
}

describe("StoreLayout", () => {
  beforeEach(() => {
    previousY = 0
  })

  it("wraps the page with a skip link, header, main area and footer", () => {
    renderStore()
    expect(screen.getByRole("link", { name: "Skip to Content" })).toHaveAttribute("href", "#main")
    expect(screen.getByRole("main")).toHaveTextContent("Page content")
    const footer = screen.getByRole("contentinfo")
    expect(within(footer).getByRole("link", { name: "Sell an Item" })).toHaveAttribute("href", "/sell")
    expect(within(footer).getByRole("link", { name: "Laptops" })).toHaveAttribute("href", "/shop?category=laptops")
  })

  it("marks the current category in the navigation", () => {
    renderStore("/shop?category=monitors")
    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: "Monitors" })).toHaveAttribute("aria-current", "page")
    expect(within(header).getByRole("link", { name: "Laptops" })).not.toHaveAttribute("aria-current")
  })

  it("navigates categories from the desktop header", async () => {
    const user = userEvent.setup()
    const { router } = renderStore()
    await user.click(within(screen.getByRole("banner")).getByRole("link", { name: "Mice" }))
    expect(router.state.location.pathname).toBe("/shop")
    expect(router.state.location.search).toBe("?category=mice")
  })

  it("doesn't mark a category outside the shop", () => {
    renderStore("/products/1?category=monitors")
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Monitors" })).not.toHaveAttribute("aria-current")
  })

  it("opens the mobile menu and closes it after choosing a link", async () => {
    const user = userEvent.setup()
    const { router } = renderStore()
    await user.click(screen.getByRole("button", { name: "Open menu" }))
    const menu = screen.getByRole("dialog")
    await user.click(within(menu).getByRole("link", { name: "Keyboards" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(router.state.location.search).toBe("?category=keyboards")

    await user.click(screen.getByRole("button", { name: "Open menu" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Shop All" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe("/shop")
  })

  it("opens a full-screen editorial menu and closes with its button or Escape", async () => {
    const user = userEvent.setup()
    renderStore()
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveClass("size-11", "sm:size-9", "lg:hidden")
    await user.click(screen.getByRole("button", { name: "Open menu" }))
    const dialog = screen.getByRole("dialog", { name: "Menu" })
    expect(within(dialog).getByRole("button", { name: "Go back" })).toHaveClass("sm:hidden")
    expect(dialog).toHaveAttribute("data-side", "left")
    expect(dialog).toHaveClass(
      "h-dvh",
      "w-full",
      "data-[side=left]:data-open:slide-in-from-left",
      "data-[side=left]:data-closed:slide-out-to-left",
      "motion-reduce:animate-none",
    )
    expect(within(dialog).queryByText("Browse the collection.")).not.toBeInTheDocument()
    const navigation = within(dialog).getByRole("navigation", { name: "Categories" })
    expect(navigation).not.toHaveClass("grid")
    expect(navigation).toHaveClass("min-h-0", "flex-1", "overflow-y-auto")
    expect(within(navigation).getAllByRole("link")).toHaveLength(8)
    expect(within(navigation).queryByText("01")).not.toBeInTheDocument()
    expect(within(navigation).getByRole("link", { name: "Shop All" })).not.toHaveClass("border-b")

    await user.click(within(dialog).getByRole("button", { name: "Close menu" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    await user.click(screen.getByRole("button", { name: "Open menu" }))
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("goes back with the top-left arrow in the mobile menu", async () => {
    const user = userEvent.setup()
    const { router } = renderStore("/shop")
    await act(() => router.navigate("/sell"))

    await user.click(screen.getByRole("button", { name: "Open menu" }))
    const dialog = screen.getByRole("dialog", { name: "Menu" })
    await user.click(within(dialog).getByRole("button", { name: "Go back" }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/shop"))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("marks only the current page in the mobile menu, and closes it when the logo is tapped", async () => {
    const user = userEvent.setup()
    const { router } = renderStore("/shop?category=monitors")
    await user.click(screen.getByRole("button", { name: "Open menu" }))
    const menu = within(screen.getByRole("dialog", { name: "Menu" }))
    const current = menu.getAllByRole("link", { current: "page" })
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveAccessibleName("Monitors")
    await user.click(menu.getByRole("link", { name: "ThinkInRed home" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe("/")
  })

  it("links to the comparison page with the selected count on desktop and mobile", async () => {
    const user = userEvent.setup()
    localStorage.setItem(
      "ecommerce.compare",
      JSON.stringify([makeProduct({ id: 1 }), makeProduct({ id: 2 })]),
    )
    const { router } = renderStore()
    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "Compare products (2 selected)" }),
    ).toHaveAttribute("href", "/compare")

    await user.click(screen.getByRole("button", { name: "Open menu" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Compare (2)" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe("/compare")
  })

  it("gives the header a background once scrolled", () => {
    renderStore()
    const bar = () => screen.getByRole("banner").firstElementChild!
    expect(bar()).toHaveClass("bg-transparent")
    scrollTo(100)
    expect(bar()).toHaveClass("backdrop-blur-xl")
    scrollTo(10)
    expect(bar()).toHaveClass("bg-transparent")
  })

  it("hides the header while scrolling down far, and brings it back on scroll up", async () => {
    renderStore()
    const header = screen.getByRole("banner")
    const isHidden = () => header.style.transform.includes("-140%")
    scrollTo(200)
    scrollTo(400) // down, past 240px
    await waitFor(() => expect(isHidden()).toBe(true))
    scrollTo(350) // up
    await waitFor(() => expect(isHidden()).toBe(false))
  })

  it("keeps the header visible while the mobile menu is open", async () => {
    const user = userEvent.setup()
    renderStore()
    await user.click(screen.getByRole("button", { name: "Open menu" }))
    scrollTo(300)
    scrollTo(600)
    const header = screen.getByRole("banner", { hidden: true })
    await new Promise((r) => setTimeout(r, 50))
    expect(header.style.transform).not.toContain("-140%")
  })

  it("treats the first scroll as coming from the top", async () => {
    renderStore()
    previousY = undefined as unknown as number
    scrollTo(500)
    await waitFor(() => expect(screen.getByRole("banner").style.transform).toContain("-140%"))
  })

  it("shows a back-to-top button once scrolled far, which scrolls up and moves focus to the page", async () => {
    const user = userEvent.setup()
    const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    renderStore()
    expect(screen.queryByRole("button", { name: "Back to top" })).not.toBeInTheDocument()
    scrollTo(700)
    const backToTop = await screen.findByRole("button", { name: "Back to top" })
    expect(backToTop).toHaveClass("bg-primary")
    await user.click(backToTop)
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(screen.getByRole("main")).toHaveFocus()
    scrollTo(0)
    await waitFor(() => expect(screen.queryByRole("button", { name: "Back to top" })).not.toBeInTheDocument())
    scroll.mockRestore()
  })
})
