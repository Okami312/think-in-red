import { hasPhotos, imageSrcSet, prepareImage, productPhotos, resolveImageUrl, scaleSizes } from "@/lib/images"

describe("image helpers", () => {
  describe("scaleSizes", () => {
    it("scales each width and keeps the media conditions", () => {
      expect(scaleSizes("(min-width: 1280px) 270px, (min-width: 640px) 50vw, calc(100vw - 2rem)", 0.86)).toBe(
        "(min-width: 1280px) calc(270px * 0.86), (min-width: 640px) calc(50vw * 0.86), calc(calc(100vw - 2rem) * 0.86)",
      )
    })
    it("handles a single width and combined media conditions", () => {
      expect(scaleSizes("64px", 0.5)).toBe("calc(64px * 0.5)")
      expect(scaleSizes("(min-width: 640px) and (max-width: 1023px) 45vw", 0.5)).toBe(
        "(min-width: 640px) and (max-width: 1023px) calc(45vw * 0.5)",
      )
    })
  })

  describe("imageSrcSet", () => {
    it("lists the smaller copies of a static photo, then the original", () => {
      expect(imageSrcSet("/products/t470.webp")).toBe(
        "/products/t470-w120.webp 120w, /products/t470-w160.webp 160w, /products/t470-w240.webp 240w, /products/t470-w320.webp 320w, /products/t470-w360.webp 360w, /products/t470-w400.webp 400w, /products/t470-w440.webp 440w, /products/t470-w480.webp 480w, /products/t470-w540.webp 540w, /products/t470-w600.webp 600w, /products/t470-w660.webp 660w, /products/t470-w720.webp 720w, /products/t470-w800.webp 800w, /products/t470-w900.webp 900w, /products/t470-w1000.webp 1000w, /products/t470.webp 1400w",
      )
      // Only copies smaller than the original exist for smaller photos.
      expect(imageSrcSet("/products/t480.webp")).toBe(
        "/products/t480-w120.webp 120w, /products/t480-w160.webp 160w, /products/t480-w240.webp 240w, /products/t480-w320.webp 320w, /products/t480-w360.webp 360w, /products/t480-w400.webp 400w, /products/t480-w440.webp 440w, /products/t480-w480.webp 480w, /products/t480-w540.webp 540w, /products/t480-w600.webp 600w, /products/t480-w660.webp 660w, /products/t480-w720.webp 720w, /products/t480-w800.webp 800w, /products/t480.webp 984w",
      )
    })

    it("gives small photos only the copies smaller than them", () => {
      expect(imageSrcSet("/products/thinkpad-25.webp")).toBe(
        "/products/thinkpad-25-w120.webp 120w, /products/thinkpad-25-w160.webp 160w, /products/thinkpad-25-w240.webp 240w, /products/thinkpad-25.webp 312w",
      )
    })

    it("has nothing for uploads, external URLs or unknown files", () => {
      expect(imageSrcSet("/images/3f2b")).toBeUndefined()
      expect(imageSrcSet("https://cdn.example.com/t470.webp")).toBeUndefined()
      expect(imageSrcSet("/products/missing.webp")).toBeUndefined()
      expect(imageSrcSet(null)).toBeUndefined()
    })
  })

  it("points uploaded /images/ paths at the API and leaves everything else alone", () => {
    expect(resolveImageUrl("/images/abc-123")).toBe("http://api.test/images/abc-123")
    expect(resolveImageUrl("/products/t470.webp")).toBe("/products/t470.webp")
    expect(resolveImageUrl("https://cdn.example/x.jpg")).toBe("https://cdn.example/x.jpg")
    expect(resolveImageUrl(null)).toBeNull()
    expect(resolveImageUrl("")).toBeNull()
  })

  it("lists photos cover-first and knows when there are none", () => {
    expect(productPhotos({ image_url: "/a.webp", gallery: ["/b.webp", "/c.webp"] })).toEqual(["/a.webp", "/b.webp", "/c.webp"])
    expect(productPhotos({ image_url: null, gallery: ["/b.webp"] })).toEqual(["/b.webp"])
    expect(hasPhotos({ image_url: null, gallery: [] })).toBe(false)
    expect(hasPhotos({ image_url: null, gallery: ["/b.webp"] })).toBe(true)
  })

  it("uploads small web-format images untouched", async () => {
    const file = new File(["x"], "small.webp", { type: "image/webp" })
    await expect(prepareImage(file)).resolves.toBe(file)
  })

  describe("prepareImage resizing", () => {
    const big = (type = "image/jpeg") => new File([new Uint8Array(2 * 1024 * 1024)], "camera.jpg", { type })
    let drawn: { width: number; height: number } | null
    let toBlobType: string | undefined
    let outputSize: number
    const close = jest.fn()

    beforeEach(() => {
      drawn = null
      outputSize = 200 * 1024
      close.mockClear()
      // jsdom can't decode images or draw on a canvas, so fake both.
      globalThis.createImageBitmap = jest.fn(() =>
        Promise.resolve({ width: 4000, height: 3000, close } as unknown as ImageBitmap),
      ) as unknown as typeof createImageBitmap
      jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
        return { drawImage: () => (drawn = { width: this.width, height: this.height }) } as unknown as CanvasRenderingContext2D
      } as never)
      jest.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb, type) => {
        toBlobType = type
        cb(new Blob([new Uint8Array(outputSize)], { type }))
      })
    })
    afterEach(() => jest.restoreAllMocks())

    it("scales large photos to 1200px on the long edge and converts them to WebP", async () => {
      const out = await prepareImage(big())
      expect(drawn).toEqual({ width: 1200, height: 900 })
      expect(toBlobType).toBe("image/webp")
      expect(out.size).toBe(200 * 1024)
      expect(close).toHaveBeenCalled()
    })

    it("re-encodes small files that aren't in a web format (e.g. HEIC from a phone)", async () => {
      const heic = new File([new Uint8Array(300 * 1024)], "phone.heic", { type: "image/heic" })
      outputSize = 100 * 1024
      const out = await prepareImage(heic)
      expect(out.type).toBe("image/webp")
      expect(out.size).toBe(100 * 1024)
    })

    it("keeps the original when re-encoding would make it bigger", async () => {
      outputSize = 3 * 1024 * 1024
      const file = big()
      await expect(prepareImage(file)).resolves.toBe(file)
    })

    it("sends the original when the browser can't decode it, so the API can explain", async () => {
      globalThis.createImageBitmap = jest.fn(() => Promise.reject(new Error("decode failed"))) as unknown as typeof createImageBitmap
      const file = big()
      await expect(prepareImage(file)).resolves.toBe(file)
    })
  })
})
