import { LockIcon, PackageOpenIcon } from "lucide-react"
import { useMemo, useSyncExternalStore } from "react"
import { Link } from "react-router"
import { OrderReceipt } from "@/components/order-receipt"
import { Seo } from "@/components/seo"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import {
  accountKeyFor,
  getOrdersSnapshot,
  ordersForAccount,
  subscribeToOrders,
} from "@/lib/orders"

const SIGN_IN_REASON = "Sign in or create an account to view your order history."

export function OrdersPage() {
  const { account } = useAuth()
  return (
    // Exactly two receipts wide (24rem each, 2rem apart, plus the side padding)
    <div className="mx-auto max-w-[52rem] px-4 py-8 sm:py-12">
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
            Demo only — these orders are stored in this browser and shown only to the account that placed them.
          </p>
          <div className="grid grid-cols-1 items-start justify-center gap-8 sm:grid-cols-[repeat(auto-fit,24rem)]">
            {orders.map((order) => (
              <OrderReceipt key={order.id} order={order} />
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
