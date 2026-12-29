import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { ProductCard } from "@/components/product-card"
import { Button } from "@/components/ui/button"
import { useRecentlyViewed } from "@/lib/recently-viewed"
import { cn } from "@/lib/utils"

export function RecentlyViewedCarousel({ excludeId, className }: { excludeId?: number; className?: string }) {
  const { items } = useRecentlyViewed()
  const reduce = useReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const titleId = `${id}-title`
  const trackId = `${id}-track`
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  const products = useMemo(() => items.filter((product) => product.id !== excludeId), [items, excludeId])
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
    <section aria-labelledby={titleId} className={cn("mt-12", className)}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-space-grotesk text-xs tracking-[0.25em] text-primary uppercase">Your history</p>
          <h2 id={titleId} className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Recently viewed
          </h2>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label="Previous recently viewed"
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
            aria-label="Next recently viewed"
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
        aria-label="Recently viewed products"
        tabIndex={0}
        onScroll={updateButtons}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto rounded-xl pb-4 [scrollbar-width:none] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product, index) => (
          <div
            key={product.id}
            className="flex w-[78vw] max-w-64 shrink-0 snap-start sm:w-64 [&>article]:h-full [&>article]:w-full"
          >
            <ProductCard product={product} index={index} />
          </div>
        ))}
      </div>
    </section>
  )
}
