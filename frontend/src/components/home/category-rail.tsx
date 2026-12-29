import { Link } from "react-router"
import { SectionHeading } from "@/components/home/reveal-text"
import { ThreeDCarousel, type CarouselItem } from "@/components/ui/avara-carousel-3d"
import { CATEGORIES } from "@/lib/categories"

/** Categories presented as a manual, normal-flow 3D deck. */
export function CategoryRail({ counts }: { counts?: Record<string, number> }) {
  const items: CarouselItem[] = CATEGORIES.map((category, index) => ({
    id: category.slug,
    title: category.label,
    category: `0${index + 1}`,
    categorySlug: category.slug,
    image: null,
    description: `${category.blurb}${counts?.[category.slug] !== undefined ? ` · ${counts[category.slug]} products` : ""}`,
    href: `/shop?category=${category.slug}`,
  }))

  return (
    <section className="mx-auto max-w-6xl px-4 py-24" aria-label="Seven ways in">
      <SectionHeading index="01" eyebrow="Categories" title="Seven ways in.">
        <Link
          to="/shop"
          className="rounded-lg border px-4 py-2 text-sm transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          View All
        </Link>
      </SectionHeading>
      <ThreeDCarousel items={items} aria-label="Categories carousel" autoPlay={false} />
    </section>
  )
}
