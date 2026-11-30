import {
  cardSpecs,
  conditionLabel,
  formatStorage,
  hasComputerSpecs,
  isCondition,
  isKeyboardLayout,
  keyboardLayoutLabel,
  shortCpu,
  specSheet,
  structuredSpecs,
} from "@/lib/listing"
import { pageList } from "@/lib/pagination"
import { activeFilters, searchFromParams } from "@/lib/search-params"
import { searchQueryString } from "@/lib/products"
import { makeProduct } from "@/test/utils"

describe("listing helpers", () => {
  it("labels conditions and keyboard layouts, and recognises valid ones", () => {
    expect(conditionLabel("for_parts")).toBe("For Parts")
    expect(conditionLabel("mystery")).toBe("mystery")
    expect(isCondition("refurbished")).toBe(true)
    expect(isCondition("mint")).toBe(false)
    expect(keyboardLayoutLabel("de")).toBe("German")
    expect(isKeyboardLayout("nordic")).toBe(true)
    expect(isKeyboardLayout(null)).toBe(false)
  })

  it("knows which categories have computer specs", () => {
    expect(hasComputerSpecs("laptops")).toBe(true)
    expect(hasComputerSpecs("desktops")).toBe(true)
    expect(hasComputerSpecs(undefined)).toBe(true) // "everything" includes computers
    expect(hasComputerSpecs("mice")).toBe(false)
  })

  it("formats storage and shortens CPU names", () => {
    expect(formatStorage(512)).toBe("512 GB")
    expect(formatStorage(1000)).toBe("1 TB")
    expect(formatStorage(1500)).toBe("1.5 TB")
    expect(shortCpu("Intel Core i7-8850H, 6 cores")).toBe("i7-8850H")
    expect(shortCpu("AMD Ryzen 5 PRO 3400GE")).toBe("Ryzen 5 PRO 3400GE")
  })

  it("lists only the structured specs that are set", () => {
    expect(structuredSpecs(makeProduct({ ram_gb: 8, screen_inches: 12.5 }))).toEqual([
      { label: "Condition", value: "Used" },
      { label: "Memory", value: "8 GB" },
      { label: "Screen", value: "12.5″" },
    ])
  })

  it("summarises a card from structured specs, or falls back to spec rows (minus condition)", () => {
    expect(cardSpecs(makeProduct({ cpu: "Intel Core i5-8350U", ram_gb: 16 }))).toBe("i5-8350U · 16 GB")
    expect(
      cardSpecs(
        makeProduct({
          specs: [
            { label: "Condition", value: "Used — good" },
            { label: "Panel", value: "24\" IPS" },
            { label: "Inputs", value: "DisplayPort" },
          ],
        }),
      ),
    ).toBe("24\" IPS · DisplayPort")
  })

  it("merges an older 'Display' row into the screen size when they agree", () => {
    const sheet = specSheet(
      makeProduct({ screen_inches: 14, specs: [{ label: "Display", value: '14" FHD IPS' }] }),
    )
    expect(sheet).toEqual([
      { label: "Condition", value: "Used" },
      { label: "Display", value: '14" FHD IPS' },
    ])
  })
})

describe("shop search in the URL", () => {
  const parse = (query: string) => searchFromParams(new URLSearchParams(query))

  it("reads every filter, leaving out what isn't set", () => {
    expect(
      parse(
        "q=+t480+&category=laptops&condition=used,new,used&model=T480&min_price=50&max_price=300.5" +
          "&min_ram=16&min_storage=512&min_battery=80&keyboard_layout=de&sort=price_desc&page=3",
      ),
    ).toEqual({
      q: "t480",
      category: "laptops",
      condition: ["used", "new"],
      model: "T480",
      min_price: 50,
      max_price: 300.5,
      min_ram: 16,
      min_storage: 512,
      min_battery: 80,
      keyboard_layout: "de",
      sort: "price_desc",
      page: 3,
    })
    expect(parse("")).toEqual({})
  })

  it("drops malformed values, the defaults, and spec filters outside computers", () => {
    expect(parse("min_price=-5&min_ram=1.5&min_battery=150&sort=featured&page=1&keyboard_layout=xx")).toEqual({})
    expect(parse("category=mice&min_ram=16&model=T480&condition=used")).toEqual({
      category: "mice",
      condition: ["used"],
    })
  })

  it("describes active filters as chips", () => {
    expect(
      activeFilters({ condition: ["used"], min_storage: 1000, min_battery: 90, keyboard_layout: "uk", max_price: 400 }).map(
        (c) => c.label,
      ),
    ).toEqual(["Used", "Price up to 400", "1 TB+ storage", "Battery 90%+", "UK English keyboard"])
  })

  it("builds the API query string, skipping empty values", () => {
    expect(searchQueryString({ category: "laptops", condition: ["used", "new"], q: "", limit: 24 })).toBe(
      "category=laptops&condition=used%2Cnew&limit=24",
    )
    expect(searchQueryString({ condition: [] })).toBe("")
  })
})

describe("pageList", () => {
  it.each([
    [1, 1, [1]],
    [1, 3, [1, 2, 3]],
    [5, 10, [1, null, 4, 5, 6, null, 10]],
    [3, 10, [1, 2, 3, 4, null, 10]], // a one-page gap shows the page instead of "…"
    [10, 10, [1, null, 9, 10]],
  ])("page %i of %i → %j", (page, pages, expected) => {
    expect(pageList(page, pages)).toEqual(expected)
  })
})
