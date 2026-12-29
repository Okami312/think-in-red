import { readFileSync } from "node:fs"
import { join } from "node:path"
import { HERO_IMAGES } from "@/lib/hero-image"

describe("hero image preload", () => {
  const html = readFileSync(join(__dirname, "../../index.html"), "utf8")

  it("index.html preloads the variant matching the stored theme", () => {
    // A mismatch would make the browser download the hero twice.
    expect(html).toContain(`"${HERO_IMAGES.dark.srcSet}"`)
    expect(html).toContain(`"${HERO_IMAGES.light.srcSet}"`)
    expect(html).toContain(`hero.setAttribute("imagesizes", "${HERO_IMAGES.dark.sizes}")`)
  })

  it("serves smaller copies to smaller screens", () => {
    for (const image of [HERO_IMAGES.dark, HERO_IMAGES.light]) {
      expect(image.srcSet).toContain("-w720.webp 720w")
      expect(image.srcSet).toMatch(/\.webp 1600w$/)
    }
  })
})
