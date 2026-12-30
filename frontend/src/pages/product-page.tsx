import { ArrowLeftIcon, BadgeCheckIcon, ChevronLeftIcon, ChevronRightIcon, EyeIcon, LockIcon, MinusIcon, PlusIcon, ShoppingCartIcon, StoreIcon, TruckIcon } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useState } from "react"
import { Link, useLocation, useParams } from "react-router"
import { toast } from "sonner"
import { AvailabilityBadge } from "@/components/availability-badge"
import { CompareButton } from "@/components/compare-button"
import { ErrorState } from "@/components/error-state"
import { ProductGrid } from "@/components/product-grid"
import { ProductVisual } from "@/components/product-visual"
import { RecentlyViewedCarousel } from "@/components/recently-viewed-carousel"
import { Seo } from "@/components/seo"
import { WishlistButton } from "@/components/wishlist-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { useAuthDialog, useRequireAccount } from "@/lib/auth-dialog"
import { useCart } from "@/lib/cart"
import { categoryLabel, categoryStyle } from "@/lib/categories"
import { formatDate, formatDay, formatPrice, getAvailability } from "@/lib/format"
import { cardSpecs, conditionLabel, specSheet } from "@/lib/listing"
import { useProduct, useProductSearch } from "@/lib/products"
import { useRecentlyViewed } from "@/lib/recently-viewed"
import { useMediaQuery } from "@/lib/use-media-query"
import { productPhotos, resolveImageUrl } from "@/lib/images"
import { canGuestView, GUEST_VIEW_LIMIT, recordGuestView, remainingAfterViewing } from "@/lib/guest-views"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import { NotFoundPage } from "@/pages/not-found-page"

export function ProductPage() {
  const id = Number(useParams().id)
  const { data: product, isPending, error, refetch } = useProduct(id)

  if (!Number.isInteger(id) || id <= 0 || (error instanceof ApiError && error.status === 404)) {
    return <NotFoundPage />
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 sm:pt-8">
      <Seo
        title={product?.name ?? "Product"}
        description={product?.description}
        image={product ? resolveImageUrl(productPhotos(product)[0]) : null}
        imageAlt={product?.name}
        type="product"
        noIndex={Boolean(error)}
      />
      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        // mt-14: the height of the back button's row on phones, so the photo doesn't jump once loaded
        <div className="mt-14 grid gap-10 sm:mt-0 md:grid-cols-2">
          <Skeleton className="aspect-square rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      ) : (
        // key: reset quantity and view-meter state when navigating between products
        <MeteredProduct key={product.id} product={product} />
      )}
    </div>
  )
}

/** Guests get GUEST_VIEW_LIMIT different product pages; after that, the sign-in modal. */
function MeteredProduct({ product }: { product: Product }) {
  const { isAuthenticated } = useAuth()
  // Decided once on arrival, so recording this view can't flip it mid-visit.
  const [{ allowed, remaining }] = useState(() => ({
    allowed: canGuestView(product.id),
    remaining: remainingAfterViewing(product.id),
  }))

  useEffect(() => {
    if (!isAuthenticated && allowed) recordGuestView(product.id)
  }, [isAuthenticated, allowed, product.id])

  if (isAuthenticated) return <ProductDetails product={product} />
  if (!allowed) return <GuestLimitReached />
  return (
    <>
      <GuestViewsNote remaining={remaining} />
      <ProductDetails product={product} />
    </>
  )
}

function GuestViewsNote({ remaining }: { remaining: number }) {
  const { open } = useAuthDialog()
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground sm:mb-6">
      <EyeIcon className="size-4 shrink-0" aria-hidden />
      {remaining === 0
        ? "This is your last free product view."
        : `${remaining} free product view${remaining === 1 ? "" : "s"} left.`}
      <button
        type="button"
        onClick={() => open({ mode: "register" })}
        className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
      >
        Create a free account
      </button>
      to browse without limits.
    </p>
  )
}

function GuestLimitReached() {
  const { open } = useAuthDialog()
  const reason = `You've viewed ${GUEST_VIEW_LIMIT} products. Sign in or create a free account to keep browsing.`
  // Offer the modal straight away; the page explains itself if it's dismissed.
  useEffect(() => open({ reason }), [open, reason])

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <LockIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Sign in to keep browsing</h1>
      <p className="text-muted-foreground">{reason}</p>
      <div className="flex gap-2">
        <Button onClick={() => open({ reason })}>Sign In</Button>
        <Button variant="outline" onClick={() => open({ mode: "register", reason })}>
          Create Account
        </Button>
      </div>
      <Link to="/shop" className="text-sm text-muted-foreground hover:text-foreground">
        Back to the shop
      </Link>
    </div>
  )
}

