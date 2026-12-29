import { useQueries } from "@tanstack/react-query"
import { GitCompareArrowsIcon, XIcon } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { Link } from "react-router"
import { AvailabilityBadge } from "@/components/availability-badge"
import { ProductVisual } from "@/components/product-visual"
import { Seo } from "@/components/seo"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ApiError, api } from "@/lib/api"
import { categoryLabel } from "@/lib/categories"
import { useCompare } from "@/lib/compare"
import { COMPARE_LIMIT, comparisonSpecRows } from "@/lib/comparison"
import { formatPrice } from "@/lib/format"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

export function ComparePage() {
  const { items, count, remove, clear } = useCompare()
  const { products, stale } = useCurrentProducts(items, remove)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Seo
        title="Compare Products"
        description="Compare the price, condition, availability and specifications of up to three ThinkInRed products side by side."
        noIndex
      />
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-space-grotesk text-xs tracking-[0.25em] text-primary uppercase">Side by side</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Compare products</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {count === 0
              ? "Select 2–3 products to see their specifications side by side."
              : `${count} of ${COMPARE_LIMIT} products selected.`}
          </p>
        </div>
        {count > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link to="/shop">{count < COMPARE_LIMIT ? "Add products" : "Continue shopping"}</Link>
            </Button>
            <Button variant="ghost" onClick={clear}>
              Clear all
            </Button>
          </div>
        )}
      </header>

      {count === 0 || products.length === 0 ? (
        count === 0 ? <EmptyComparison /> : null
      ) : (
        <>
          {stale && (
            <p role="alert" className="mb-6 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
              Some product details couldn’t be refreshed. Showing the saved copies.
            </p>
          )}
          {products.length === 1 && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
            >
              <GitCompareArrowsIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p>Select at least one more product to compare specifications side by side.</p>
            </div>
          )}
          <ComparisonTable products={products} onRemove={remove} />
          <p
            id="comparison-scroll-hint"
            className={cn(
              "mt-2 text-xs text-muted-foreground",
              products.length === 3 ? "min-[992px]:hidden" : "min-[704px]:hidden",
            )}
          >
            Scroll sideways to see every product.
          </p>
        </>
      )}
    </div>
  )
}

/** Revalidate saved snapshots through the same query keys used by product pages. */
function useCurrentProducts(items: Product[], remove: (productId: number) => void) {
  const queries = useQueries({
    queries: items.map((product) => ({
      queryKey: ["products", product.id],
      queryFn: () => api<Product>(`/products/${product.id}`),
      staleTime: 0,
      refetchOnMount: "always" as const,
    })),
  })
  const missingIds = queries.flatMap((query, index) =>
    query.error instanceof ApiError && query.error.status === 404 ? [items[index].id] : [],
  )
  const missingKey = missingIds.join(",")

  useEffect(() => {
    if (!missingKey) return
    missingKey.split(",").map(Number).forEach(remove)
  }, [missingKey, remove])

  const products = items.flatMap((product, index) =>
    missingIds.includes(product.id) ? [] : [queries[index].data ?? product],
  )
  const stale = queries.some(
    (query) => query.isError && !(query.error instanceof ApiError && query.error.status === 404),
  )
  return { products, stale }
}

function EmptyComparison() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <GitCompareArrowsIcon className="size-6" aria-hidden />
      </span>
      <div>
        <h2 className="text-xl font-semibold">Nothing to compare yet</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Use Compare on any product, then select one or two more to see their specs here.
        </p>
      </div>
      <Button asChild>
        <Link to="/shop">Browse the shop</Link>
      </Button>
    </div>
  )
}

function ComparisonTable({ products, onRemove }: { products: Product[]; onRemove: (productId: number) => void }) {
  const specRows = comparisonSpecRows(products)

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table
        aria-label="Product comparison"
        containerProps={{
          role: "region",
          "aria-label": "Product comparison scroll area",
          "aria-describedby": "comparison-scroll-hint",
          tabIndex: 0,
          className: "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        }}
        className={cn("table-fixed", products.length === 3 ? "min-w-[60rem]" : "min-w-[42rem]")}
      >
        <TableCaption className="px-4 text-left [overflow-wrap:anywhere]">
          Missing specifications are shown as —.
        </TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead
              scope="col"
              className="h-auto w-40 bg-muted/30 p-4 align-top whitespace-normal [overflow-wrap:anywhere]"
            >
              Specification
            </TableHead>
            {products.map((product) => (
              <TableHead
                key={product.id}
                scope="col"
                className="h-auto p-4 align-top whitespace-normal [overflow-wrap:anywhere]"
              >
                <div className="flex h-full flex-col gap-3">
                  <Link
                    to={`/products/${product.id}`}
                    className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <ProductVisual
                      category={product.category}
                      imageUrl={product.image_url}
                      alt=""
                      sizes="220px"
                      className="aspect-4/3 rounded-lg border"
                    />
                    <span className="mt-3 block leading-snug font-semibold [overflow-wrap:anywhere]">
                      {product.name}
                    </span>
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${product.name} from comparison`}
                    onClick={() => onRemove(product.id)}
                    className="mt-auto self-start text-muted-foreground"
                  >
                    <XIcon data-icon="inline-start" />
                    Remove
                  </Button>
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <ComparisonRow
            label="Price"
            values={products.map((product) => (
              <span key={product.id} className="font-mono font-semibold [overflow-wrap:anywhere]">
                {formatPrice(product.price, product.currency)}
              </span>
            ))}
          />
          <ComparisonRow label="Category" values={products.map((product) => categoryLabel(product.category))} />
          {specRows.map((row) => (
            <ComparisonRow
              key={row.label}
              label={row.label}
              values={row.values.map((value, index) => (
                <span key={`${row.label}-${index}`} className="font-mono text-xs leading-relaxed [overflow-wrap:anywhere]">
                  {value}
                </span>
              ))}
            />
          ))}
          <ComparisonRow
            label="Availability"
            values={products.map((product) => (
              <AvailabilityBadge key={product.id} product={product} />
            ))}
          />
          <ComparisonRow
            label="Stock quantity"
            values={products.map((product) => (
              <span key={product.id} className="font-mono tabular-nums">
                {product.available_quantity}
              </span>
            ))}
          />
          <ComparisonRow
            label="Seller"
            values={products.map((product) =>
              product.seller ? (
                <Link
                  key={product.id}
                  to={`/sellers/${product.seller.id}`}
                  className="underline-offset-4 hover:underline [overflow-wrap:anywhere]"
                >
                  {product.seller.name}
                </Link>
              ) : (
                "ThinkInRed"
              ),
            )}
          />
        </TableBody>
      </Table>
    </div>
  )
}

function ComparisonRow({ label, values }: { label: string; values: ReactNode[] }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableHead
        scope="row"
        className="h-auto bg-muted/30 p-4 align-top text-xs whitespace-normal text-muted-foreground [overflow-wrap:anywhere]"
      >
        {label}
      </TableHead>
      {values.map((value, index) => (
        <TableCell key={index} className="p-4 align-top text-sm leading-relaxed whitespace-normal [overflow-wrap:anywhere]">
          {value}
        </TableCell>
      ))}
    </TableRow>
  )
}
