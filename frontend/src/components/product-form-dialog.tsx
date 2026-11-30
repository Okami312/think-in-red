import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowDownIcon, ArrowUpIcon, Loader2Icon, PlusIcon, XIcon } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { DatePicker } from "@/components/date-picker"
import { PhotoManager } from "@/components/photo-manager"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { CATEGORIES, CATEGORY_SLUGS, isCategory } from "@/lib/categories"
import { CONDITION_VALUES, CONDITIONS, hasComputerSpecs, isCondition, KEYBOARD_LAYOUTS } from "@/lib/listing"
import { errorMessage } from "@/lib/errors"
import { IMAGE_URL, MAX_PHOTOS, productPhotos } from "@/lib/images"
import { useCreateProduct, useUpdateProduct } from "@/lib/products"
import type { Product, ProductInput } from "@/lib/types"

const CURRENCIES = ["EUR", "USD", "GBP", "RON", "CHF"]

/** An optional whole number in a range, typed into a text field ("" = not given). */
const optionalInt = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), message)

const toNumber = (v: string) => (v.trim() === "" ? null : Number(v))

// Text inputs hold strings; they're converted to the API's types on submit.
// Rules mirror the backend DTOs.
const schema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    category: z.enum(CATEGORY_SLUGS, { error: "Pick a category" }),
    description: z.string().trim().min(1, "Description is required"),
    price: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a price like 19.99 (max 2 decimals)"),
    currency: z.string().min(1, "Pick a currency").max(10),
    available_quantity: z.string().trim().regex(/^\d+$/, "Enter a whole number, 0 or more"),
    condition: z.enum(CONDITION_VALUES, { error: "Pick a condition" }),
    // Computer specs: all optional. Only sent for laptops and desktops.
    model: z.string().trim().max(100),
    cpu: z.string().trim().max(100),
    ram_gb: optionalInt(1, 1024, "Enter a whole number of GB, like 16"),
    storage_gb: optionalInt(1, 100000, "Enter a whole number of GB, like 512 (1 TB = 1000)"),
    screen_inches: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{1,2}(\.\d)?$/.test(v) && Number(v) >= 5 && Number(v) <= 40), "Enter a size like 14 or 12.5"),
    battery_health: optionalInt(0, 100, "Enter a percentage from 0 to 100"),
    keyboard_layout: z.string(),
    sold_from: z.string(),
    sold_to: z.string(),
    featured: z.boolean(),
    /** Cover first, then the gallery. Split into image_url + gallery on submit. */
    photos: z
      .array(z.string().max(2048).regex(IMAGE_URL, "Use an http(s):// URL or a path like /products/x.jpg"))
      .max(MAX_PHOTOS, `At most ${MAX_PHOTOS} photos`),
    specs: z
      .array(
        z.object({
          label: z.string().trim().min(1, "Label required").max(60),
          value: z.string().trim().min(1, "Value required").max(200),
        }),
      )
      .max(30, "At most 30 spec rows"),
  })
  .refine((v) => !v.sold_from || !v.sold_to || v.sold_to >= v.sold_from, {
    path: ["sold_to"],
    message: "End date can't be before the start date",
  })

type FormValues = z.input<typeof schema>

function toFormValues(product?: Product | null): FormValues {
  return {
    name: product?.name ?? "",
    category: product && isCategory(product.category) ? product.category : "laptops",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    currency: product?.currency ?? "EUR",
    available_quantity: product ? String(product.available_quantity) : "",
    // New listings start without a condition, so sellers choose one on purpose.
    condition: product && isCondition(product.condition) ? product.condition : ("" as FormValues["condition"]),
    model: product?.model ?? "",
    cpu: product?.cpu ?? "",
    ram_gb: product?.ram_gb != null ? String(product.ram_gb) : "",
    storage_gb: product?.storage_gb != null ? String(product.storage_gb) : "",
    screen_inches: product?.screen_inches != null ? String(product.screen_inches) : "",
    battery_health: product?.battery_health != null ? String(product.battery_health) : "",
    keyboard_layout: product?.keyboard_layout ?? "",
    sold_from: product?.sold_from ?? "",
    sold_to: product?.sold_to ?? "",
    featured: product?.featured ?? false,
    photos: product ? productPhotos(product) : [],
    specs: product?.specs ?? [],
  }
}

