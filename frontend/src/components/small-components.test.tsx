import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { DatePicker } from "@/components/date-picker"
import { ErrorState } from "@/components/error-state"
import { ProductArt } from "@/components/product-art"
import { ProductVisual } from "@/components/product-visual"
import { CATEGORIES } from "@/lib/categories"

describe("DatePicker", () => {
  function Harness({ initial = "", onValue = jest.fn() }: { initial?: string; onValue?: (v: string) => void }) {
    const [value, setValue] = useState(initial)
    return (
      <DatePicker
        id="d"
        value={value}
        placeholder="Anytime"
        onChange={(v) => {
          setValue(v)
          onValue(v)
        }}
      />
    )
  }

  it("shows the placeholder, then the picked day as YYYY-MM-DD", async () => {
    const user = userEvent.setup()
    const onValue = jest.fn()
    render(<Harness initial="2026-06-10" onValue={onValue} />)
    expect(screen.getByRole("button", { name: /Jun 10, 2026/ })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /Jun 10, 2026/ }))
    await user.click(screen.getByRole("button", { name: /June 15/ }))
    expect(onValue).toHaveBeenLastCalledWith("2026-06-15")
    expect(screen.queryByRole("grid")).not.toBeInTheDocument() // closes after picking
  })

  it("clears with the X button, and by un-selecting the day", async () => {
    const user = userEvent.setup()
    const onValue = jest.fn()
    render(<Harness initial="2026-06-10" onValue={onValue} />)
    await user.click(screen.getByRole("button", { name: "Clear date" }))
    expect(onValue).toHaveBeenLastCalledWith("")
    expect(screen.getByRole("button", { name: /Anytime/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Clear date" })).not.toBeInTheDocument()

    render(<Harness initial="2026-06-10" onValue={onValue} />)
    await user.click(screen.getByRole("button", { name: /Jun 10, 2026/ }))
    await user.click(screen.getByRole("button", { name: /June 10/ }))
    expect(onValue).toHaveBeenLastCalledWith("")
  })
})

it("DatePicker shows 'No date' when no placeholder is given", () => {
  render(<DatePicker value="" onChange={() => {}} />)
  expect(screen.getByRole("button", { name: /No date/ })).toBeInTheDocument()
})

describe("ErrorState", () => {
  it("shows a generic message for non-Error values and hides retry without a handler", () => {
    render(<ErrorState error="weird" />)
    expect(screen.getByText("Unknown error")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})

describe("ProductVisual", () => {
  it("offers the smaller copies of static photos with the slot's sizes, lazily by default", () => {
    render(<ProductVisual category="laptops" imageUrl="/products/t470.webp" alt="T470" sizes="64px" />)
    const img = screen.getByRole("img", { name: "T470" })
    expect(img).toHaveAttribute("srcset", expect.stringContaining("/products/t470-w320.webp 320w"))
    // the photo is drawn inside 7% padding, so it asks for 86% of the slot
    expect(img).toHaveAttribute("sizes", "calc(64px * 0.86)")
    expect(img).toHaveAttribute("loading", "lazy")
    expect(img).not.toHaveAttribute("fetchpriority")
  })

  it("loads a priority (LCP) image right away at high priority", () => {
    render(<ProductVisual category="laptops" imageUrl="/products/t470.webp" alt="T470" priority />)
    const img = screen.getByRole("img", { name: "T470" })
    expect(img).toHaveAttribute("loading", "eager")
    expect(img).toHaveAttribute("fetchpriority", "high")
  })

  it("has no srcset for uploaded photos", () => {
    render(<ProductVisual category="laptops" imageUrl="/images/abc" alt="Upload" />)
    expect(screen.getByRole("img", { name: "Upload" })).not.toHaveAttribute("srcset")
  })

  it("falls back to the category art when a photo fails, and retries a new URL", () => {
    const { rerender, container } = render(<ProductVisual category="mice" imageUrl="/broken.webp" alt="Mouse" />)
    fireEvent.error(screen.getByRole("img", { name: "Mouse" }))
    expect(screen.queryByRole("img", { name: "Mouse" })).not.toBeInTheDocument()
    expect(container.querySelector("svg")).not.toBeNull()

    rerender(<ProductVisual category="mice" imageUrl="/fixed.webp" alt="Mouse" />)
    expect(screen.getByRole("img", { name: "Mouse" })).toHaveAttribute("src", "/fixed.webp")
  })
})

describe("ProductArt", () => {
  it.each(CATEGORIES.map((c) => c.slug))("draws an illustration for %s", (slug) => {
    const { container } = render(<ProductArt category={slug} />)
    expect(container.querySelector("svg")?.children.length).toBeGreaterThan(0)
  })

  it("draws a generic illustration for unknown categories", () => {
    const { container } = render(<ProductArt category="phones" />)
    expect(container.querySelector("svg")?.children.length).toBeGreaterThan(0)
  })

  it("animates the laptop's details only when asked", () => {
    const still = render(<ProductArt category="laptops" />)
    expect(still.container.querySelector(".animate-pop")).toBeNull()
    still.unmount()
    const animated = render(<ProductArt category="laptops" animated />)
    expect(animated.container.querySelector(".animate-pop")).not.toBeNull()
  })
})
