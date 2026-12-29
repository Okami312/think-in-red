import { imageSrcSet } from "@/lib/images"

/**
 * Home hero backgrounds, one per theme — usually the page's LCP element.
 * index.html preloads the variant matching the stored theme with these exact
 * values so the download starts before the JS bundle arrives; a test keeps
 * the two in sync. Built by scripts/hero-composite.py from the X1 Carbon
 * cutout: studio canvas, laptop on the right, clear space left for the headline.
 */
function variant(theme: "dark" | "light") {
  const src = `/products/hero-x1-carbon-${theme}.webp`
  return {
    src,
    srcSet: imageSrcSet(src)!,
    // Full-bleed: the photo always covers the whole viewport width.
    sizes: "100vw",
    width: 1600,
    height: 1000,
  }
}

export const HERO_IMAGES = {
  dark: variant("dark"),
  light: variant("light"),
}
