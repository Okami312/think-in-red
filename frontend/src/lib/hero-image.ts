import { imageSrcSet } from "@/lib/images"

/**
 * The home page hero photo, usually that page's LCP element. index.html
 * preloads it with these exact values so the download starts before the JS
 * bundle arrives; a test keeps the two in sync.
 */
export const HERO_IMAGE = {
  src: "/products/hero-thinkpad-25.webp",
  srcSet: imageSrcSet("/products/hero-thinkpad-25.webp")!,
  // The photo sits in the grid's right column (max 34rem), full width on phones.
  sizes: "(min-width: 1152px) 440px, (min-width: 768px) 38vw, calc(100vw - 2rem)",
  width: 1400,
  height: 1148,
}
