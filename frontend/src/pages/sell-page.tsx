import { LayoutDashboardIcon, PackageIcon, PencilIcon, PlusIcon, StoreIcon, Trash2Icon } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { AvailabilityBadge } from "@/components/availability-badge"
import { DeleteProductDialog } from "@/components/delete-product-dialog"
import { ErrorState } from "@/components/error-state"
import { ProductFormDialog } from "@/components/product-form-dialog"
import { ProductVisual } from "@/components/product-visual"
import { Seo } from "@/components/seo"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import { categoryLabel } from "@/lib/categories"
import { formatPrice } from "@/lib/format"
import { useMyProducts } from "@/lib/products"
import type { Product } from "@/lib/types"

const SELL_REASON = "Sign in or create a free account to sell your gear."

/** /sell — a user's own listings. Guests are asked to sign in; admins are pointed to the admin panel. */
export function SellPage() {
  const auth = useAuth()
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Seo
        title="Sell Your Gear"
        description="List pre-owned ThinkPads, ThinkCentre desktops, monitors and accessories on ThinkInRed."
        noIndex
      />
      {!auth.account ? <SignInToSell /> : auth.isAdmin ? <AdminNotice /> : <MyListings />}
    </div>
  )
}

function SignInToSell() {
  const { open } = useAuthDialog()
  const [params] = useSearchParams()
  const wantsNew = params.get("new") === "1"
  useEffect(() => open({ reason: SELL_REASON, mode: wantsNew ? "register" : "signin" }), [open, wantsNew])

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <StoreIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Sell your gear</h1>
      <p className="text-muted-foreground">
        List a laptop, monitor or anything else in a couple of minutes. You need an account so buyers know who's selling.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => open({ reason: SELL_REASON })}>Sign In</Button>
        <Button variant="outline" onClick={() => open({ mode: "register", reason: SELL_REASON })}>
          Create Account
        </Button>
      </div>
    </div>
  )
}

function AdminNotice() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">You're signed in as an admin</h1>
      <p className="text-muted-foreground">Store products, and every user's listing, are managed in the admin panel.</p>
      <Button asChild>
        <Link to="/admin">
          <LayoutDashboardIcon data-icon="inline-start" />
          Open Admin Panel
        </Link>
      </Button>
    </div>
  )
}

function MyListings() {
  const { data: listings, isPending, error, refetch } = useMyProducts()
  const [params, setParams] = useSearchParams()
  // "Sell an Item" links here with ?new=1 to open the form straight away.
  const [formOpen, setFormOpen] = useState(() => params.get("new") === "1")
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  // Drop the flag so a reload doesn't reopen the form.
  useEffect(() => {
    if (params.get("new") !== "1") return
    setParams((p) => {
      p.delete("new")
      return p
    }, { replace: true })
  }, [params, setParams])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Listings</h1>
          <p className="text-sm text-muted-foreground">Items you're selling. They appear in the shop under your name.</p>
        </div>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          New Listing
        </Button>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <ul className="divide-y rounded-xl border">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="flex items-center gap-3 p-3">
              <Skeleton className="h-12 w-16 rounded-md" />
              <Skeleton className="h-4 w-48" />
            </li>
          ))}
        </ul>
      ) : listings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center text-muted-foreground">
          <PackageIcon className="size-8 stroke-[1.25]" />
          <p className="text-sm">You haven't listed anything yet.</p>
          <Button size="sm" onClick={openCreate}>
            <PlusIcon data-icon="inline-start" />
            List Your First Item
          </Button>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {listings.map((p) => (
            <li key={p.id} className="flex items-center gap-3 p-3">
              <ProductVisual category={p.category} imageUrl={p.image_url} sizes="64px" className="h-12 w-16 shrink-0 rounded-md border" artClassName="w-4/5" />
              <div className="min-w-0 flex-1">
                <Link to={`/products/${p.id}`} className="block truncate font-medium hover:underline">
                  {p.name}
                </Link>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>{categoryLabel(p.category)}</span>
                  <span aria-hidden>·</span>
                  <span className="font-mono tabular-nums">{formatPrice(p.price, p.currency)}</span>
                  <span aria-hidden>·</span>
                  <span className="tabular-nums">{p.available_quantity} in stock</span>
                </p>
              </div>
              <div className="hidden sm:block">
                <AvailabilityBadge product={p} />
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`} onClick={() => { setEditing(p); setFormOpen(true) }}>
                <PencilIcon />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} asSeller />
      <DeleteProductDialog product={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  )
}
