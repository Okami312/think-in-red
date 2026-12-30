import { ArrowUpIcon, GitCompareArrowsIcon, MenuIcon } from "lucide-react"
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react"
import { useState } from "react"
import { Link, NavLink, Outlet, useLocation, useSearchParams } from "react-router"
import { AccountMenu } from "@/components/account-menu"
import { CartPill } from "@/components/cart-pill"
import { CartSheet } from "@/components/cart-sheet"
import { SmoothScroll } from "@/components/smooth-scroll"
import { StoreFooter } from "@/components/store-footer"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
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

function CategoryNav({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const active = useActiveCategory()
  return (
    <nav className={className}>
      {CATEGORIES.map((c) => (
        <Link
          key={c.slug}
          to={`/shop?category=${c.slug}`}
          onClick={onNavigate}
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

export function StoreLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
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
              <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu">
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-2">
                <NavLink to="/shop" onClick={() => setMenuOpen(false)} className="rounded-md px-2.5 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  Shop All
                </NavLink>
                <CategoryNav className="flex flex-col" onNavigate={() => setMenuOpen(false)} />
                <NavLink to="/sell" onClick={() => setMenuOpen(false)} className="mt-2 rounded-md border-t px-2.5 py-1.5 pt-3 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  Sell an Item
                </NavLink>
                <NavLink to="/compare" onClick={() => setMenuOpen(false)} className="rounded-md px-2.5 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  Compare{compareCount > 0 ? ` (${compareCount})` : ""}
                </NavLink>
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
              showPill && "bottom-22", // above the cart pill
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

      <StoreFooter className={showPill ? "pb-18" : undefined} />
      <CartPill visible={showPill} />
    </div>
  )
}
