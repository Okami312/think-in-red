import type { ReactNode } from "react"
import { Link } from "react-router"
import { formatDate, formatPrice } from "@/lib/format"
import type { Order } from "@/lib/orders"
import { cn } from "@/lib/utils"

/** An order as a printed receipt. Paper stays white in both themes, so its colours are fixed. */
export function OrderReceipt({ order }: { order: Order }) {
  const itemCount = order.items.reduce((count, item) => count + item.quantity, 0)
  return (
    // The shadow sits outside the masked paper, so it follows the torn edges.
    <article aria-label={`Order ${order.id}`} className="drop-shadow-lg">
      {/* Mask: one 12px tooth, repeated along the top and bottom edges. The halves overlap (51%) so no seam shows. */}
      <div className="space-y-4 bg-white [mask:conic-gradient(from_135deg_at_top,#0000,#000_1deg_89deg,#0000_90deg)_top/12px_51%_repeat-x,conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_bottom/12px_51%_repeat-x] px-5 py-10 font-mono text-xs text-neutral-900 sm:px-6">
        <header className="space-y-1 text-center">
          <p className="text-lg font-medium" translate="no">
            ThinkInRed
          </p>
          <h2 className="font-normal tracking-normal">Order {order.id}</h2>
        </header>

        <dl className="space-y-1">
          <Row label="Placed">{formatDate(order.createdAt)}</Row>
          <Row label="Items">{itemCount}</Row>
        </dl>

        <ul className="space-y-3 border-y border-dashed border-neutral-400 py-4">
          {order.items.map((item) => (
            <li key={item.productId}>
              <div className="flex justify-between gap-4">
                <Link
                  to={`/products/${item.productId}`}
                  className="min-w-0 font-medium break-words underline-offset-4 hover:underline"
                >
                  {item.name}
                </Link>
                <span className="shrink-0">{formatPrice(item.price * item.quantity, item.currency)}</span>
              </div>
              <p className="text-neutral-600">
                Qty {item.quantity} × {formatPrice(item.price, item.currency)}
              </p>
            </li>
          ))}
        </ul>

        {order.totals.map((total) => (
          <dl key={total.currency} className="space-y-1">
            {/* With free shipping it would only repeat the total. */}
            {total.shipping > 0 && <Row label="Subtotal">{formatPrice(total.subtotal, total.currency)}</Row>}
            <Row label="Shipping">{total.shipping === 0 ? "Free" : formatPrice(total.shipping, total.currency)}</Row>
            <Row label="Total" className="text-lg font-medium">
              {formatPrice(total.total, total.currency)}
            </Row>
          </dl>
        ))}

        <dl className="space-y-3 border-t border-dashed border-neutral-400 pt-4">
          <Row label="Ship to">
            {order.name}
            <br />
            {order.address.line1}
            <br />
            {order.address.postalCode} {order.address.city}, {order.address.country}
          </Row>
          <Row label="Payment">Mock card •••• {order.cardLast4}</Row>
        </dl>

        <footer className="text-center text-neutral-600">
          <p>Mock order</p>
          <p>No real payment was processed.</p>
        </footer>
      </div>
    </article>
  )
}

function Row({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt className="shrink-0">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  )
}