function toInput(v: FormValues): ProductInput {
  // Accessories have no computer specs; clear any typed before the category changed.
  const specs = hasComputerSpecs(v.category)
  return {
    condition: v.condition,
    model: specs ? v.model.trim() || null : null,
    cpu: specs ? v.cpu.trim() || null : null,
    ram_gb: specs ? toNumber(v.ram_gb) : null,
    storage_gb: specs ? toNumber(v.storage_gb) : null,
    screen_inches: specs ? toNumber(v.screen_inches) : null,
    battery_health: specs ? toNumber(v.battery_health) : null,
    keyboard_layout: specs && v.keyboard_layout ? (v.keyboard_layout as ProductInput["keyboard_layout"]) : null,
    name: v.name.trim(),
    category: v.category,
    description: v.description.trim(),
    price: Number(v.price),
    currency: v.currency,
    available_quantity: Number(v.available_quantity),
    sold_from: v.sold_from || null,
    sold_to: v.sold_to || null,
    image_url: v.photos[0] ?? null,
    featured: v.featured,
    gallery: v.photos.slice(1),
    specs: v.specs.map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
  }
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  asSeller = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Product to edit; omit to create a new one. */
  product?: Product | null
  /** A user listing their own item: no "Featured" switch (only admins can feature). */
  asSeller?: boolean
}) {
  const isEdit = Boolean(product)
  const create = useCreateProduct()
  const update = useUpdateProduct()
  const [uploading, setUploading] = useState(false)
  const onUploadingChange = useCallback((u: boolean) => setUploading(u), [])
  const saving = create.isPending || update.isPending
  const pending = saving || uploading

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(product),
  })
  const specs = useFieldArray({ control: form.control, name: "specs" })

  // Reset whenever the dialog opens for a (possibly different) product.
  useEffect(() => {
    if (open) form.reset(toFormValues(product))
  }, [open, product, form])

  const currencies =
    product && !CURRENCIES.includes(product.currency) ? [...CURRENCIES, product.currency] : CURRENCIES
  const previewCategory = useWatch({ control: form.control, name: "category" })
  const showSpecs = hasComputerSpecs(previewCategory)

  async function onSubmit(values: FormValues) {
    const input = toInput(values)
    try {
      if (product) {
        await update.mutateAsync({ id: product.id, input })
        toast.success(`Saved ${input.name}`)
      } else {
        await create.mutateAsync(input)
        toast.success(`Created ${input.name}`)
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error, "Something went wrong"))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? (asSeller ? "Edit Listing" : "Edit Product") : asSeller ? "New Listing" : "New Product"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Changes show up in the store right away."
              : asSeller
                ? "List an item for sale. It appears in the shop under your name right away."
                : "Add a product to the store."}
          </DialogDescription>
        </DialogHeader>

        <form id="product-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
              <Controller
                name="name"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-name">Name</FieldLabel>
                    <Input id="p-name" placeholder="ThinkPad X1 Carbon Gen 8…" aria-invalid={fieldState.invalid} {...field} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="category"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-category">Category</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="p-category" className="w-full" aria-invalid={fieldState.invalid}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((c) => (
                          <SelectItem key={c.slug} value={c.slug}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <Controller
              name="condition"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="p-condition">Condition</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="p-condition" className="w-full sm:w-1/2" aria-invalid={fieldState.invalid}>
                      <SelectValue placeholder="Choose a condition…" />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label} <span className="text-muted-foreground">· {c.hint}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="p-description">Description</FieldLabel>
                  <Textarea id="p-description" rows={6} placeholder="What’s in the box, how it’s been used, any marks or known flaws…" aria-invalid={fieldState.invalid} {...field} />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {showSpecs && (
              <FieldSet>
                <FieldLegend variant="label">Computer specs</FieldLegend>
                <FieldDescription>Optional, but buyers filter by these. Leave out what you don’t know.</FieldDescription>
                <div className="grid gap-4 sm:grid-cols-2">
                <Controller
                  name="model"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-model">Model</FieldLabel>
                      <Input id="p-model" placeholder="T480, X1 Carbon Gen 8…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <Controller
                  name="cpu"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-cpu">Processor</FieldLabel>
                      <Input id="p-cpu" placeholder="Intel Core i5-8350U…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <Controller
                  name="ram_gb"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-ram">Memory (GB)</FieldLabel>
                      <Input id="p-ram" inputMode="numeric" placeholder="16…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <Controller
                  name="storage_gb"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-storage">Storage (GB)</FieldLabel>
                      <Input id="p-storage" inputMode="numeric" placeholder="512…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <Controller
                  name="screen_inches"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-screen">Screen (inches)</FieldLabel>
                      <Input id="p-screen" inputMode="decimal" placeholder="14…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <Controller
                  name="battery_health"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="p-battery">Battery health (%)</FieldLabel>
                      <Input id="p-battery" inputMode="numeric" placeholder="85…" aria-invalid={fieldState.invalid} {...field} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                  <Controller
                    name="keyboard_layout"
                    control={form.control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="p-layout">Keyboard layout</FieldLabel>
                        <Select value={field.value || "unknown"} onValueChange={(v) => field.onChange(v === "unknown" ? "" : v)}>
                          <SelectTrigger id="p-layout" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unknown">Not specified</SelectItem>
                            {KEYBOARD_LAYOUTS.map((l) => (
                              <SelectItem key={l.value} value={l.value}>
                                {l.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                </div>
              </FieldSet>
            )}

            <div className="grid gap-4 sm:grid-cols-[1fr_7rem_1fr]">
              <Controller
                name="price"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-price">Price</FieldLabel>
                    <Input id="p-price" inputMode="decimal" placeholder="0.00" aria-invalid={fieldState.invalid} {...field} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="currency"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-currency">Currency</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="p-currency" className="w-full" aria-invalid={fieldState.invalid}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="available_quantity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-qty">In stock</FieldLabel>
                    <Input id="p-qty" inputMode="numeric" placeholder="0" aria-invalid={fieldState.invalid} {...field} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="sold_from"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-from">On sale from</FieldLabel>
                    <DatePicker id="p-from" value={field.value} onChange={field.onChange} placeholder="Anytime" invalid={fieldState.invalid} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="sold_to"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="p-to">On sale until</FieldLabel>
                    <DatePicker id="p-to" value={field.value} onChange={field.onChange} placeholder="No end date" invalid={fieldState.invalid} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <Controller
              name="photos"
              control={form.control}
              render={({ field, fieldState }) => (
                <FieldSet data-invalid={fieldState.invalid}>
                  <FieldLegend variant="label">Photos</FieldLegend>
                  <FieldDescription>
                    Up to {MAX_PHOTOS}. The first photo is the cover, shown in the shop; all of them appear on the product page.
                  </FieldDescription>
                  <PhotoManager value={field.value} onChange={field.onChange} category={previewCategory} onUploadingChange={onUploadingChange} />
                  {fieldState.invalid && (
                    // Array fields report errors on the array, its root, or individual items.
                    <FieldError errors={[{ message: fieldState.error?.message ?? fieldState.error?.root?.message ?? "One of the photo URLs isn’t valid" }]} />
                  )}
                </FieldSet>
              )}
            />

            {!asSeller && <Controller
              name="featured"
              control={form.control}
              render={({ field }) => (
                <Field orientation="horizontal" className="rounded-lg border p-3">
                  <div className="flex flex-1 flex-col gap-0.5">
                    <FieldLabel htmlFor="p-featured">Featured</FieldLabel>
                    <FieldDescription>Show on the home page.</FieldDescription>
                  </div>
                  <Switch id="p-featured" checked={field.value} onCheckedChange={field.onChange} />
                </Field>
              )}
            />}

            <FieldSet>
              <FieldLegend variant="label">More specifications</FieldLegend>
              {specs.fields.length === 0 && (
                <FieldDescription>Anything else worth knowing — add rows like “Graphics” → “NVIDIA Quadro K1000M”.</FieldDescription>
              )}
              <div className="space-y-2">
                {specs.fields.map((row, i) => (
                  <div key={row.id} className="flex items-start gap-2">
                    <Controller
                      name={`specs.${i}.label`}
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid} className="w-36 shrink-0 gap-1 sm:w-44">
                          <Input placeholder="e.g. Graphics…" aria-label={`Spec ${i + 1} label`} aria-invalid={fieldState.invalid} {...field} />
                          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                      )}
                    />
                    <Controller
                      name={`specs.${i}.value`}
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid} className="flex-1 gap-1">
                          <Input placeholder="e.g. NVIDIA Quadro K1000M…" aria-label={`Spec ${i + 1} value`} aria-invalid={fieldState.invalid} {...field} />
                          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                      )}
                    />
                    <div className="flex">
                      <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => specs.move(i, i - 1)}>
                        <ArrowUpIcon />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === specs.fields.length - 1} onClick={() => specs.move(i, i + 1)}>
                        <ArrowDownIcon />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove spec ${i + 1}`} onClick={() => specs.remove(i)}>
                        <XIcon />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={specs.fields.length >= 30}
                onClick={() => specs.append({ label: "", value: "" })}
              >
                <PlusIcon data-icon="inline-start" />
                Add Spec
              </Button>
            </FieldSet>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" disabled={pending}>
            {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
            {uploading ? "Uploading photos…" : saving ? "Saving…" : isEdit ? "Save Changes" : asSeller ? "Publish Listing" : "Create Product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
