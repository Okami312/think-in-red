import { ArrowRightIcon } from "lucide-react"
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react"
import { useEffect, useRef, type MouseEvent } from "react"
import { Link, useNavigate } from "react-router"
import { CountUp } from "@/components/home/count-up"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth"
import { useRequireAccount } from "@/lib/auth-dialog"
import { HERO_IMAGES } from "@/lib/hero-image"
import { EASE_OUT } from "@/lib/motion"
import type { Product } from "@/lib/types"

/** Staggered entrance: each block fades up in sequence. */
const STAGGER = 0.12
const DURATION = 0.7

function useEntrance(delay: number) {
  const reduce = useReducedMotion()
  return {
    initial: reduce ? false : { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : DURATION, ease: EASE_OUT, delay: reduce ? 0 : delay },
  }
}

/** Same red as the logo and the rest of the site: the theme's primary, unmodified. */
const ACCENT = "var(--primary)"

export function Hero({ products }: { products: Product[] | undefined }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const still = reduce ?? false

  // The hero follows the theme: each variant is a full composite photo, so
  // only the active one is in the DOM (and downloaded) at a time.
  const { resolvedTheme } = useTheme()
  const image = HERO_IMAGES[resolvedTheme]
  const otherImage = HERO_IMAGES[resolvedTheme === "dark" ? "light" : "dark"]

  // Warm the other theme's photo once the page has loaded, so toggling the
  // theme swaps instantly instead of popping in (after LCP, so it stays cheap).
  useEffect(() => {
    const warm = () => {
      const img = new Image()
      img.src = otherImage.src
    }
    if (document.readyState === "complete") warm()
    else window.addEventListener("load", warm, { once: true })
    return () => window.removeEventListener("load", warm)
  }, [otherImage.src])

  // Barely-there drift: the photo moves a little as the hero scrolls away.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const bgY = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["0%", "6%"])

  // The hero CTAs ask guests to sign in first, then carry on to where they clicked.
  const { isAuthenticated } = useAuth()
  const requireAccount = useRequireAccount()
  const navigate = useNavigate()
  const signInFirst = (to: string) => (e: MouseEvent) => {
    if (isAuthenticated) return
    e.preventDefault()
    requireAccount(() => navigate(to), "Sign in or create a free account to browse the catalog.")
  }

  const eyebrow = useEntrance(0)
  const headline = useEntrance(STAGGER)
  const copy = useEntrance(STAGGER * 2)
  const ctas = useEntrance(STAGGER * 3)
  const stats = useEntrance(STAGGER * 4)

  return (
    // Full-bleed hero, edge to edge — not a card. Background photo and ink
    // both follow the theme; main's pt-20 keeps it clear of the floating header.
    <section
      ref={ref}
      className="relative flex min-h-[calc(100svh-5rem)] flex-col justify-center overflow-hidden bg-[#eceef2] dark:bg-[#0b0b10]"
    >
      <motion.img
        src={image.src}
        srcSet={image.srcSet}
        sizes={image.sizes}
        alt="ThinkPad X1 Carbon Gen 8"
        width={image.width}
        height={image.height}
        fetchPriority="high"
        initial={still ? false : { scale: 1.06, opacity: 0.5 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: still ? 0 : 1.4, ease: EASE_OUT }}
        style={{ y: bgY }}
        className="absolute inset-0 size-full object-cover object-[64%_center] dark:brightness-90 sm:object-center"
      />
      {/* legibility: wash out the left for the copy, and the top/bottom edges */}
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/40 to-transparent dark:from-black/80 dark:via-black/35"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-white/60 via-transparent to-white/25 dark:from-black/60 dark:to-black/25"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-20 sm:py-24">
        <div className="max-w-xl">
          <motion.p
            {...eyebrow}
            className="font-space-grotesk text-xs tracking-[0.25em] uppercase"
            style={{ color: ACCENT }}
          >
            Pre-owned · Tested · Guaranteed
          </motion.p>

          <motion.h1
            {...headline}
            className="mt-6 text-[clamp(2.5rem,5vw,3.75rem)] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-foreground"
          >
            Every machine has a past.
            <br />
            <span style={{ color: ACCENT }}>Give it a future.</span>
          </motion.h1>

          <motion.p {...copy} className="mt-6 max-w-md text-pretty text-foreground/70 sm:text-lg">
            Every ThinkPad comes with its service record — where it worked, what
            we've renewed, and the inspection it passed before reaching you.
            Pre-owned, with nothing hidden.
          </motion.p>

          <motion.div {...ctas} className="mt-10 flex flex-wrap gap-3">
            <Button size="lg" className="h-12 rounded-full px-7" asChild>
              <Link to="/shop?category=laptops" onClick={signInFirst("/shop?category=laptops")}>
                Shop Laptops
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-12 rounded-full border-foreground/25 bg-transparent px-7 text-foreground hover:bg-foreground/5 hover:text-foreground dark:border-white/35 dark:bg-transparent dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
              asChild
            >
              <Link to="/shop" onClick={signInFirst("/shop")}>
                Browse Everything
              </Link>
            </Button>
          </motion.div>

          {products && (
            <motion.dl
              {...stats}
              className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-foreground/15 pt-6"
            >
              <div>
                <dd className="font-mono text-2xl font-medium tabular-nums text-foreground sm:text-3xl">
                  <CountUp value={products.length} />
                </dd>
                <dt className="mt-1 text-xs text-foreground/55">Machines</dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-medium tabular-nums text-foreground sm:text-3xl">
                  <CountUp value={products.filter((p) => p.category === "laptops").length} />
                </dd>
                <dt className="mt-1 text-xs text-foreground/55">ThinkPads</dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-medium tabular-nums text-foreground sm:text-3xl">
                  <CountUp value={11} />
                </dd>
                <dt className="mt-1 text-xs text-foreground/55">Years covered</dt>
              </div>
            </motion.dl>
          )}
        </div>
      </div>
    </section>
  )
}
