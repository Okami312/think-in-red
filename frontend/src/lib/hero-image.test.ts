import { readFileSync } from "node:fs"
import { join } from "node:path"
import { HERO_IMAGE } from "@/lib/hero-image"

describe("hero image preload", () => {
  const html = readFileSync(join(__dirname, "../../index.html"), "utf8")

  it("index.html preloads exactly the srcset and sizes the hero <img> uses", () => {
    // A mismatch would make the browser download the hero twice.
    expect(html).toContain(`hero.setAttribute("imagesrcset", "${HERO_IMAGE.srcSet}")`)
    expect(html).toContain(`hero.setAttribute("imagesizes", "${HERO_IMAGE.sizes}")`)
  })

  it("serves smaller copies to smaller screens", () => {
    expect(HERO_IMAGE.srcSet).toContain("/products/hero-thinkpad-25-w720.webp 720w")
    expect(HERO_IMAGE.srcSet).toMatch(/\/products\/hero-thinkpad-25\.webp 1400w$/)
  })
})
