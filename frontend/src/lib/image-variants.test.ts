import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { IMAGE_VARIANTS } from "@/lib/image-variants"

const PHOTOS = join(__dirname, "../../public/products")

// Catches a photo added without re-running scripts/image-variants.py.
describe("generated image variants", () => {
  const originals = readdirSync(PHOTOS).filter((f) => f.endsWith(".webp") && !/-w\d+\.webp$/.test(f))

  it("covers every photo in public/products", () => {
    expect(Object.keys(IMAGE_VARIANTS).sort()).toEqual(originals.sort())
  })

  it("only lists copies that exist and are smaller than the original", () => {
    for (const [file, { width, variants }] of Object.entries(IMAGE_VARIANTS)) {
      for (const w of variants) {
        expect(w).toBeLessThan(width)
        expect(existsSync(join(PHOTOS, file.replace(/\.webp$/, `-w${w}.webp`)))).toBe(true)
      }
    }
  })
})
