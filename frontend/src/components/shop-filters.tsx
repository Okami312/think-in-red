import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CONDITIONS, formatStorage, hasComputerSpecs, KEYBOARD_LAYOUTS } from "@/lib/listing"
import { useModels, type ProductSearch } from "@/lib/products"
import type { FilterKey } from "@/lib/search-params"
import { cn } from "@/lib/utils"

/** New values for some filters; null removes one. */
export type FilterChanges = Partial<Record<FilterKey, string | null>>

const ANY = "any"

const RAM_OPTIONS = [4, 8, 16, 32, 64].map((gb) => ({ value: String(gb), label: `${gb} GB or more` }))
const STORAGE_OPTIONS = [128, 256, 512, 1000, 2000].map((gb) => ({
  value: String(gb),
  label: `${formatStorage(gb)} or more`,
}))
const BATTERY_OPTIONS = [70, 80, 90].map((pct) => ({ value: String(pct), label: `${pct}% or better` }))
const LAYOUT_OPTIONS = KEYBOARD_LAYOUTS.map((l) => ({ value: l.value, label: l.label }))

/**
 * The shop's filter panel. Rendered in the sidebar on wide screens and in a
 * sheet on phones; every change goes straight to the URL via onChange.
 */
export function ShopFilters({ search, onChange }: { search: ProductSearch; onChange: (changes: FilterChanges) => void }) {
  const selected = search.condition ?? []

  function toggleCondition(value: string) {
    const next = selected.includes(value as never) ? selected.filter((c) => c !== value) : [...selected, value]
    onChange({ condition: next.length > 0 ? next.join(",") : null })
  }

  return (
    <div className="flex flex-col gap-7">
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">Condition</legend>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => {
            const on = selected.includes(c.value)
            return (
              <Button
                key={c.value}
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={on}
                title={c.hint}
                className={cn(
                  "rounded-full",
                  on ? "border-primary bg-primary/10 text-foreground hover:bg-primary/15" : "text-muted-foreground",
                )}
                onClick={() => toggleCondition(c.value)}
              >
                {c.label}
              </Button>
            )
          })}
        </div>
      </fieldset>

      <PriceRange min={search.min_price} max={search.max_price} onChange={onChange} />

      {hasComputerSpecs(search.category) && (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-sm font-medium">Specs</legend>
          <ModelFilter category={search.category} value={search.model} onChange={(v) => onChange({ model: v })} />
          <SelectFilter
            label="Memory"
            value={search.min_ram}
            options={RAM_OPTIONS}
            onChange={(v) => onChange({ min_ram: v })}
          />
          <SelectFilter
            label="Storage"
            value={search.min_storage}
            options={STORAGE_OPTIONS}
            onChange={(v) => onChange({ min_storage: v })}
          />
          <SelectFilter
            label="Battery health"
            value={search.min_battery}
            options={BATTERY_OPTIONS}
            onChange={(v) => onChange({ min_battery: v })}
          />
          <SelectFilter
            label="Keyboard layout"
            value={search.keyboard_layout}
            options={LAYOUT_OPTIONS}
            anyLabel="Any layout"
            onChange={(v) => onChange({ keyboard_layout: v })}
          />
        </fieldset>
      )}
    </div>
  )
}

function SelectFilter({
  label,
  value,
  options,
  anyLabel = "Any",
  onChange,
}: {
  label: string
  value: string | number | undefined
  options: { value: string; label: string }[]
  anyLabel?: string
  onChange: (value: string | null) => void
}) {
  const id = useId()
  const current = value === undefined ? ANY : String(value)
  // A value from the URL that isn't a preset (e.g. min_ram=12) still shows.
  const all = options.some((o) => o.value === current) || current === ANY ? options : [...options, { value: current, label: current }]
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Select value={current} onValueChange={(v) => onChange(v === ANY ? null : v)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{anyLabel}</SelectItem>
          {all.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function ModelFilter({
  category,
  value,
  onChange,
}: {
  category: string | undefined
  value: string | undefined
  onChange: (value: string | null) => void
}) {
  const { data: models = [] } = useModels(category)
  return (
    <SelectFilter
      label="Model"
      value={value}
      options={models.map((m) => ({ value: m, label: m }))}
      anyLabel="Any model"
      onChange={onChange}
    />
  )
}

const PRICE = /^\d+(\.\d{1,2})?$/

/** Min/max price, applied on Enter or when the field loses focus (not on every keystroke). */
function PriceRange({
  min,
  max,
  onChange,
}: {
  min: number | undefined
  max: number | undefined
  onChange: (changes: FilterChanges) => void
}) {
  const id = useId()
  const fromUrl = { min: min === undefined ? "" : String(min), max: max === undefined ? "" : String(max) }
  const [draft, setDraft] = useState(fromUrl)
  // Follow the URL when it changes elsewhere (chip removed, Clear all, back button).
  const [seen, setSeen] = useState(fromUrl)
  if (seen.min !== fromUrl.min || seen.max !== fromUrl.max) {
    setSeen(fromUrl)
    setDraft(fromUrl)
  }

  function apply() {
    const clean = (v: string) => (PRICE.test(v.trim()) ? v.trim() : null)
    const next = { min_price: clean(draft.min), max_price: clean(draft.max) }
    if (next.min_price !== (fromUrl.min || null) || next.max_price !== (fromUrl.max || null)) onChange(next)
    else setDraft(fromUrl) // drop anything that wasn't a valid price
  }

  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">Price</legend>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          apply()
        }}
      >
        <Label htmlFor={`${id}-min`} className="sr-only">
          Minimum price
        </Label>
        <Input
          id={`${id}-min`}
          inputMode="decimal"
          placeholder="Min"
          value={draft.min}
          onChange={(e) => setDraft((d) => ({ ...d, min: e.target.value }))}
          onBlur={apply}
        />
        <span className="text-muted-foreground" aria-hidden>
          –
        </span>
        <Label htmlFor={`${id}-max`} className="sr-only">
          Maximum price
        </Label>
        <Input
          id={`${id}-max`}
          inputMode="decimal"
          placeholder="Max"
          value={draft.max}
          onChange={(e) => setDraft((d) => ({ ...d, max: e.target.value }))}
          onBlur={apply}
        />
        {/* Enter submits the form; the button is for mouse and touch users. */}
        <Button type="submit" variant="outline" size="sm" className="shrink-0">
          Go
        </Button>
      </form>
    </fieldset>
  )
}
