import { act, fireEvent, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThreeDCarousel, type CarouselItem, type ThreeDCarouselProps } from "@/components/ui/avara-carousel-3d"
import { mockMatchMedia, renderWithProviders } from "@/test/utils"

const items: CarouselItem[] = [
  { id: "1", title: "Alpha", category: "Laptops", categorySlug: "laptops", image: null, href: "/products/1" },
  { id: "2", title: "Beta", category: "Desktops", categorySlug: "desktops", image: null, href: "/products/2" },
  { id: "3", title: "Gamma", category: "Monitors", categorySlug: "monitors", image: null, href: "/products/3" },
]

function renderCarousel(props: Partial<ThreeDCarouselProps> = {}) {
  return renderWithProviders(<ThreeDCarousel items={items} aria-label="Test carousel" {...props} />)
}

function expectSlide(text: string) {
  expect(screen.getByText(text)).toBeInTheDocument()
}

function pointer(target: Element, type: string, pointerId: number, clientX: number, clientY = 100) {
  const event = new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY })
  Object.assign(event, { pointerId, pointerType: "mouse", isPrimary: true })
  fireEvent(target, event)
}

afterEach(() => {
  jest.useRealTimers()
})

describe("ThreeDCarousel", () => {
  it("navigates with buttons, dots, product links and focus-scoped keyboard controls", async () => {
    const user = userEvent.setup()
    renderCarousel()
    const carousel = screen.getByRole("region", { name: "Test carousel" })
    expect(carousel).toHaveAttribute("aria-roledescription", "carousel")
    expect(carousel).toHaveAttribute("aria-describedby")
    expectSlide("Slide 1 of 3: Alpha")

    await user.click(screen.getByRole("button", { name: "Next slide" }))
    expectSlide("Slide 2 of 3: Beta")
    await user.click(screen.getByRole("button", { name: "Previous slide" }))
    expectSlide("Slide 1 of 3: Alpha")

    await user.click(screen.getByRole("link", { name: "Show Gamma" }))
    expectSlide("Slide 3 of 3: Gamma")
    expect(screen.getByRole("link", { name: "View Gamma" })).toHaveAttribute("href", "/products/3")

    await user.click(screen.getByRole("button", { name: "Go to slide 1: Alpha" }))
    expectSlide("Slide 1 of 3: Alpha")
    fireEvent.keyDown(carousel, { key: "ArrowLeft" })
    expectSlide("Slide 3 of 3: Gamma")
    fireEvent.keyDown(document.body, { key: "ArrowRight" })
    expectSlide("Slide 3 of 3: Gamma")
  })

  it("keeps autoplay optional and allows pausing it", () => {
    jest.useFakeTimers()
    renderCarousel()
    act(() => jest.advanceTimersByTime(8000))
    expectSlide("Slide 1 of 3: Alpha")

    const start = screen.getByRole("button", { name: "Start autoplay" })
    fireEvent.focus(start)
    fireEvent.click(start)
    act(() => jest.advanceTimersByTime(4000))
    expectSlide("Slide 2 of 3: Beta")

    fireEvent.click(screen.getByRole("button", { name: "Pause autoplay" }))
    act(() => jest.advanceTimersByTime(8000))
    expectSlide("Slide 2 of 3: Beta")
  })

  it("changes slides only after a horizontal drag passes the threshold", () => {
    renderCarousel()
    const card = screen.getByRole("link", { name: "View Alpha" })
    pointer(card, "pointerdown", 1, 200)
    pointer(card, "pointermove", 1, 180)
    pointer(card, "pointerup", 1, 180)
    expectSlide("Slide 1 of 3: Alpha")

    pointer(card, "pointerdown", 2, 200)
    pointer(card, "pointermove", 2, 100)
    pointer(card, "pointerup", 2, 100)
    expectSlide("Slide 2 of 3: Beta")
  })

  it("does not autoplay when playback controls are hidden", () => {
    jest.useFakeTimers()
    renderCarousel({ autoPlay: true, showArrows: false })
    act(() => jest.advanceTimersByTime(8000))
    expectSlide("Slide 1 of 3: Alpha")
  })

  it("disables autoplay and the play control when reduced motion is requested", () => {
    jest.useFakeTimers()
    const media = mockMatchMedia({ "(prefers-reduced-motion: reduce)": true })
    const view = renderCarousel({ autoPlay: true })
    expect(screen.queryByRole("button", { name: "Pause autoplay" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Start autoplay" })).not.toBeInTheDocument()

    act(() => jest.advanceTimersByTime(8000))
    expectSlide("Slide 1 of 3: Alpha")
    view.unmount()
    media.restore()
  })

  it("disables navigation for a single item and renders nothing for no items", () => {
    const single = renderWithProviders(<ThreeDCarousel items={[items[0]]} aria-label="Single carousel" />)
    expect(screen.getByRole("button", { name: "Previous slide" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next slide" })).toBeDisabled()
    expect(screen.queryByRole("button", { name: "Start autoplay" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "View Alpha" })).toHaveAttribute("href", "/products/1")
    single.unmount()

    renderWithProviders(<ThreeDCarousel items={[]} />)
    expect(screen.queryByRole("region")).not.toBeInTheDocument()
  })
})
