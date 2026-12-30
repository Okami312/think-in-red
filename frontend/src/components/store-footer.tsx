import { ArrowUpRightIcon } from "lucide-react"
import { Link } from "react-router"
import { NewsletterForm } from "@/components/newsletter-form"
import { cn } from "@/lib/utils"

const CONTACT_EMAIL = "baltaglaurentiu99@gmail.com"
const CONTACT_EMAIL_LABEL = "thinkinred@gmail.com"
const FOOTER_WORDMARK = "THINK IN RED"

const NAVIGATION_ITEMS = [
  { label: "Shop All", to: "/shop" },
  { label: "Laptops", to: "/shop?category=laptops" },
  { label: "Desktops", to: "/shop?category=desktops" },
  { label: "Monitors", to: "/shop?category=monitors" },
  { label: "Others", to: "/shop?category=other" },
  { label: "Sell an Item", to: "/sell" },
]

export function StoreFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-t border-primary/20 bg-[#f5f2ea] text-primary", className)}>
      <div className="w-full px-[max(1rem,1.5vw)] pt-14 sm:pt-20">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_0.75fr_0.75fr] xl:gap-10">
          <div>
            <div className="flex items-center gap-4 sm:gap-6">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="block text-[clamp(1.65rem,5vw,4rem)] leading-[0.95] font-bold tracking-[-0.055em] break-all underline-offset-8 hover:underline lg:text-[clamp(1.65rem,3vw,3.5rem)] lg:break-normal lg:whitespace-nowrap"
              >
                {CONTACT_EMAIL_LABEL}
              </a>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                aria-label={`Email ${CONTACT_EMAIL_LABEL}`}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/30 transition-colors hover:bg-primary hover:text-primary-foreground sm:size-12"
              >
                <ArrowUpRightIcon className="size-5" />
              </a>
            </div>
            <p className="mt-5 font-sans text-sm font-semibold tracking-[0.12em] uppercase">Get in touch</p>

          </div>

          <nav aria-label="Navigation" className="text-sm font-semibold tracking-[0.04em] uppercase">
            <ul className="space-y-3">
              {NAVIGATION_ITEMS.map((item) => (
                <li key={item.label}>
                  <Link className="underline-offset-4 hover:underline" to={item.to}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <section aria-label="Contact" className="space-y-4 text-sm">
              <p className="max-w-xs leading-relaxed">Questions about a machine, a listing or an order?</p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline"
              >
                Send a message
                <ArrowUpRightIcon className="size-4" />
              </a>
            </section>
            <section aria-label="Newsletter" className="mt-8">
              <NewsletterForm />
            </section>
          </div>
        </div>
      </div>

      <Link
        to="/"
        aria-label="ThinkInRed home"
        className="footer-logo group block w-full overflow-hidden px-[1.5vw] pt-0 pb-[3vw]"
      >
        <svg viewBox="0 0 1000 190" className="block h-auto w-full" aria-hidden="true">
          <rect
            className="footer-logo-mark"
            x="0"
            y="25"
            width="140"
            height="140"
            rx="26"
            fill="#171717"
          />
          <circle className="footer-logo-dot" cx="70" cy="95" r="22" fill="var(--primary)" />
          <text
            className="footer-logo-text"
            x="165"
            y="150"
            fill="var(--primary)"
            style={{ fontFamily: "var(--font-sans)" }}
            fontSize="150"
            fontWeight="700"
            letterSpacing="-9"
            textLength="835"
            lengthAdjust="spacingAndGlyphs"
          >
            {FOOTER_WORDMARK}
          </text>
        </svg>
      </Link>

      <p className="mx-auto max-w-4xl px-[max(1rem,1.5vw)] pb-8 text-center text-xs leading-relaxed">
        ThinkInRed is a portfolio project and is not affiliated with or endorsed by Lenovo. Prices are estimates of
        typical used prices on eBay.de; specs are illustrative. For demo purposes only — no real orders or payments
        are processed. ThinkPad, ThinkCentre &amp; ThinkVision are trademarks of Lenovo.
      </p>
    </footer>
  )
}
