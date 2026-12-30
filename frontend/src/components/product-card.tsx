import { motion } from "motion/react"
import { Link, useLocation } from "react-router"
import { toast } from "sonner"
import { AvailabilityBadge } from "@/components/availability-badge"
import { CompareButton } from "@/components/compare-button"
import { ProductVisual } from "@/components/product-visual"
import { WishlistButton } from "@/components/wishlist-button"
import { Button } from "@/components/ui/button"
import { useRequireAccount } from "@/lib/auth-dialog"
import { useCart } from "@/lib/cart"
import { categoryStyle } from "@/lib/categories"
import { formatPrice, getAvailability } from "@/lib/format"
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
  const inCart = cart.items.find((i) => i.product.id === product.id)?.quantity ?? 0
  const allInCart = canBuy && inCart >= product.available_quantity
  // The shop list (filters, page) the visitor came from, for the product page's back button.
  // Cards on a product page pass it on.
  const { pathname, search, state } = useLocation()
  const shopSearch = pathname === "/shop" ? search : (state as { shopSearch?: string } | null)?.shopSearch

  return (
    <motion.article
      ref={ref}
      layout="position"
      // enters as it scrolls into view; columns stagger slightly
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{ duration: 0.6, ease: EASE_OUT, delay: (index % 4) * 0.07 }}
      className="relative flex flex-col rounded-xl border bg-card p-1.5 shadow-(--shadow-card) transition-[border-color,box-shadow] duration-300 hover:border-(--accent)/60 hover:shadow-(--shadow-card-hover) has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50"
      style={categoryStyle(product.category)}
    >
      <ProductVisual
        category={product.category}
        imageUrl={product.image_url}
        alt={product.name}
        // Matches ProductGrid's columns inside the 72rem page width; on phones, minus the card's padding.
        sizes="(min-width: 1280px) 270px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, calc(100vw - 3rem)"
        priority={priority}
        className="aspect-4/3 rounded-lg sm:aspect-square"
        artClassName="w-5/6"
      />
      {/* 28px buttons with a 44px touch area */}
      <CompareButton product={product} className="absolute top-4 left-4 after:absolute after:-inset-2" />
      <WishlistButton product={product} className="absolute top-4 right-4 after:absolute after:-inset-2" />
      <div className="flex flex-1 flex-col justify-between gap-2 px-2.5 pt-3 pb-2.5">
        <h3 className="leading-snug font-medium break-words">
          {/* The stretched link makes the whole card clickable. */}
          <Link
            to={`/products/${product.id}`}
            state={{ shopSearch }}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {product.name}
          </Link>
        </h3>
        {/* min-h-9 is the button's height, so prices still line up when text or a badge replaces it */}
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-semibold tabular-nums">{formatPrice(product.price, product.currency)}</span>
          {canBuy ? (
            allInCart ? (
              <span className="flex h-9 items-center text-sm font-medium whitespace-nowrap text-muted-foreground opacity-60">
                Not available now
              </span>
            ) : (
              <Button
                size="lg"
                aria-label={`Buy ${product.name}`}
                className="relative z-10 px-5 after:absolute after:-inset-1"
                onClick={() =>
                  requireAccount(() => {
                    cart.add(product) // never goes above the stock
                    toast.success(`Added ${product.name} to cart`)
                  }, "Sign in or create an account to buy.")}
              >
                Buy
              </Button>
            )
          ) : (
            <AvailabilityBadge product={product} />
          )}
        </div>
      </div>
    </motion.article>
  )
}
