import { AnimatePresence } from "motion/react"
import { ProductCard } from "@/components/product-card"
import { Skeleton } from "@/components/ui/skeleton"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Default columns, for full-width grids. Pages with a sidebar pass their own. */
const COLUMNS = "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"

export function ProductGrid({
  products,
  priorityCount = 0,
  className = COLUMNS,
}: {
  products: Product[]
  /** How many leading cards are above the fold and should load their photos right away. */
  priorityCount?: number
  /** Grid column classes. */
  className?: string
}) {
  return (
    <div className={cn("grid gap-4", className)}>
      {/* popLayout: filtered-out cards leave while the rest glide into place */}
      <AnimatePresence mode="popLayout" initial={false}>
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} priority={i < priorityCount} />
        ))}
      </AnimatePresence>
    </div>
  )
}

export function ProductGridSkeleton({ count = 8, className = COLUMNS }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border p-1.5">
          <Skeleton className="aspect-4/3 rounded-lg sm:aspect-square" />
          <div className="space-y-2 px-2.5 pt-3 pb-2.5">
            <Skeleton className="h-5 w-3/4" />
            <div className="flex items-center justify-between">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-9 w-16" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