function ProductDetails({ product }: { product: Product }) {
  const cart = useCart()
  const { record } = useRecentlyViewed()
  const requireAccount = useRequireAccount()
  // One extra, in case this product is among them.
  const { data: similar } = useProductSearch({ category: product.category, limit: 5 })
  const [qty, setQty] = useState(1)
  const phone = useMediaQuery("(max-width: 639px)")
  // Set by ProductCard when the visitor came from the shop.
  const shopSearch = (useLocation().state as { shopSearch?: string } | null)?.shopSearch ?? ""

  useEffect(() => record(product), [record, product])

  const availability = getAvailability(product)
  const canBuy = availability.status === "available"
  const showUnavailable = availability.status === "out-of-stock" || availability.status === "ended"
  const inCart = cart.items.find((i) => i.product.id === product.id)?.quantity ?? 0
  const maxQty = Math.max(0, product.available_quantity - inCart)
  const related = (similar?.items ?? []).filter((p) => p.id !== product.id).slice(0, 4)
  const keySpecs = cardSpecs(product)
  const sheet = specSheet(product)
  const buyLabel = canBuy && maxQty === 0 ? "All Stock Is in Your Cart" : "Add to Cart"

  function addToCart() {
    const n = Math.min(qty, maxQty)
    requireAccount(() => {
      cart.add(product, n)
      toast.success(`Added ${n} × ${product.name} to cart`)
      setQty(1)
    }, "Sign in or create an account to buy.")
  }

  const stepper = (
    <div className="flex items-center rounded-lg border max-sm:h-12 max-sm:w-full max-sm:rounded-full max-sm:px-1">
      <Button variant="ghost" size="icon" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}>
        <MinusIcon />
      </Button>
      <span className="w-8 text-center font-mono text-sm tabular-nums max-sm:flex-1 max-sm:text-lg" aria-live="polite">{qty}</span>
      <Button variant="ghost" size="icon" aria-label="Increase quantity" disabled={qty >= maxQty} onClick={() => setQty((q) => q + 1)}>
        <PlusIcon />
      </Button>
    </div>
  )

  const unavailableNote = (
    <span className="flex h-9 min-w-0 flex-1 items-center justify-center text-center text-sm font-medium text-muted-foreground opacity-60 max-sm:h-14 max-sm:text-lg">
      Not available now
    </span>
  )

  return (
    <>
      <div className="mb-3 flex items-center gap-2 sm:mb-6">
        <Button variant="outline" size="icon-lg" className="size-11 rounded-full sm:hidden" asChild>
          <Link to={`/shop${shopSearch}`} aria-label="Back to the shop">
            <ArrowLeftIcon className="size-5" />
          </Link>
        </Button>
        <nav aria-label="Breadcrumb" style={categoryStyle(product.category)} className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
          <Link to="/shop" className="hover:text-foreground">Shop</Link>
          <ChevronRightIcon className="size-3.5" />
          <Link to={`/shop?category=${product.category}`} className="flex items-center gap-1.5 hover:text-foreground">
            <span className="size-1.5 rounded-full bg-(--accent)" aria-hidden />
            {categoryLabel(product.category)}
          </Link>
          <ChevronRightIcon className="size-3.5" />
          <span className="truncate text-foreground">{product.name}</span>
        </nav>
      </div>

      <div className="grid gap-10 md:grid-cols-2 md:gap-14">
        <ProductGallery product={product} />

        <div className="animate-enter flex min-w-0 flex-col" style={{ "--delay": "60ms" } as React.CSSProperties}>
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Badge variant="secondary" className="font-normal">
              {conditionLabel(product.condition)}
            </Badge>
            {keySpecs && <span className="font-mono text-sm text-muted-foreground">{keySpecs}</span>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="font-mono text-2xl tabular-nums">{formatPrice(product.price, product.currency)}</span>
            <AvailabilityBadge product={product} />
          </div>
          {product.seller && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
              <StoreIcon className="size-4" aria-hidden />
              Sold by{" "}
              <Link to={`/sellers/${product.seller.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                {product.seller.name}
              </Link>
              {product.created_at && (
                <span>
                  {" "}
                  · Listed {formatDate(product.created_at)}
                </span>
              )}
            </p>
          )}
          {phone ? (
            <div className="mt-8 flex w-full flex-col gap-3">
              {stepper}
              <div className="flex items-center gap-2">
                <WishlistButton product={product} showLabel iconOnlyOnMobile className="flex-none" />
                <CompareButton product={product} showLabel iconOnlyOnMobile className="flex-none" />
                {showUnavailable ? (
                  unavailableNote
                ) : (
                  <Button
                    size="lg"
                    className="h-14! min-w-0 flex-1 rounded-full px-4 text-lg!"
                    disabled={!canBuy || maxQty === 0}
                    onClick={addToCart}
                  >
                    <ShoppingCartIcon data-icon="inline-start" className="size-5" />
                    <span className="truncate">{buyLabel}</span>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-8 flex items-center gap-3">
                {stepper}
                {showUnavailable ? (
                  unavailableNote
                ) : (
                  <Button size="lg" className="flex-1" disabled={!canBuy || maxQty === 0} onClick={addToCart}>
                    <ShoppingCartIcon data-icon="inline-start" />
                    {buyLabel}
                  </Button>
                )}
              </div>
              <div className="mt-3 flex flex-row gap-2">
                <WishlistButton product={product} showLabel iconOnlyOnMobile className="flex-1 max-sm:flex-none" />
                <CompareButton product={product} showLabel iconOnlyOnMobile className="flex-1 max-sm:flex-none" />
              </div>
            </>
          )}

          <p className="mt-6 leading-relaxed whitespace-pre-line text-muted-foreground">{product.description}</p>
          {getAvailability(product).status === "upcoming" && product.sold_from && (
            <p className="mt-3 text-sm text-muted-foreground">Available to order from {formatDay(product.sold_from)}.</p>
          )}

          {/* The store's own promises; individual sellers set their own terms. */}
          {!product.seller && (
            <ul className="mt-6 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              <li className="flex items-center gap-2"><TruckIcon className="size-4" /> Free shipping over €99</li>
              <li className="flex items-center gap-2"><BadgeCheckIcon className="size-4" /> Tested before shipping</li>
            </ul>
          )}

          {sheet.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 font-medium">Specifications</h2>
              <dl className="divide-y rounded-xl border">
                {sheet.map((s, i) => (
                  <div key={i} className="grid grid-cols-[8rem_1fr] gap-4 px-4 py-3 text-sm sm:grid-cols-[10rem_1fr]">
                    <dt className="text-muted-foreground">{s.label}</dt>
                    <dd className="font-mono">{s.value}</dd>
                  </div>
                ))}
                <div className="grid grid-cols-[8rem_1fr] gap-4 px-4 py-3 text-sm sm:grid-cols-[10rem_1fr]">
                  <dt className="text-muted-foreground">In stock</dt>
                  <dd className="font-mono tabular-nums">{product.available_quantity}</dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-xl font-bold tracking-tight">More {categoryLabel(product.category)}</h2>
          <ProductGrid products={related} />
        </section>
      )}

      <RecentlyViewedCarousel excludeId={product.id} className="mt-16" />
    </>
  )
}

/** Main image + dot pagination with previous/next. Switching crossfades (a state change, not navigation). */
function ProductGallery({ product }: { product: Product }) {
  const images = productPhotos(product)
  const [active, setActive] = useState(0)
  const current = images[active] ?? null

  return (
    <div className="animate-enter md:sticky md:top-24 md:self-start">
      <div className="relative aspect-square overflow-hidden rounded-3xl border">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={current ?? "art"}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <ProductVisual
              category={product.category}
              imageUrl={current}
              alt={active === 0 ? product.name : `${product.name} — image ${active + 1}`}
              // The page's LCP image: half of the 72rem layout from md up.
              sizes="(min-width: 1152px) 540px, (min-width: 768px) 46vw, calc(100vw - 2rem)"
              priority
              className="size-full"
              artClassName="w-3/4"
              imageClassName="p-[6%]"
              photoScale={0.88}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {images.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2" role="group" aria-label="Product images">
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0 rounded-full"
            aria-label="Previous image"
            onClick={() => setActive((active - 1 + images.length) % images.length)}
          >
            <ChevronLeftIcon className="size-5" />
          </Button>
          <div className="flex max-w-[calc(100%-7rem)] flex-wrap items-center justify-center gap-1">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                className="flex size-11 items-center justify-center rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                style={categoryStyle(product.category)}
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-2 rounded-full transition-[background-color,transform] duration-200 motion-reduce:transition-none",
                    i === active ? "scale-125 bg-(--accent)" : "bg-muted-foreground/40 hover:bg-muted-foreground/70",
                  )}
                />
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0 rounded-full"
            aria-label="Next image"
            onClick={() => setActive((active + 1) % images.length)}
          >
            <ChevronRightIcon className="size-5" />
          </Button>
        </div>
      )}
    </div>
  )
}
