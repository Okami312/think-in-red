import { act, render, waitFor } from "@testing-library/react"
import Lenis from "lenis"
import { createMemoryRouter, RouterProvider } from "react-router"
import { SmoothScroll } from "@/components/smooth-scroll"
import { mockMatchMedia } from "@/test/utils"

jest.mock("lenis", () => jest.fn())
jest.mock("lenis/dist/lenis.css", () => ({}), { virtual: true })

const LenisMock = Lenis as unknown as jest.Mock
const FINE = "(pointer: fine)"
const REDUCE = "(prefers-reduced-motion: reduce)"

function fakeLenis() {
  const lenis = { on: jest.fn(), stop: jest.fn(), start: jest.fn(), destroy: jest.fn(), scrollTo: jest.fn() }
  LenisMock.mockImplementation(() => lenis)
  return lenis
}

/** Lenis is imported on demand, so it's created a tick after mounting. */
const lenisReady = () => waitFor(() => expect(LenisMock).toHaveBeenCalled())

function renderAt(path = "/a") {
  const router = createMemoryRouter([{ path: "*", element: <SmoothScroll /> }], { initialEntries: [path] })
  const utils = render(<RouterProvider router={router} />)
  return { ...utils, router }
}

describe("SmoothScroll", () => {
  let mm: ReturnType<typeof mockMatchMedia>
  beforeEach(() => {
    jest.clearAllMocks()
    window.__lenis = undefined
  })
  afterEach(() => {
    mm.restore()
    jest.restoreAllMocks()
  })

  it("smooths scrolling with a mouse, and cleans up", async () => {
    mm = mockMatchMedia({ [FINE]: true })
    const lenis = fakeLenis()
    const { unmount } = renderAt()
    await lenisReady()
    expect(LenisMock).toHaveBeenCalledWith(expect.objectContaining({ autoRaf: true }))
    expect(window.__lenis).toBe(lenis)
    unmount()
    expect(lenis.destroy).toHaveBeenCalled()
    expect(window.__lenis).toBeUndefined()
  })

  it("leaves dialogs, menus and listboxes to native scrolling", async () => {
    mm = mockMatchMedia({ [FINE]: true })
    fakeLenis()
    renderAt()
    await lenisReady()
    const { prevent } = LenisMock.mock.calls[0][0] as { prevent: (n: Element) => boolean }
    const inDialog = document.createElement("div")
    const dialog = document.createElement("div")
    dialog.setAttribute("role", "dialog")
    dialog.append(inDialog)
    expect(prevent(inDialog)).toBe(true)
    expect(prevent(document.createElement("p"))).toBe(false)
  })

  it("pauses while a modal locks the page", async () => {
    mm = mockMatchMedia({ [FINE]: true })
    const lenis = fakeLenis()
    renderAt()
    await lenisReady()
    await act(async () => document.body.setAttribute("data-scroll-locked", "1"))
    expect(lenis.stop).toHaveBeenCalled()
    await act(async () => document.body.removeAttribute("data-scroll-locked"))
    expect(lenis.start).toHaveBeenCalled()
  })

  it.each([
    ["reduced motion is on", { [FINE]: true, [REDUCE]: true }],
    ["the device is touch-only", { [FINE]: false }],
  ])("stays off when %s", async (_label, media) => {
    mm = mockMatchMedia(media)
    renderAt()
    await act(async () => {}) // give a dynamic import the chance to resolve
    expect(LenisMock).not.toHaveBeenCalled()
  })

  it("scrolls to the top on navigation (instantly when smoothing)", async () => {
    mm = mockMatchMedia({ [FINE]: true })
    const lenis = fakeLenis()
    const { router } = renderAt("/a")
    await lenisReady()
    await act(() => router.navigate("/b"))
    expect(lenis.scrollTo).toHaveBeenCalledWith(0, { immediate: true })
  })

  it("scrolls natively to the top when not smoothing", async () => {
    mm = mockMatchMedia()
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const { router } = renderAt("/a")
    await act(() => router.navigate("/b"))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it("doesn't create Lenis if the page is left before it finishes loading", async () => {
    mm = mockMatchMedia({ [FINE]: true })
    fakeLenis()
    const { unmount } = renderAt()
    unmount()
    await act(async () => {})
    expect(LenisMock).not.toHaveBeenCalled()
    expect(window.__lenis).toBeUndefined()
  })

  it("doesn't scroll on first load (the page is already at the top; it would force a layout)", () => {
    mm = mockMatchMedia({ [FINE]: true })
    const lenis = fakeLenis()
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    renderAt("/a")
    expect(lenis.scrollTo).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
