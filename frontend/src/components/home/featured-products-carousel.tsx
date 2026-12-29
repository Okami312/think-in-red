import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { ProductCard } from "@/components/product-card"
import { Button } from "@/components/ui/button"
import type { Product } from "@/lib/types"

/** Manual, normal-flow carousel for the home page's featured products. */
export function FeaturedProductsCarousel({ products }: { products: Product[] }) {
  const reduce = useReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const trackId = `${id}-track`
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  const updateButtons = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    setEdges({
      atStart: track.scrollLeft <= 4,
      atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    updateButtons()
    const observer = new ResizeObserver(updateButtons)
    observer.observe(track)
    observer.observe(document.documentElement)
    return () => observer.disconnect()
  }, [products, updateButtons])

  function scroll(direction: -1 | 1) {
    const track = trackRef.current
    if (!track) return
    const max = Math.max(0, track.scrollWidth - track.clientWidth)
    const amount = Math.max(256, track.clientWidth * 0.85)
    const left = Math.max(0, Math.min(track.scrollLeft + direction * amount, max))
    if (typeof track.scrollTo === "function") track.scrollTo({ left, behavior: reduce ? "auto" : "smooth" })
    else track.scrollLeft = left
    updateButtons()
  }

  if (products.length === 0) return null

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label="Previous featured products"
            aria-controls={trackId}
            disabled={edges.atStart}
            onClick={() => scroll(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label="Next featured products"
            aria-controls={trackId}
            disabled={edges.atEnd}
            onClick={() => scroll(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>

      <div
        ref={trackRef}
        id={trackId}
        role="region"
        aria-label="Featured products carousel"
        tabIndex={0}
        onScroll={updateButtons}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:none] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product, index) => (
          <div
            key={product.id}
            className="flex w-[82vw] max-w-72 shrink-0 snap-start sm:w-72 [&>article]:h-full [&>article]:w-full"
          >
            <ProductCard product={product} index={index} priority={index < 2} />
          </div>
        ))}
      </div>
    </div>
  )
}
