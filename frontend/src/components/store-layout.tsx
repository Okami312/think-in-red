import { ArrowLeftIcon, ArrowUpIcon, ArrowUpRightIcon, GitCompareArrowsIcon, LayoutGridIcon, MenuIcon, TagIcon, XIcon } from "lucide-react"
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react"
import { useState, type CSSProperties } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router"
import { AccountMenu } from "@/components/account-menu"
import { CartPill } from "@/components/cart-pill"
import { CartSheet } from "@/components/cart-sheet"
import { SmoothScroll } from "@/components/smooth-scroll"
import { StoreFooter } from "@/components/store-footer"
import { Logo } from "@/components/logo"
import { ProductArt } from "@/components/product-art"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useCart } from "@/lib/cart"
import { CATEGORIES, categoryStyle } from "@/lib/categories"
import { useCompare } from "@/lib/compare"
import { useMediaQuery } from "@/lib/use-media-query"
import { cn } from "@/lib/utils"

function useActiveCategory() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  return pathname === "/shop" ? (params.get("category") ?? "all") : null
}

function CategoryNav({ className }: { className?: string }) {
  const active = useActiveCategory()
  return (
    <nav className={className}>
      {CATEGORIES.map((c) => (
        <Link
          key={c.slug}
          to={`/shop?category=${c.slug}`}
          aria-current={active === c.slug ? "page" : undefined}
          style={categoryStyle(c.slug)}
          className={cn(
            "group/nav flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            // at full spacing the header row needs ~1090px, so tighten it between lg and xl
            "lg:max-xl:gap-1 lg:max-xl:px-1",
            active === c.slug && "text-foreground",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full bg-(--accent) opacity-60 transition-opacity group-hover/nav:opacity-100",
              active === c.slug && "opacity-100",
            )}
          />
          {c.label}
        </Link>
      ))}
    </nav>
  )
}

const EDITORIAL_LINKS = [
  { slug: "all", label: "Shop All", blurb: "The complete collection" },
  ...CATEGORIES,
]

