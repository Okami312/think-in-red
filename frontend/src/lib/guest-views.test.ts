import { canGuestView, GUEST_VIEW_LIMIT, recordGuestView, remainingAfterViewing, viewedProducts } from "@/lib/guest-views"

describe("guest views", () => {
  it("allows five different products, counting repeats once", () => {
    expect(GUEST_VIEW_LIMIT).toBe(5)
    expect(recordGuestView(1)).toBe(4)
    expect(recordGuestView(1)).toBe(4)
    ;[2, 3, 4, 5].forEach(recordGuestView)
    expect(viewedProducts()).toEqual([1, 2, 3, 4, 5])
    expect(canGuestView(3)).toBe(true)
    expect(canGuestView(6)).toBe(false)
    expect(recordGuestView(6)).toBe(0)
    expect(viewedProducts()).not.toContain(6)
  })

  it("predicts what's left without recording", () => {
    expect(remainingAfterViewing(1)).toBe(4)
    expect(viewedProducts()).toEqual([])
    recordGuestView(1)
    expect(remainingAfterViewing(1)).toBe(4)
    expect(remainingAfterViewing(2)).toBe(3)
  })

  it("ignores corrupt storage", () => {
    localStorage.setItem("ecommerce.viewed", "{oops")
    expect(viewedProducts()).toEqual([])
    localStorage.setItem("ecommerce.viewed", JSON.stringify([1, "x", 2.5, 3]))
    expect(viewedProducts()).toEqual([1, 3])
  })
})
