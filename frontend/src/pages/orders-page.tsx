import { LockIcon, PackageOpenIcon } from "lucide-react"
import { useMemo, useSyncExternalStore } from "react"
import { Link } from "react-router"
import { Seo } from "@/components/seo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import { formatDate, formatPrice } from "@/lib/format"
import {
  accountKeyFor,
  getOrdersSnapshot,
  ordersForAccount,
  subscribeToOrders,
  type Order,
} from "@/lib/orders"

const SIGN_IN_REASON = "Sign in or create an account to view your order history."

export function OrdersPage() {
  const { account } = useAuth()
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <Seo
        title="Order History"
        description="Mock ThinkInRed orders placed by your account in this browser."
        noIndex
      />
      {account ? <OrdersContents accountKey={accountKeyFor(account)} /> : <SignInGate />}
    </div>
  )
}

function OrdersContents({ accountKey }: { accountKey: string }) {
  // External-store binding: refreshes on account switches, cross-tab storage events and
  // same-tab order placement, without setState-in-effect.
  const stored = useSyncExternalStore(subscribeToOrders, getOrdersSnapshot)
  const orders = useMemo(() => ordersForAccount(stored, accountKey), [stored, accountKey])
  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-space-grotesk text-xs tracking-[0.25em] text-primary uppercase">Your account</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Order history</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {orders.length === 0
              ? "Mock orders placed while you’re signed in will appear here."
              : `${orders.length} mock order${orders.length === 1 ? "" : "s"} · newest first`}
          </p>
        </div>
        {orders.length > 0 && (
          <Button variant="outline" asChild>
            <Link to="/shop">Continue shopping</Link>
          </Button>
        )}
      </header>

      {orders.length === 0 ? (
        <EmptyOrders />
      ) : (
        <>
          <p className="mb-6 rounded-xl border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Demo only — these orders are stored in this browser and shown only to the account that placed them. No real
            payment was processed.
          </p>
          <div className="space-y-6">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </>
      )}
    </>
  )
}

function SignInGate() {
  const { open } = useAuthDialog()
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <LockIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Sign in to view your orders</h1>
      <p className="text-muted-foreground">Order history is separate for each account on this browser.</p>
      <div className="flex gap-2">
        <Button onClick={() => open({ reason: SIGN_IN_REASON })}>Sign In</Button>
        <Button variant="outline" onClick={() => open({ mode: "register", reason: SIGN_IN_REASON })}>
          Create Account
        </Button>
      </div>
      <Link to="/shop" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to the shop
      </Link>
    </div>
  )
}

function EmptyOrders() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <PackageOpenIcon className="size-6" aria-hidden />
      </span>
      <div>
        <h2 className="text-xl font-semibold">No orders yet</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Place a mock order through checkout and it will appear here for this account.
        </p>
      </div>
      <Button asChild>
        <Link to="/shop">Browse the shop</Link>
      </Button>
    </div>
  )
}

function OrderCard({ order }: { order: Order }) {
  const itemCount = order.items.reduce((count, item) => count + item.quantity, 0)
  return (
    <article aria-label={`Order ${order.id}`} className="overflow-hidden rounded-xl border bg-card shadow-(--shadow-card)">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 p-4">
        <div>
          <h2 className="font-mono text-sm font-semibold">{order.id}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
          <Badge variant="outline">Mock order</Badge>
        </div>
      </header>

      <ul className="divide-y px-4">
        {order.items.map((item) => (
          <li key={item.productId} className="flex items-start justify-between gap-4 py-4 text-sm">
            <div className="min-w-0">
              <Link
                to={`/products/${item.productId}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {item.name}
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">
                Qty {item.quantity} × {formatPrice(item.price, item.currency)}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-medium tabular-nums">
              {formatPrice(item.price * item.quantity, item.currency)}
            </span>
          </li>
        ))}
      </ul>

      <div className="grid gap-5 border-t p-4 text-sm sm:grid-cols-2">
        <section>
          <h3 className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Shipping address</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            {order.name}
            <br />
            {order.address.line1}
            <br />
            {order.address.postalCode} {order.address.city}, {order.address.country}
          </p>
        </section>
        <section>
          <h3 className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Payment</h3>
          <p className="mt-2 font-mono text-xs text-muted-foreground">Mock card •••• {order.cardLast4}</p>
          <p className="mt-1 text-xs text-muted-foreground">No real payment was processed.</p>
        </section>
      </div>

      <div className="space-y-4 border-t bg-muted/20 p-4">
        {order.totals.map((total) => (
          <div key={total.currency} className="ml-auto max-w-xs">
            {order.totals.length > 1 && (
              <p className="mb-1 font-mono text-xs text-muted-foreground">{total.currency}</p>
            )}
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(total.subtotal, total.currency)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd className="tabular-nums">
                  {total.shipping === 0 ? "Free" : formatPrice(total.shipping, total.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t pt-2 font-medium">
                <dt>Total</dt>
                <dd className="font-mono tabular-nums">{formatPrice(total.total, total.currency)}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </article>
  )
}