/** A full-screen, typography-led menu for phones and tablets. */
function EditorialCategoryNav() {
  const active = useActiveCategory()
  return (
    <nav aria-label="Categories" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 sm:py-6">
      <ol className="flex min-h-full flex-col justify-center">
        {EDITORIAL_LINKS.map(({ slug, label, blurb }, index) => (
          <li
            key={slug}
            className="animate-enter motion-reduce:animate-none"
            style={{ ...categoryStyle(slug), "--delay": `${70 + index * 45}ms` } as CSSProperties}
          >
            <Link
              to={slug === "all" ? "/shop" : `/shop?category=${slug}`}
              aria-current={active === slug ? "page" : undefined}
              className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-3 outline-none transition-colors hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-16 sm:gap-5"
            >
              <span
                className={cn(
                  "flex-1 font-space-grotesk text-[clamp(1.55rem,7vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.045em] transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-(--accent)",
                  active === slug && "text-(--accent)",
                )}
              >
                {label}
              </span>
              <span aria-hidden className="hidden w-44 shrink-0 text-right text-xs leading-relaxed text-muted-foreground md:block">
                {blurb}
              </span>
              <span
                aria-hidden
                className="hidden w-16 shrink-0 text-(--accent) opacity-25 transition-opacity duration-300 group-hover:opacity-70 md:block"
              >
                {slug === "all" ? (
                  <LayoutGridIcon className="mx-auto size-7 stroke-[1.25]" />
                ) : (
                  <ProductArt category={slug} className="max-h-10" />
                )}
              </span>
              <ArrowUpRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-(--accent)"
              />
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function StoreLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { count: compareCount } = useCompare()
  const { count: cartCount } = useCart()
  const phone = useMediaQuery("(max-width: 639px)")
  const showPill = phone && cartCount > 0 && pathname !== "/checkout"

  // Header state from scroll position/direction.
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [showTop, setShowTop] = useState(false)
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 24)
    setHidden(y > 240 && y > prev && !menuOpen)
    setShowTop(y > 600)
  })

  const backToTop = () => {
    // Lenis runs only for fine pointers without reduced motion; otherwise scroll natively
    if (window.__lenis) window.__lenis.scrollTo(0)
    else window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    // the button disappears at the top, so hand focus to the page instead of losing it
    document.getElementById("main")?.focus({ preventScroll: true })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to Content
      </a>
      <SmoothScroll />
      {/* Floating pill header: hides while scrolling down, returns on scroll up */}
      <motion.header
        className="fixed inset-x-0 top-3 z-40 px-3"
        initial={false}
        animate={{ y: hidden ? "-140%" : "0%" }}
        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      >
        <div
          className={cn(
            "mx-auto flex h-12 max-w-6xl items-center gap-3 rounded-xl border px-2 pl-4 transition-[background-color,border-color,box-shadow] duration-300",
            scrolled
              ? "border-border bg-background/70 shadow-lg shadow-black/10 backdrop-blur-xl"
              : "border-transparent bg-transparent",
          )}
        >
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" className="-ml-2 size-11 sm:size-9 lg:hidden" aria-label="Open menu">
                <MenuIcon className="size-7 sm:size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              showCloseButton={false}
              className="inset-0 h-dvh w-full max-w-none gap-0 overflow-hidden rounded-none border-0 bg-background p-0 text-foreground shadow-none duration-300 ease-(--ease-out) data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-dvh data-[side=left]:w-full data-[side=left]:max-w-none data-[side=left]:border-0 data-[side=left]:sm:max-w-none data-[side=left]:data-open:slide-in-from-left data-[side=left]:data-closed:slide-out-to-left motion-reduce:animate-none motion-reduce:transition-none"
              onClick={(e) => {
                if ((e.target as Element).closest("a")) setMenuOpen(false)
              }}
            >
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">Browse product categories and store links.</SheetDescription>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse at 90% 0%, color-mix(in oklch, var(--primary) 9%, transparent), transparent 55%)",
                }}
              />
              <div
                className="relative mx-auto flex h-dvh min-h-0 w-full max-w-6xl flex-col px-5 pt-4 sm:px-8 sm:pt-6"
                style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
              >
                <div className="grid shrink-0 grid-cols-[auto_1fr_auto] items-center border-b pb-4">
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 rounded-full sm:hidden"
                    aria-label="Go back"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate(-1)
                    }}
                  >
                    <ArrowLeftIcon className="size-5" />
                  </Button>
                  <div className="justify-self-center">
                    <Logo />
                  </div>
                  <SheetClose asChild>
                    <Button variant="outline" size="icon-lg" className="size-11 rounded-full" aria-label="Close menu">
                      <XIcon className="size-5" />
                    </Button>
                  </SheetClose>
                </div>

                <EditorialCategoryNav />

                <div className="mt-auto grid shrink-0 grid-cols-2 gap-3 border-t pt-4">
                  <Button
                    variant="outline"
                    className="h-12 rounded-full px-3 text-sm aria-[current=page]:border-primary!"
                    asChild
                  >
                    <NavLink to="/sell">
                      <TagIcon data-icon="inline-start" />
                      Sell an Item
                    </NavLink>
                  </Button>
                  <Button
                    className="h-12 rounded-full px-3 text-sm aria-[current=page]:ring-2 aria-[current=page]:ring-ring/50"
                    asChild
                  >
                    <NavLink to="/compare">
                      <GitCompareArrowsIcon data-icon="inline-start" />
                      Compare{compareCount > 0 ? ` (${compareCount})` : ""}
                    </NavLink>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <Logo />
          <CategoryNav className="mx-auto hidden items-center lg:flex" />

          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
              <Link to="/shop">Shop All</Link>
            </Button>
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
              <Link to="/sell">Sell</Link>
            </Button>
            <Button variant="ghost" size="icon" className="relative hidden sm:inline-flex" asChild>
              <Link
                to="/compare"
                aria-label={`Compare products${compareCount > 0 ? ` (${compareCount} selected)` : ""}`}
                title="Compare products"
              >
                <GitCompareArrowsIcon />
                {compareCount > 0 && (
                  <span
                    aria-hidden
                    className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[0.625rem] font-semibold text-primary-foreground"
                  >
                    {compareCount}
                  </span>
                )}
              </Link>
            </Button>
            <ThemeToggle />
            <CartSheet />
            <AccountMenu />
          </div>
        </div>
      </motion.header>

      <main id="main" tabIndex={-1} className="flex-1 overflow-x-clip pt-20 focus:outline-none">
        {/* keyed by path: a short fade between pages (query changes don't re-trigger it) */}
        <div key={pathname} className="animate-page">
          <Outlet />
        </div>
      </main>

      <AnimatePresence>
        {showTop && (
          <motion.div
            className={cn(
              "fixed right-4 bottom-4 z-40 transition-[bottom] duration-300 sm:right-6 sm:bottom-6",
              showPill && "bottom-24", // above the small cart pill
            )}
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          >
            <Button
              variant="default"
              size="icon-lg"
              aria-label="Back to top"
              onClick={backToTop}
              className="size-11 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30"
            >
              <ArrowUpIcon />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <StoreFooter className={showPill ? "pb-24" : undefined} />
      <CartPill visible={showPill} />
    </div>
  )
}
