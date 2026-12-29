import { PlusIcon } from "lucide-react"
import { motion } from "motion/react"
import { Link } from "react-router"
import { toast } from "sonner"
import { AvailabilityBadge } from "@/components/availability-badge"
import { CompareButton } from "@/components/compare-button"
import { ProductVisual } from "@/components/product-visual"
import { WishlistButton } from "@/components/wishlist-button"
import { Button } from "@/components/ui/button"
import { useRequireAccount } from "@/lib/auth-dialog"
import { useCart } from "@/lib/cart"
import { categoryLabel, categoryStyle } from "@/lib/categories"
import { formatPrice, getAvailability } from "@/lib/format"
import { cardSpecs, conditionLabel } from "@/lib/listing"
import { EASE_OUT, IN_VIEW } from "@/lib/motion"
import type { Product } from "@/lib/types"

export function ProductCard({
  product,
  index = 0,
  ref,
  priority = false,
}: {
  product: Product
  index?: number
  ref?: React.Ref<HTMLElement>
  /** Above the fold: load the photo right away (see ProductVisual). */
  priority?: boolean
}) {
  const cart = useCart()
  const requireAccount = useRequireAccount()
  const canBuy = getAvailability(product).status === "available"
  const keySpecs = cardSpecs(product)

  return (
    <motion.article
      ref={ref}
      layout="position"
      // enters as it scrolls into view; columns stagger slightly
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      whileHover={{ y: -4, transition: { duration: 0.25, ease: EASE_OUT } }}
      transition={{ duration: 0.6, ease: EASE_OUT, delay: (index % 4) * 0.07 }}
      className="group relative flex flex-col overflow-hidden rounded-xl bg-card shadow-(--shadow-card) transition-[translate,box-shadow,border-color] duration-400 ease-(--ease-out) hover:-translate-y-1 hover:shadow-(--shadow-card-hover) motion-reduce:hover:translate-y-0 dark:border dark:hover:border-(--accent)/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50"
      style={categoryStyle(product.category)}
    >
      <ProductVisual
        category={product.category}
        imageUrl={product.image_url}
        alt={product.name}
        // Matches ProductGrid's columns inside the 72rem page width.
        sizes="(min-width: 1280px) 270px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, calc(100vw - 2rem)"
        priority={priority}
        // 4:3 box, but most photos are ~5:4, so they fill its height and ~80% of its width
        photoScale={0.8}
        className="aspect-4/3 border-b"
        artClassName="transition-transform duration-700 ease-(--ease-out) group-hover:scale-110"
      />
      <CompareButton product={product} className="absolute top-3 left-3" />
      <WishlistButton product={product} className="absolute top-3 right-3" />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 shrink-0 rounded-full bg-(--accent)" aria-hidden />
            <span className="truncate">
              {categoryLabel(product.category)} · {conditionLabel(product.condition)}
            </span>
          </span>
          <AvailabilityBadge product={product} />
        </div>
        <h3 className="min-w-0 font-medium leading-snug break-words">
          {/* The stretched link makes the whole card clickable. */}
          <Link to={`/products/${product.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        {keySpecs && <p className="line-clamp-1 font-mono text-xs text-muted-foreground">{keySpecs}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="font-mono text-base font-medium tabular-nums">
            {formatPrice(product.price, product.currency)}
          </span>
          <Button
            size="icon-sm"
            variant={canBuy ? "default" : "outline"}
            disabled={!canBuy}
            aria-label={`Add ${product.name} to cart`}
            className="relative z-10"
            onClick={() =>
              requireAccount(() => {
                cart.add(product)
                toast.success(`Added ${product.name} to cart`)
              }, "Sign in or create an account to buy.")
            }
          >
            <PlusIcon />
          </Button>
        </div>
      </div>
    </motion.article>
  )
}
