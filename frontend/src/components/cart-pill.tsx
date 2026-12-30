import { ChevronUpIcon, ShoppingCartIcon } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { Dialog } from "radix-ui"
import { Activity, lazy, Suspense, useState } from "react"
import { useLocation, useNavigate } from "react-router"
import { toast } from "sonner"
import { useRequireAccount } from "@/lib/auth-dialog"
import { useCart } from "@/lib/cart"
import { formatPrice } from "@/lib/format"
import { totalsFor } from "@/lib/orders"
import { cn } from "@/lib/utils"

const CheckoutPage = lazy(() => import("@/pages/checkout-page").then((m) => ({ default: m.CheckoutPage })))

// The pill at the bottom and the top bar of the open checkout are the same shape, so one turns
// into the other. The .checkout-panel animation (index.css) repeats this size and place.
const PILL =
  "dark left-4 flex h-14 w-[calc(100%-2rem)] items-center gap-3 rounded-full border border-white/10 bg-secondary pr-5 pl-2 text-left text-foreground shadow-lg shadow-black/30 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

// Same pace as .checkout-panel: the softer curve of phone sheets, as the way up is long.
const UNFOLD = { duration: 0.5, ease: [0.32, 0.72, 0, 1] } as const

/** How much is in the cart and what it costs, for phones. Tapping it unfolds the checkout. */
export function CartPill({ visible }: { visible: boolean }) {
  const cart = useCart()
  const location = useLocation()
  const navigate = useNavigate()
  const requireAccount = useRequireAccount()
  // The checkout waits behind the pill, rendered but hidden: it is ready at the first tap, and
  // folding it away again doesn't lose what was typed.
  const [panel, setPanel] = useState<"visible" | "hidden">("hidden")
  // Kept in the history entry, so the phone's Back button folds the checkout instead of leaving the page.
  const requested = (location.state as { checkout?: boolean } | null)?.checkout === true
  // Placing the order empties the cart, and the pill goes with it, but the receipt has to stay.
  const open = requested && (visible || panel === "visible")
  if (open && panel === "hidden") setPanel("visible")

  const totals = totalsFor(cart.items)
  const content = (
    <>
      {cart.count > 0 ? (
        <>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <ShoppingCartIcon className="size-4.5" aria-hidden />
          </span>
          <span className="sr-only">{open ? "Close checkout" : "Check out"}</span>
          <span key={cart.count} className="animate-enter font-medium">
            {cart.count} {cart.count === 1 ? "item" : "items"}
          </span>
          <span className="ml-auto text-right leading-tight">
            {totals.map((t) => (
              <span key={t.currency} className="block font-semibold tabular-nums">
                {formatPrice(t.total, t.currency)}
              </span>
            ))}
            {totals.some((t) => t.shipping > 0) && (
              <span className="block text-xs text-muted-foreground">incl. shipping</span>
            )}
          </span>
        </>
      ) : (
        <span className="mr-auto pl-3 font-medium">Close</span>
      )}
      <motion.span
        aria-hidden
        className="shrink-0"
        initial={false}
        animate={{ rotate: open ? 180 : 0 }}
        transition={UNFOLD}
      >
        <ChevronUpIcon className="size-5" />
      </motion.span>
    </>
  )

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) navigate(-1)
        else
          requireAccount(() => {
            toast.dismiss() // "Added … to cart" would cover the top bar
            navigate(location, { state: { checkout: true } })
          }, "Sign in or create an account to check out.")
      }}
    >
      <AnimatePresence initial={false}>
        {visible && (
          <Dialog.Trigger key="pill" asChild>
            <motion.button
              className={cn(PILL, "fixed bottom-4 z-40 transition-[scale] duration-150 active:scale-[0.98]")}
              initial={{ y: 96 }}
              animate={{ y: 0 }}
              exit={{ y: 96 }}
              transition={UNFOLD}
            >
              {content}
            </motion.button>
          </Dialog.Trigger>
        )}
      </AnimatePresence>

      {(visible || panel === "visible") && (
        <Activity mode={panel}>
          <Dialog.Overlay
            forceMount
            className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-300 data-[state=closed]:opacity-0 starting:opacity-0"
          />
          <Dialog.Content
            forceMount
            aria-describedby={undefined}
            className={cn(
              "checkout-panel fixed inset-x-0 bottom-0 z-50 h-[calc(100dvh-0.75rem)] overflow-hidden rounded-t-3xl bg-popover outline-none",
              // what scrolls up ends behind the bar instead of showing above it
              "before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-10 before:bg-popover",
              !visible && "[--fold-to:100%]", // no pill to fold into: slide out of sight
            )}
            onAnimationEnd={(e) => {
              if (!open && e.target === e.currentTarget) setPanel("hidden")
            }}
          >
            <Dialog.Title className="sr-only">Checkout</Dialog.Title>
            <Dialog.Close className={cn(PILL, "absolute top-3 z-10")}>{content}</Dialog.Close>
            <div className="h-full scroll-pt-20 overflow-y-auto overscroll-contain pt-16">
              <Suspense fallback={null}>
                <CheckoutPage />
              </Suspense>
            </div>
          </Dialog.Content>
        </Activity>
      )}
    </Dialog.Root>
  )
}
