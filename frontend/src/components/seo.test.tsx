import { waitFor } from "@testing-library/react"
import { Seo } from "@/components/seo"
import { renderWithProviders } from "@/test/utils"

const DEFAULT_TITLE = "ThinkInRed — ThinkPad laptops, monitors & gear"
const DEFAULT_DESCRIPTION =
  "A portfolio e-commerce demo for pre-owned ThinkPad gear from 2010–2020: laptops, ThinkCentre desktops, monitors, keyboards, mice and bags."

function content(selector: string) {
  return document.head.querySelector(selector)?.getAttribute("content")
}

function canonical() {
  return document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")
}

describe("Seo", () => {
  it("provides the default title, description, canonical URL and social tags", async () => {
    renderWithProviders(<Seo />, "/")

    await waitFor(() => expect(document.title).toBe(DEFAULT_TITLE))
    expect(content('meta[name="description"]')).toBe(DEFAULT_DESCRIPTION)
    expect(canonical()).toBe("http://site.test/")
    expect(content('meta[property="og:site_name"]')).toBe("ThinkInRed")
    expect(content('meta[property="og:title"]')).toBe(DEFAULT_TITLE)
    expect(content('meta[property="og:description"]')).toBe(DEFAULT_DESCRIPTION)
    expect(content('meta[property="og:type"]')).toBe("website")
    expect(content('meta[property="og:url"]')).toBe("http://site.test/")
    expect(content('meta[property="og:image"]')).toBe("http://site.test/products/hero-x1-carbon-dark.webp")
    expect(content('meta[name="twitter:card"]')).toBe("summary_large_image")
    expect(content('meta[name="twitter:title"]')).toBe(DEFAULT_TITLE)
  })

  it("uses custom product metadata, absolute URLs, truncation and noindex", async () => {
    renderWithProviders(
      <Seo
        title="ThinkPad X220"
        description={`  ${"ThinkPad ".repeat(40)}`}
        image="/products/x220.webp"
        imageAlt="ThinkPad X220 from the front"
        type="product"
        noIndex
      />,
      "/products/8?ref=share",
    )

    await waitFor(() => expect(document.title).toBe("ThinkPad X220 · ThinkInRed"))
    const description = content('meta[name="description"]')!
    expect(description.length).toBeLessThanOrEqual(200)
    expect(description.endsWith("…")).toBe(true)
    expect(description.startsWith("ThinkPad ThinkPad")).toBe(true)
    expect(canonical()).toBe("http://site.test/products/8?ref=share")
    expect(content('meta[name="robots"]')).toBe("noindex,nofollow")
    expect(content('meta[property="og:title"]')).toBe("ThinkPad X220 · ThinkInRed")
    expect(content('meta[property="og:description"]')).toBe(description)
    expect(content('meta[property="og:type"]')).toBe("product")
    expect(content('meta[property="og:url"]')).toBe("http://site.test/products/8?ref=share")
    expect(content('meta[property="og:image"]')).toBe("http://site.test/products/x220.webp")
    expect(content('meta[property="og:image:alt"]')).toBe("ThinkPad X220 from the front")
    expect(content('meta[name="twitter:title"]')).toBe("ThinkPad X220 · ThinkInRed")
    expect(content('meta[name="twitter:image"]')).toBe("http://site.test/products/x220.webp")
  })

  it("updates the static HTML fallback without duplicating tags", async () => {
    document.title = DEFAULT_TITLE
    document.querySelector("title")?.setAttribute("data-static-seo", "true")
    const staticDescription = document.createElement("meta")
    staticDescription.setAttribute("name", "description")
    staticDescription.setAttribute("data-static-seo", "true")
    staticDescription.setAttribute("content", DEFAULT_DESCRIPTION)
    document.head.appendChild(staticDescription)

    renderWithProviders(<Seo title="Shop" description="Custom shop description." />, "/shop")

    await waitFor(() => expect(document.title).toBe("Shop · ThinkInRed"))
    expect(document.head.querySelectorAll("title")).toHaveLength(1)
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(content('meta[name="description"]')).toBe("Custom shop description.")
    staticDescription.remove()
  })
})
