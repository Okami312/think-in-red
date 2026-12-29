import { useEffect } from "react"
import { Helmet } from "react-helmet-async"
import { useLocation } from "react-router"
import { SITE_URL } from "@/lib/env"

const SITE_NAME = "ThinkInRed"
const DEFAULT_TITLE = "ThinkInRed — ThinkPad laptops, monitors & gear"
const DEFAULT_DESCRIPTION =
  "A portfolio e-commerce demo for pre-owned ThinkPad gear from 2010–2020: laptops, ThinkCentre desktops, monitors, keyboards, mice and bags."
const DEFAULT_IMAGE = "/products/hero-x1-carbon-dark.webp"

function absoluteUrl(value: string) {
  return new URL(value, `${SITE_URL}/`).toString()
}

function descriptionText(value: string) {
  const clean = value.replace(/\s+/g, " ").trim()
  return clean.length > 200 ? `${clean.slice(0, 197).trimEnd()}…` : clean
}

export function Seo({
  title,
  description,
  image,
  imageAlt,
  type = "website",
  path,
  noIndex = false,
}: {
  /** Page name; the ThinkInRed brand is appended. Omit for the home title. */
  title?: string
  description?: string | null
  /** Absolute URL or public path. Falls back to the branded hero image. */
  image?: string | null
  imageAlt?: string
  type?: "website" | "product" | "profile"
  /** Canonical path, including an optional query string. Defaults to the current location. */
  path?: string
  noIndex?: boolean
}) {
  const location = useLocation()

  useEffect(() => {
    // index.html keeps no-JS fallback tags; Helmet replaces them after mount.
    document.head.querySelectorAll("[data-static-seo]").forEach((element) => element.remove())
  }, [])

  const fullTitle = title ? `${title} · ${SITE_NAME}` : DEFAULT_TITLE
  const metaDescription = descriptionText(description || DEFAULT_DESCRIPTION)
  const canonical = absoluteUrl(path ?? `${location.pathname}${location.search}`)
  const socialImage = absoluteUrl(image || DEFAULT_IMAGE)
  const socialImageAlt = imageAlt || fullTitle

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={metaDescription} />
      <link rel="canonical" href={canonical} />
      {noIndex && <meta name="robots" content="noindex,nofollow" />}

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={socialImage} />
      <meta property="og:image:alt" content={socialImageAlt} />
      <meta property="og:locale" content="en_US" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDescription} />
      <meta name="twitter:image" content={socialImage} />
      <meta name="twitter:image:alt" content={socialImageAlt} />
    </Helmet>
  )
}
