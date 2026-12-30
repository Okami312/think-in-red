import { PackageSearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useSearchParams } from "react-router"
import { ErrorState } from "@/components/error-state"
import { Pagination } from "@/components/pagination"
import { Seo } from "@/components/seo"
import { SearchAutocomplete } from "@/components/search-autocomplete"
import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid"
import { ShopFilters, type FilterChanges } from "@/components/shop-filters"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { CATEGORIES } from "@/lib/categories"
import { SEARCH_SORTS, useProductSearch } from "@/lib/products"
import { activeFilters, searchFromParams, type ActiveFilter } from "@/lib/search-params"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 24

export function ShopPage() {
  // Every filter lives in the URL, so results survive reloads and can be shared.
  const [params, setParams] = useSearchParams()
  const search = useMemo(() => searchFromParams(params), [params])
  const { data, isPending, isPlaceholderData, error, refetch } = useProductSearch({ ...search, limit: PAGE_SIZE })
  const category = search.category ?? null
  const current = CATEGORIES.find((c) => c.slug === category)
  const chips = activeFilters(search)
  const resultsRef = useRef<HTMLDivElement>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  /** Applies changes to the URL. Any change except the page itself goes back to page 1. */
  function update(changes: Record<string, string | null>, options?: { replace?: boolean; state?: unknown }) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!("page" in changes)) next.delete("page")
      return next
    }, options)
  }

  function removeChip(chip: ActiveFilter) {
    if (chip.key === "condition") {
      const rest = (search.condition ?? []).filter((c) => c !== chip.value)
      update({ condition: rest.length > 0 ? rest.join(",") : null })
    } else update({ [chip.key]: null })
  }

  function clearFilters() {
    update(Object.fromEntries(chips.map((c) => [c.key, null])))
  }

  // ── Search box. It keeps its own state: URL updates are async, so binding the
  // input straight to the URL drops keystrokes. The URL is synced after a pause.
  const urlSearch = params.get("q") ?? ""
  const location = useLocation()
  const [text, setText] = useState(urlSearch)

  function commitSearch(value: string) {
    const query = value.trim()
    setText(query)
    update({ q: query || null })
  }

  useEffect(() => {
    if (text === urlSearch) return
    const timer = setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (text) next.set("q", text)
          else next.delete("q")
          next.delete("page") // new search, new results: start at page 1
          return next
        },
        { replace: true, state: { fromSearchBox: true } },
      )
    }, 250)
    return () => clearTimeout(timer)
  }, [text, urlSearch, setParams])

  // Follow URL changes that didn't come from the box (links, back button).
  // (Adjusting state during render, as React recommends over an effect.)
  const fromSearchBox = (location.state as { fromSearchBox?: boolean } | null)?.fromSearchBox
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch)
  if (urlSearch !== seenUrlSearch) {
    setSeenUrlSearch(urlSearch)
    if (!fromSearchBox) setText(urlSearch)
  }

  // ── Pagination
  const page = search.page ?? 1
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  function hrefFor(p: number) {
    const next = new URLSearchParams(params)
    if (p > 1) next.set("page", String(p))
    else next.delete("page")
    const query = next.toString()
    return query ? `/shop?${query}` : "/shop"
  }
  function scrollToResults() {
    const el = resultsRef.current
    if (!el) return
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: -96 })
    else el.scrollIntoView?.({ block: "start" })
  }

  const filters = <ShopFilters search={search} onChange={(changes: FilterChanges) => update(changes)} />
  const headingLabel = current?.label ?? "Shop All"

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-8">
      <Seo
        title={headingLabel}
        description={
          current
            ? `${current.blurb}. Browse pre-owned ${current.label.toLowerCase()} from the store and independent sellers.`
            : "Browse pre-owned ThinkPads from the store and independent sellers."
        }
      />
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
            {headingLabel}
          </h1>
          {current && (
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">{current.blurb}</p>
          )}
        </div>
        {data && !error && !isPending && (
          <p className="font-mono text-xs whitespace-nowrap text-muted-foreground" aria-live="polite">
            {data.total} product{data.total === 1 ? "" : "s"}
            {pages > 1 && ` · page ${page} of ${pages}`}
          </p>
        )}
      </header>

      <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24">{filters}</div>
        </aside>

        <div ref={resultsRef} className="min-w-0 scroll-mt-24">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchAutocomplete search={search} value={text} onValueChange={setText} onCommit={commitSearch} />
            <div className="flex gap-2">
              <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="flex-1 lg:hidden">
                    <SlidersHorizontalIcon data-icon="inline-start" />
                    Filters
                    {chips.length > 0 && (
                      <span className="rounded-full bg-primary px-1.5 font-mono text-[0.7rem] text-primary-foreground tabular-nums">
                        {chips.length}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Filters</SheetTitle>
                    <SheetDescription>Results update as you choose.</SheetDescription>
                  </SheetHeader>
                  <div className="px-4 pb-6">{filters}</div>
                </SheetContent>
              </Sheet>
              <Select
                value={search.sort ?? "featured"}
                onValueChange={(v) => update({ sort: v === "featured" ? null : v })}
              >
                <SelectTrigger className="flex-1 sm:w-48 sm:flex-none" aria-label="Sort by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEARCH_SORTS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {chips.map((chip) => (
                <Button
                  key={`${chip.key}-${chip.value ?? ""}`}
                  variant="secondary"
                  size="sm"
                  className="h-7 rounded-full pr-2 font-normal"
                  aria-label={`Remove filter: ${chip.label}`}
                  onClick={() => removeChip(chip)}
                >
                  {chip.label}
                  <XIcon className="size-3.5" aria-hidden />
                </Button>
              ))}
              <Button variant="link" size="sm" className="h-7 px-1 text-muted-foreground" onClick={clearFilters}>
                Clear all
              </Button>
            </div>
          )}

          {error ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : isPending ? (
            <ProductGridSkeleton className="sm:grid-cols-2 xl:grid-cols-3" count={6} />
          ) : data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
              <PackageSearchIcon className="size-10 stroke-[1.25] text-muted-foreground" />
              <div>
                <p className="font-medium">No matches</p>
                <p className="text-sm text-muted-foreground">Try a different search, category or filter.</p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/shop">Clear Filters</Link>
              </Button>
            </div>
          ) : (
            // Dimmed while the next results load; the previous ones stay in place.
            <div aria-busy={isPlaceholderData} className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
              {/* keyed by category: switching category replays the entrance; typing doesn't */}
              {/* The first row is what's on screen at load. */}
              <ProductGrid
                key={category ?? "all"}
                products={data.items}
                priorityCount={3}
                className="sm:grid-cols-2 xl:grid-cols-3"
              />
              <Pagination page={page} pages={pages} hrefFor={hrefFor} onNavigate={scrollToResults} className="mt-10" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
