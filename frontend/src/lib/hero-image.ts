import { imageSrcSet } from "@/lib/images"

/**
 * The home page hero photo, usually that page's LCP element. index.html
 * preloads it with these exact values so the download starts before the JS
 * bundle arrives; a test keeps the two in sync.
 */
export const HERO_IMAGE = {
  src: "/products/hero-thinkpad-25.webp",
  srcSet: imageSrcSet("/products/hero-thinkpad-25.webp")!,
  // The photo overflows the grid's right column by 18% on md+ (~620px wide at max), full width on phones.
  sizes: "(min-width: 1152px) 620px, (min-width: 768px) 56vw, calc(100vw - 2rem)",
  width: 1400,
  height: 1148,
}
