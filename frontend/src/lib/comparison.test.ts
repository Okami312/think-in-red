import { comparisonSpecRows } from "@/lib/comparison"
import { makeProduct } from "@/test/utils"

describe("comparisonSpecRows", () => {
  it("aligns structured and legacy spec labels and fills missing values", () => {
    const first = makeProduct({
      id: 1,
      cpu: "Intel Core i5-7300U",
      ram_gb: 8,
      screen_inches: 14,
      specs: [{ label: "Released", value: "2017" }],
    })
    const second = makeProduct({
      id: 2,
      specs: [
        { label: "CPU", value: "Intel Core i7-7600U" },
        { label: "RAM", value: "16 GB" },
        { label: "Display", value: "12.5″" },
      ],
    })

    const rows = comparisonSpecRows([first, second])
    expect(rows).toEqual(
      expect.arrayContaining([
        { label: "Processor", values: ["Intel Core i5-7300U", "Intel Core i7-7600U"] },
        { label: "Memory", values: ["8 GB", "16 GB"] },
        { label: "Screen", values: ["14″", "12.5″"] },
        { label: "Released", values: ["2017", "—"] },
      ]),
    )
  })

  it("treats prototype-like labels as ordinary spec names", () => {
    const product = makeProduct({
      specs: [
        { label: "__proto__", value: "safe" },
        { label: "constructor", value: "also safe" },
      ],
    })
    expect(comparisonSpecRows([product])).toEqual(
      expect.arrayContaining([
        { label: "__proto__", values: ["safe"] },
        { label: "constructor", values: ["also safe"] },
      ]),
    )
  })

  it("returns no spec rows without products", () => {
    expect(comparisonSpecRows([])).toEqual([])
  })
})
