import { ChevronDownIcon, ShoppingCartIcon } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import * as Dialog from "@radix-ui/react-dialog"
import { Activity, type ComponentType, useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"
import { toast } from "sonner"
import { useCart } from "@/lib/cart"
import { formatPrice } from "@/lib/format"
import { useRequireAccount } from "@/lib/auth-dialog"
import { totalsFor } from "@/lib/orders"
import { cn } from "@/lib/utils"

const PILL =
  "dark left-4 flex h-14 w-[calc(100%-2rem)] items-center gap-3 rounded-full border border-white/10 bg-secondary pr-5 pl-2 text-left text-foreground shadow-lg shadow-black/30 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

/**
 * Bottom pill for phones: item count and what you have to pay. Tapping it (or its
 * arrow) unfolds the checkout upwards from the pill; the Android back button folds
 * it back down without unmounting the form.
 */
export function CartPill({ visible }: { visible: boolean }) {
  const cart = useCart()
  const totals = totalsFor(cart.items)
  const requireAccount = useRequireAccount()
  const location = useLocation()
  const navigate = useNavigate()

  // Preload the checkout chunk while the pill is visible, but let the panel open
  // independently of it so the animation never waits on the network.
  const [CheckoutComponent, setCheckoutComponent] = useState<ComponentType | null>(null)
  useEffect(() => {
    if (!visible) return
    let active = true
    void import("@/pages/checkout-page").then((module) => {
      if (active) setCheckoutComponent(() => module.CheckoutPage)
    })
    return () => {
      active = false
    }
  }, [visible])

  // Keep the checkout mounted once opened so folding it away preserves form state.
  const [panel, setPanel] = useState<"visible" | "hidden">("hidden")
  const routeRequested = (location.state as { checkout?: boolean } | null)?.checkout === true
  // Local state opens/folds on the tap itself; the router entry only adds Back-button support.
  const [requested, setRequested] = useState(routeRequested)
  const [locationKey, setLocationKey] = useState(location.key)
  if (location.key !== locationKey) {
    // Back/forward navigation: follow the route state without waiting for an effect.
    setLocationKey(location.key)
    setRequested(routeRequested)
  }
  const open = requested && (visible || panel === "visible")
  if (open && panel === "hidden") setPanel("visible")

  const pillContent = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <ShoppingCartIcon className="size-5" aria-hidden />
      </span>
      <span className="font-medium">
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
      <motion.span
        aria-hidden
        className="shrink-0 text-muted-foreground"
        initial={false}
        animate={{ rotate: open ? 180 : 0 }}
        transition={{ duration: 0.25 }}
      >
        <ChevronDownIcon className="size-5" />
      </motion.span>
    </>
  )

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setRequested(false)
          navigate(-1) // Fold back down; matches the Android back button.
          return
        }
        requireAccount(
          () => {
            toast.dismiss()
            setRequested(true)
            navigate(location, { state: { checkout: true } })
          },
          "Sign in or create an account to check out.",
        )
      }}
    >
      <AnimatePresence initial={false}>
        {visible && (
          <Dialog.Trigger asChild>
            <motion.button
              key="cart-pill"
              type="button"
              aria-label={`Open checkout, ${cart.count} ${cart.count === 1 ? "item" : "items"}`}
              className={cn(PILL, "fixed bottom-4 z-40 transition-[scale] duration-150 active:scale-[0.98]")}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            >
              {pillContent}
            </motion.button>
          </Dialog.Trigger>
        )}
      </AnimatePresence>

      <Activity mode={panel}>
        <Dialog.Overlay
          forceMount
          className="fixed inset-0 z-50 bg-black/60 data-[state=closed]:pointer-events-none data-[state=closed]:opacity-0 data-[state=open]:opacity-100 motion-safe:transition-opacity motion-safe:duration-300"
        />
        <Dialog.Content
          forceMount
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && !open) setPanel("hidden")
          }}
          className={cn(
            "checkout-panel fixed inset-0 z-50 overflow-hidden bg-popover outline-none",
            !visible && "[--fold-to:100%]",
          )}
        >
          <div
            aria-hidden
            className={cn(PILL, "checkout-pill-face pointer-events-none absolute top-3 z-20 select-none")}
          >
            {pillContent}
          </div>
          <div className="checkout-header absolute inset-x-0 top-0 z-10 flex h-16 items-center justify-between border-b border-white/8 bg-popover px-4">
            <Dialog.Title className="text-lg font-semibold tracking-tight">Checkout</Dialog.Title>
            <Dialog.Close
              className="flex size-10 items-center justify-center rounded-full border border-white/10 bg-secondary text-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label="Close checkout"
            >
              <ChevronDownIcon className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Review your details, payment and mock order before confirmation.
          </Dialog.Description>
          <div className="checkout-panel-body h-full scroll-pt-20 overflow-y-auto overscroll-contain pt-16">
            {CheckoutComponent ? <CheckoutComponent /> : null}
          </div>
        </Dialog.Content>
      </Activity>
    </Dialog.Root>
  )
}
