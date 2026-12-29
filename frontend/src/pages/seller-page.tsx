import { CalendarIcon, PackageIcon } from "lucide-react"
import { useParams, useSearchParams } from "react-router"
import { ErrorState } from "@/components/error-state"
import { Pagination } from "@/components/pagination"
import { Seo } from "@/components/seo"
import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiError } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { productPhotos, resolveImageUrl } from "@/lib/images"
import { useProductSearch, useSeller } from "@/lib/products"
import { NotFoundPage } from "@/pages/not-found-page"

const PAGE_SIZE = 12

/** A seller's public page: who they are and everything they have listed. */
export function SellerPage() {
  const id = Number(useParams().id)
  const valid = Number.isInteger(id) && id > 0
  const [params] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1)
  const seller = useSeller(id)
  const listings = useProductSearch(
    { seller_id: id, sort: "newest", page: page > 1 ? page : undefined, limit: PAGE_SIZE },
    { enabled: valid },
  )

  if (!valid || (seller.error instanceof ApiError && seller.error.status === 404)) return <NotFoundPage />

  const pages = listings.data ? Math.max(1, Math.ceil(listings.data.total / listings.data.limit)) : 1
  const hrefFor = (p: number) => (p > 1 ? `/sellers/${id}?page=${p}` : `/sellers/${id}`)
  const firstListing = listings.data?.items[0]
  const socialImage = firstListing ? resolveImageUrl(productPhotos(firstListing)[0]) : null

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo
        title={seller.data?.name ?? "Seller"}
        description={
          seller.data
            ? `${seller.data.name} offers pre-owned ThinkPad gear on ThinkInRed — ${seller.data.listings} listing${seller.data.listings === 1 ? "" : "s"}.`
            : "Pre-owned ThinkPad gear from an independent ThinkInRed seller."
        }
        image={socialImage}
        imageAlt={seller.data?.name}
        type="profile"
        noIndex={Boolean(seller.error)}
      />
      {seller.error ? (
        <ErrorState error={seller.error} onRetry={() => seller.refetch()} />
      ) : seller.isPending ? (
        <div className="mb-10 flex items-center gap-4">
          <Skeleton className="size-16 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
      ) : (
        <header className="mb-10 flex items-center gap-4">
          <span
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary"
            aria-hidden
          >
            {seller.data.name.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Seller</p>
            <h1 className="truncate text-3xl font-bold tracking-tight">{seller.data.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CalendarIcon className="size-4" aria-hidden />
                Member since {formatDate(seller.data.member_since, { month: true })}
              </span>
              <span className="flex items-center gap-1.5">
                <PackageIcon className="size-4" aria-hidden />
                {seller.data.listings} listing{seller.data.listings === 1 ? "" : "s"}
              </span>
            </p>
          </div>
        </header>
      )}

      <section aria-label="Listings">
        {listings.error ? (
          <ErrorState error={listings.error} onRetry={() => listings.refetch()} />
        ) : listings.isPending ? (
          <ProductGridSkeleton count={4} />
        ) : listings.data.items.length === 0 ? (
          <p className="rounded-xl border border-dashed px-6 py-14 text-center text-muted-foreground">
            Nothing listed right now.
          </p>
        ) : (
          <>
            <ProductGrid products={listings.data.items} priorityCount={4} />
            <Pagination page={page} pages={pages} hrefFor={hrefFor} className="mt-10" />
          </>
        )}
      </section>
    </div>
  )
}
