import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRightIcon, CheckIcon, InfoIcon, Loader2Icon, LockIcon, MapPinIcon, ShoppingBagIcon } from "lucide-react"
import { motion } from "motion/react"
import { useEffect, useRef, useState } from "react"
import { Controller, useForm, type Control, type FieldPath, type FieldValues } from "react-hook-form"
import { Link } from "react-router"
import { z } from "zod"
import { ProductVisual } from "@/components/product-visual"
import { Seo } from "@/components/seo"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import { useCart, type CartItem } from "@/lib/cart"
import { formatDate, formatPrice } from "@/lib/format"
import { EASE_OUT } from "@/lib/motion"
import { accountKeyFor, createOrder, FREE_SHIPPING_THRESHOLD, totalsFor, type Order } from "@/lib/orders"
import type { Account } from "@/lib/types"
import { cn } from "@/lib/utils"

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.email("Enter a valid email").max(255),
  line1: z.string().trim().min(1, "Enter your street address").max(200),
  postalCode: z.string().trim().min(1, "Enter your postal code").max(20),
  city: z.string().trim().min(1, "Enter your city").max(100),
  country: z.string().min(1, "Choose a country"),
})
type Details = z.infer<typeof detailsSchema>

/** Luhn check, so the mock card form behaves like a real one. */
function luhn(digits: string): boolean {
  let sum = 0
  let double = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i])
    if (double) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    double = !double
  }
  return sum % 10 === 0
}

function validExpiry(value: string): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value)
  if (!match) return false
  const month = Number(match[1])
  const year = 2000 + Number(match[2])
  const now = new Date()
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1)
}

const paymentSchema = z.object({
  cardName: z.string().trim().min(1, "Enter the name on the card").max(100),
  cardNumber: z.string().refine((value) => {
    const digits = value.replace(/\D/g, "")
    return digits.length === 16 && luhn(digits)
  }, "Enter a valid 16-digit card number"),
  expiry: z.string().refine(validExpiry, "Use a future date in MM/YY"),
  cvc: z.string().regex(/^\d{3,4}$/, "Enter 3 or 4 digits"),
})
type Payment = z.infer<typeof paymentSchema>

const formatCardNumber = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ")

const formatExpiry = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

const formatCvc = (value: string) => value.replace(/\D/g, "").slice(0, 4)

const STEPS = [
  { id: "details", label: "Details" },
  { id: "payment", label: "Payment" },
  { id: "review", label: "Review" },
] as const
type Step = (typeof STEPS)[number]["id"]

const COUNTRIES = ["Germany", "Austria", "France", "Netherlands", "Belgium", "Poland", "Spain", "Italy", "Other"]

export function CheckoutPage() {
  const { account } = useAuth()
  const checkoutSeo = (
    <Seo title="Checkout" description="Review your details, payment and mock order before confirmation." noIndex />
  )
  // The auth gate comes first: neither the form nor a confirmation ever renders for a guest,
  // so signing out hides any personal details or confirmation that were on screen.
  if (!account) return <>{checkoutSeo}<SignInGate /></>
  // Keyed by the composite account key: an account switch remounts this subtree and resets
  // every piece of checkout state, so account B can never see or submit account A's data.
  return <CheckoutContents key={accountKeyFor(account)} account={account} />
}

