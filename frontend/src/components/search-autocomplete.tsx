import { Loader2Icon, SearchIcon } from "lucide-react"
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { ProductVisual } from "@/components/product-visual"
import { Input } from "@/components/ui/input"
import { categoryLabel } from "@/lib/categories"
import { formatPrice } from "@/lib/format"
import { conditionLabel } from "@/lib/listing"
import { useProductSearch, type ProductSearch } from "@/lib/products"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const MIN_QUERY = 2
const SUGGESTION_LIMIT = 6

function useDebouncedValue(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

function optionId(listboxId: string, index: number) {
  return `${listboxId}-option-${index}`
}

export function SearchAutocomplete({
  search,
  value,
  onValueChange,
  onCommit,
}: {
  search: ProductSearch
  value: string
  onValueChange: (value: string) => void
  /** Commit immediately on suggestion selection or Enter, rather than waiting for the URL debounce. */
  onCommit: (value: string) => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const listboxId = `${id}-suggestions`
  const query = value.trim()
  const debouncedQuery = useDebouncedValue(query, 200)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const suggestionSearch = useMemo(
    () => ({ ...search, q: debouncedQuery || undefined, page: undefined, limit: SUGGESTION_LIMIT }),
    [search, debouncedQuery],
  )
  const enabled = open && query === debouncedQuery && query.length >= MIN_QUERY
  const { data, isPending, isPlaceholderData, isError } = useProductSearch(suggestionSearch, { enabled })

  const show = open && query.length >= MIN_QUERY
  const suggestions = query === debouncedQuery && !isPlaceholderData ? (data?.items ?? []) : []
  const waiting = query !== debouncedQuery || isPending || isPlaceholderData
  const active = activeIndex >= 0 && activeIndex < suggestions.length ? activeIndex : -1

  useEffect(() => {
    if (!show) return
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutsidePress)
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress)
  }, [show])

  useEffect(() => {
    if (!show || active < 0) return
    document.getElementById(optionId(listboxId, active))?.scrollIntoView({ block: "nearest" })
  }, [active, listboxId, show])

  function choose(product: Product) {
    onCommit(product.name)
    setOpen(false)
    setActiveIndex(-1)
  }

  function commit() {
    if (!query) return
    onCommit(query)
    setOpen(false)
    setActiveIndex(-1)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault()
      setOpen(false)
      setActiveIndex(-1)
      return
    }

    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && query.length >= MIN_QUERY) {
      event.preventDefault()
      if (!show) {
        setOpen(true)
        setActiveIndex(suggestions.length > 0 ? 0 : -1)
        return
      }
      if (suggestions.length === 0) return
      setActiveIndex((current) => {
        const valid = current >= 0 && current < suggestions.length ? current : -1
        if (event.key === "ArrowDown") return (valid + 1) % suggestions.length
        return valid <= 0 ? suggestions.length - 1 : valid - 1
      })
      return
    }

    if (event.key === "Enter") {
      if (show && active >= 0) {
        event.preventDefault()
        choose(suggestions[active])
      } else if (query) {
        event.preventDefault()
        commit()
      }
      return
    }

    if (event.key === "Tab") setOpen(false)
  }

  return (
    <div
      ref={rootRef}
      className="relative flex-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value)
          setOpen(event.target.value.trim().length >= MIN_QUERY)
          setActiveIndex(-1)
        }}
        onFocus={() => setOpen(query.length >= MIN_QUERY)}
        onKeyDown={handleKeyDown}
        type="search"
        name="q"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder="Search models, CPUs or specs…"
        aria-label="Search products"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={show}
        aria-controls={listboxId}
        aria-activedescendant={show && active >= 0 ? optionId(listboxId, active) : undefined}
        className="pr-8 pl-8"
      />
      {show && waiting && !isError && (
        <Loader2Icon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground motion-reduce:animate-none" />
      )}

      {show && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Product suggestions"
          aria-busy={waiting}
          className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-xl"
        >
          {isError ? (
            <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
              Suggestions couldn’t be loaded. You can still press Enter to search.
            </p>
          ) : waiting ? (
            <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
              Searching for “{query}”…
            </p>
          ) : suggestions.length === 0 ? (
            <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
              No products found for “{query}”. Press Enter to search.
            </p>
          ) : (
            <>
              {suggestions.map((product, index) => (
                <button
                  key={product.id}
                  id={optionId(listboxId, index)}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={active === index}
                  onPointerDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(product)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors",
                    active === index ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                  )}
                >
                  <ProductVisual
                    category={product.category}
                    imageUrl={product.image_url}
                    alt=""
                    sizes="40px"
                    className="size-10 shrink-0 rounded-md"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{product.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {categoryLabel(product.category)} · {conditionLabel(product.condition)}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs whitespace-nowrap tabular-nums">
                    {formatPrice(product.price, product.currency)}
                  </span>
                </button>
              ))}
              <div role="presentation" className="mt-1 hidden border-t px-2 py-1.5 text-xs text-muted-foreground sm:block">
                {active >= 0 ? "Enter to select · Esc to close" : "Enter to search all · Esc to close"}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