function CheckoutContents({ account }: { account: Account }) {
  const accountKey = accountKeyFor(account)
  const cart = useCart()
  const [step, setStep] = useState<Step>("details")
  const [details, setDetails] = useState<Details | null>(null)
  const [payment, setPayment] = useState<Payment | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [placing, setPlacing] = useState(false)
  const [placeError, setPlaceError] = useState<string | null>(null)
  const mountedRef = useRef(true)
  const accountKeyRef = useRef(accountKey)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    accountKeyRef.current = accountKey
  }, [accountKey])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  async function placeOrder() {
    if (!details || !payment || placing) return
    setPlacing(true)
    setPlaceError(null)
    // Capture the account this operation belongs to; revalidated after the simulated wait.
    const operationAccountKey = accountKeyRef.current
    try {
      // Simulated payment processing; no request leaves the browser.
      await new Promise<void>((resolve) => {
        timerRef.current = setTimeout(resolve, 1200)
      })
      timerRef.current = null
      // Abort without writing or clearing the cart if the account changed or we unmounted.
      if (!mountedRef.current || accountKeyRef.current !== operationAccountKey) return
      const created = createOrder({
        accountKey: operationAccountKey,
        name: details.name,
        email: details.email,
        address: {
          line1: details.line1,
          city: details.city,
          postalCode: details.postalCode,
          country: details.country,
        },
        items: cart.items,
        cardLast4: payment.cardNumber.replace(/\D/g, "").slice(-4),
      })
      // Only clear the cart and show the confirmation after the order was persisted.
      cart.clear()
      setOrder(created)
      window.scrollTo({ top: 0 })
    } catch {
      if (mountedRef.current) {
        setPlaceError("We couldn't save your order in this browser. Your cart is unchanged — please try again.")
      }
    } finally {
      if (mountedRef.current) setPlacing(false)
    }
  }

  const checkoutSeo = (
    <Seo title="Checkout" description="Review your details, payment and mock order before confirmation." noIndex />
  )
  if (order)
    return (
      <>
        <Seo title="Order Confirmed" description="Your ThinkInRed demo order confirmation." noIndex />
        <Success order={order} />
      </>
    )
  if (cart.items.length === 0) return <>{checkoutSeo}<EmptyCart /></>

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {checkoutSeo}
      <header className="mb-8">
        <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Checkout</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Almost yours.</h1>
      </header>

      <StepIndicator step={step} onSelect={setStep} />

      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <div className="min-w-0">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            {step === "details" && (
              <DetailsForm
                initial={details}
                onSubmit={(values) => {
                  setDetails(values)
                  setStep("payment")
                }}
              />
            )}
            {step === "payment" && (
              <PaymentForm
                initial={payment}
                onSubmit={(values) => {
                  setPayment(values)
                  setStep("review")
                }}
                onBack={() => setStep("details")}
              />
            )}
            {step === "review" && details && payment && (
              <ReviewStep
                details={details}
                payment={payment}
                placing={placing}
                error={placeError}
                onEdit={setStep}
                onBack={() => setStep("payment")}
                onPlace={placeOrder}
              />
            )}
          </motion.div>
        </div>
        <OrderSummary items={cart.items} className="mt-10 lg:mt-0" />
      </div>
    </div>
  )
}

function StepIndicator({ step, onSelect }: { step: Step; onSelect: (step: Step) => void }) {
  const current = STEPS.findIndex((s) => s.id === step)
  return (
    <ol className="flex w-full max-w-xl items-center" aria-label="Checkout progress">
      {STEPS.map((s, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={s.id} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
            <button
              type="button"
              disabled={!done}
              onClick={() => done && onSelect(s.id)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "group flex shrink-0 items-center gap-2 rounded-full py-1.5 pr-2 pl-1.5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default sm:gap-2.5 sm:pr-3",
                done && "cursor-pointer hover:bg-muted",
                active && "bg-primary/8",
              )}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border font-mono text-[11px] transition-[background-color,border-color,color,box-shadow] duration-300 motion-reduce:transition-none",
                  done && "border-primary/30 bg-primary/10 text-primary",
                  active && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/10",
                  !done && !active && "border-border bg-muted text-muted-foreground",
                )}
              >
                {done ? <CheckIcon className="size-3.5" strokeWidth={2.5} aria-hidden /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-xs font-medium transition-colors sm:text-sm",
                  done && "text-muted-foreground group-hover:text-foreground",
                  active && "font-semibold text-foreground",
                  !done && !active && "text-muted-foreground/70",
                )}
              >
                {s.label}
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <span aria-hidden className="relative mx-2 h-px min-w-4 flex-1 overflow-hidden bg-border sm:mx-4">
                <span
                  className={cn(
                    "absolute inset-0 origin-left bg-primary transition-transform duration-500 ease-(--ease-out) motion-reduce:transition-none",
                    i < current ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function DetailsForm({ initial, onSubmit }: { initial: Details | null; onSubmit: (values: Details) => void }) {
  const { account } = useAuth()
  const form = useForm<Details>({
    resolver: zodResolver(detailsSchema),
    defaultValues: initial ?? {
      name: account?.name ?? "",
      email: account?.email ?? "",
      line1: "",
      postalCode: "",
      city: "",
      country: "Germany",
    },
  })

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <h2 className="text-lg font-medium">Contact & shipping</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="name" label="Name" autoComplete="name" />
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
        </div>
        <TextField
          control={form.control}
          name="line1"
          label="Street address"
          autoComplete="street-address"
          placeholder="Street and number"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="postalCode" label="Postal code" autoComplete="postal-code" />
          <TextField control={form.control} name="city" label="City" autoComplete="address-level2" />
        </div>
        <CountryField control={form.control} />
        <Button type="submit" size="lg" className="w-full rounded-full sm:w-auto sm:self-start sm:px-7">
          Continue
        </Button>
      </FieldGroup>
    </form>
  )
}

function PaymentForm({
  initial,
  onSubmit,
  onBack,
}: {
  initial: Payment | null
  onSubmit: (values: Payment) => void
  onBack: () => void
}) {
  const { account } = useAuth()
  const form = useForm<Payment>({
    resolver: zodResolver(paymentSchema),
    defaultValues: initial ?? { cardName: account?.name ?? "", cardNumber: "", expiry: "", cvc: "" },
  })

  function fillTestCard() {
    const now = new Date()
    const expiry = `${String(now.getMonth() + 1).padStart(2, "0")}/${String((now.getFullYear() + 2) % 100).padStart(2, "0")}`
    form.setValue("cardNumber", "4242 4242 4242 4242")
    form.setValue("expiry", expiry)
    form.setValue("cvc", "123")
    if (!form.getValues("cardName")) form.setValue("cardName", account?.name ?? "Test Buyer")
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium">Payment</h2>
          <Button type="button" variant="outline" size="sm" onClick={fillTestCard}>
            Use test card
          </Button>
        </div>
        <p className="flex items-start gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Demo checkout — no real payment is processed. The test card fills 4242 4242 4242 4242 with a future expiry.
        </p>
        <TextField control={form.control} name="cardName" label="Name on card" autoComplete="cc-name" />
        <FormattedField
          control={form.control}
          name="cardNumber"
          label="Card number"
          format={formatCardNumber}
          placeholder="4242 4242 4242 4242"
          autoComplete="cc-number"
          inputMode="numeric"
        />
        <div className="grid grid-cols-2 gap-4">
          <FormattedField
            control={form.control}
            name="expiry"
            label="Expiry"
            format={formatExpiry}
            placeholder="MM/YY"
            autoComplete="cc-exp"
            inputMode="numeric"
          />
          <FormattedField
            control={form.control}
            name="cvc"
            label="CVC"
            format={formatCvc}
            placeholder="123"
            autoComplete="cc-csc"
            inputMode="numeric"
            maxLength={4}
          />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="lg" className="rounded-full" onClick={onBack}>
            Back
          </Button>
          <Button type="submit" size="lg" className="rounded-full px-7">
            Continue
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

function ReviewStep({
  details,
  payment,
  placing,
  error,
  onEdit,
  onBack,
  onPlace,
}: {
  details: Details
  payment: Payment
  placing: boolean
  error: string | null
  onEdit: (step: Step) => void
  onBack: () => void
  onPlace: () => void
}) {
  const last4 = payment.cardNumber.replace(/\D/g, "").slice(-4)
  return (
    <div className="space-y-6">
      <section className="rounded-xl border p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Contact & shipping</h2>
          <Button variant="ghost" size="sm" onClick={() => onEdit("details")}>
            Edit
          </Button>
        </div>
        <p className="mt-2 text-sm">
          {details.name} · {details.email}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {details.line1} · {details.postalCode} {details.city} · {details.country}
        </p>
      </section>

      <section className="rounded-xl border p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Payment</h2>
          <Button variant="ghost" size="sm" onClick={() => onEdit("payment")}>
            Edit
          </Button>
        </div>
        <p className="mt-2 text-sm">{payment.cardName}</p>
        <p className="mt-1 font-mono text-sm text-muted-foreground">
          Card •••• {last4} · expires {payment.expiry}
        </p>
      </section>

      <p className="text-xs text-muted-foreground">
        Demo order: placing it clears your cart and saves the order to your account in this browser only.
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="lg" className="rounded-full" onClick={onBack} disabled={placing}>
          Back
        </Button>
        <Button type="button" size="lg" className="rounded-full px-7" onClick={onPlace} disabled={placing}>
          {placing && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
          {placing ? "Processing…" : "Place order"}
        </Button>
      </div>
    </div>
  )
}

function OrderSummary({ items, className }: { items: CartItem[]; className?: string }) {
  const totals = totalsFor(items)
  return (
    <aside className={cn("rounded-xl border bg-card p-5 lg:sticky lg:top-24", className)} aria-label="Order summary">
      <h2 className="text-sm font-medium">Order summary</h2>
      <ul className="mt-4 space-y-3">
        {items.map(({ product, quantity }) => (
          <li key={product.id} className="flex items-center gap-3">
            <ProductVisual
              category={product.category}
              imageUrl={product.image_url}
              sizes="48px"
              className="size-12 shrink-0 rounded-md border"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{product.name}</p>
              <p className="text-xs text-muted-foreground">Qty {quantity}</p>
            </div>
            <span className="text-sm tabular-nums">{formatPrice(product.price * quantity, product.currency)}</span>
          </li>
        ))}
      </ul>
      <Separator className="my-4" />
      <div className="space-y-4 text-sm">
        {totals.map((t) => (
          <div key={t.currency} className="space-y-1.5">
            {totals.length > 1 && <p className="font-mono text-xs text-muted-foreground">{t.currency}</p>}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatPrice(t.subtotal, t.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping</span>
              <span className="tabular-nums">{t.shipping === 0 ? "Free" : formatPrice(t.shipping, t.currency)}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(t.total, t.currency)}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Free shipping over {formatPrice(FREE_SHIPPING_THRESHOLD, "EUR")}.
      </p>
    </aside>
  )
}

function Success({ order }: { order: Order }) {
  const firstName = order.name.trim().split(/\s+/)[0]
  const itemCount = order.items.reduce((n, item) => n + item.quantity, 0)
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <div className="relative flex size-20 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-full border border-primary/15" />
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary shadow-lg shadow-primary/10"
        >
          <CheckIcon className="size-6" strokeWidth={2} aria-hidden />
        </motion.span>
      </div>

      <p role="status" className="mt-6 font-mono text-[11px] tracking-[0.25em] text-primary uppercase">
        Order confirmed
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance">Thank you, {firstName}.</h1>
      <p className="mt-2 font-mono text-xs text-muted-foreground">{order.id}</p>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        A confirmation would be sent to {order.email}. No payment was processed — this demo order is saved to your
        account in this browser only.
      </p>

      <div className="mt-8 w-full rounded-xl border bg-card p-5 text-left shadow-(--shadow-card)">
        <div className="flex items-baseline justify-between gap-4 border-b pb-4">
          <div>
            <h2 className="text-sm font-medium">Order summary</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {itemCount} {itemCount === 1 ? "item" : "items"} · {formatDate(order.createdAt)}
            </p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 font-mono text-[10px] tracking-[0.15em] text-muted-foreground uppercase">
            Demo
          </span>
        </div>

        <dl className="mt-4 space-y-4">
          {order.totals.map((t) => (
            <div key={t.currency} className="space-y-2 text-sm">
              {order.totals.length > 1 && (
                <span className="block font-mono text-xs text-muted-foreground">{t.currency}</span>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(t.subtotal, t.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd className="tabular-nums">{t.shipping === 0 ? "Free" : formatPrice(t.shipping, t.currency)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t pt-3">
                <dt className="font-medium">Total</dt>
                <dd className="font-mono text-lg font-medium tabular-nums">{formatPrice(t.total, t.currency)}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex items-start gap-3 border-t pt-4">
          <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Shipping to</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {order.address.line1}
              <br />
              {order.address.postalCode} {order.address.city}, {order.address.country}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" variant="outline" className="h-11 rounded-full px-6" asChild>
          <Link to="/orders">View order history</Link>
        </Button>
        <Button size="lg" className="h-11 rounded-full px-6" asChild>
          <Link to="/shop">
            Back to the shop
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </div>
  )
}

function SignInGate() {
  const { open } = useAuthDialog()
  const reason = "Sign in or create an account to check out."
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <LockIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Sign in to checkout</h1>
      <p className="text-muted-foreground">
        Your cart is saved in this browser. Sign in so we know where to send the confirmation.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => open({ reason })}>Sign In</Button>
        <Button variant="outline" onClick={() => open({ mode: "register", reason })}>
          Create Account
        </Button>
      </div>
    </div>
  )
}

function EmptyCart() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <ShoppingBagIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Your cart is empty</h1>
      <p className="text-muted-foreground">Add something before checking out.</p>
      <Button asChild>
        <Link to="/shop">Browse the shop</Link>
      </Button>
    </div>
  )
}

function TextField<T extends FieldValues>({
  control,
  name,
  label,
  type = "text",
  autoComplete,
  placeholder,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  type?: string
  autoComplete?: string
  placeholder?: string
}) {
  const id = `checkout-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            id={id}
            type={type}
            autoComplete={autoComplete}
            placeholder={placeholder}
            spellCheck={type === "email" ? false : undefined}
            aria-invalid={fieldState.invalid}
            {...field}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  )
}

function FormattedField<T extends FieldValues>({
  control,
  name,
  label,
  format,
  placeholder,
  autoComplete,
  inputMode,
  maxLength,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  format: (value: string) => string
  placeholder?: string
  autoComplete?: string
  inputMode?: "numeric"
  maxLength?: number
}) {
  const id = `checkout-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            id={id}
            placeholder={placeholder}
            autoComplete={autoComplete}
            inputMode={inputMode}
            maxLength={maxLength}
            aria-invalid={fieldState.invalid}
            name={field.name}
            ref={field.ref}
            onBlur={field.onBlur}
            value={field.value}
            onChange={(event) => field.onChange(format(event.target.value))}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  )
}

function CountryField({ control }: { control: Control<Details> }) {
  return (
    <Controller
      name="country"
      control={control}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor="checkout-country">Country</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id="checkout-country" className="w-full">
              <SelectValue placeholder="Choose a country" />
            </SelectTrigger>
            <SelectContent>
              {COUNTRIES.map((country) => (
                <SelectItem key={country} value={country}>
                  {country}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    />
  )
}
