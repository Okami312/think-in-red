import { useGSAP } from "@gsap/react"
import { gsap } from "gsap"
import { ArrowRightIcon } from "lucide-react"
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react"
import { useRef, type MouseEvent } from "react"
import { Link, useNavigate } from "react-router"
import { CountUp } from "@/components/home/count-up"
import SplitText from "@/components/SplitText"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth"
import { useRequireAccount } from "@/lib/auth-dialog"
import { HERO_IMAGE } from "@/lib/hero-image"
import { EASE_OUT } from "@/lib/motion"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

gsap.registerPlugin(useGSAP)

/** Seconds the opening shutter takes; the headline and copy wait for it. */
const INTRO = 1.1

export function Hero({ products }: { products: Product[] | undefined }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  // 0 → 1 while the hero scrolls from the top of the viewport to out of view
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const still = reduce ?? false
  const artScale = useTransform(scrollYProgress, [0, 1], still ? [1, 1] : [1, 1.22])
  const artY = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["0%", "22%"])
  const artTilt = useTransform(scrollYProgress, [0, 1], still ? [0, 0] : [0, 22])
  const textY = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["0%", "-35%"])
  const fade = useTransform(scrollYProgress, [0, 0.75], [1, 0])
  const glow = useTransform(scrollYProgress, [0, 1], [0.7, 1])

  const tp25 = products?.find((p) => p.name === "ThinkPad 25")

  // The hero CTAs ask guests to sign in first, then carry on to where they clicked.
  // Signed-in visitors get plain links (so new-tab clicks keep working).
  const { isAuthenticated } = useAuth()
  const requireAccount = useRequireAccount()
  const navigate = useNavigate()
  const signInFirst = (to: string) => (e: MouseEvent) => {
    if (isAuthenticated) return
    e.preventDefault()
    requireAccount(() => navigate(to), "Sign in or create a free account to browse the catalog.")
  }
  const wait = still ? 0 : INTRO

  // Opening shot: a slit of red light, letterbox bars part, the photo racks into focus and a light sweeps it.
  useGSAP(
    () => {
      if (still) return
      const q = gsap.utils.selector(ref)
      gsap
        .timeline({ defaults: { ease: "expo.inOut" } })
        .fromTo(q(".hero-slit"), { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power3.out" })
        .to(q(".hero-bar-top"), { yPercent: -100, duration: 0.9 }, "+=0.05")
        .to(q(".hero-bar-bottom"), { yPercent: 100, duration: 0.9 }, "<")
        .to(q(".hero-slit"), { opacity: 0, scaleY: 40, duration: 0.5, ease: "power2.out" }, "<")
        .from(
          q(".hero-art"),
          // no opacity fade: it's the LCP image, and browsers only count it once it's visible
          { scale: 1.4, y: 60, filter: "blur(24px)", duration: 1.8, ease: "expo.out" },
          "<0.2",
        )
        .fromTo(q(".hero-sweep"), { xPercent: -120 }, { xPercent: 120, duration: 1.2, ease: "power2.inOut" }, "-=0.9")
    },
    { scope: ref, dependencies: [still] },
  )

  return (
    <section ref={ref} className="relative -mt-20 flex min-h-svh items-center overflow-hidden pt-20">
      {!still && (
        // One screen tall, not the section: on phones the section grows as the font and photo load,
        // which would move the slit (a layout shift).
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-20 h-svh">
          <div className="hero-bar-top absolute inset-x-0 top-0 h-1/2 bg-background" />
          <div className="hero-bar-bottom absolute inset-x-0 bottom-0 h-1/2 bg-background" />
          <div className="hero-slit absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-primary shadow-[0_0_24px_4px] shadow-primary/70" />
        </div>
      )}
      {/* blueprint grid: 40px lines in the brand red at 10%, fading out toward the bottom */}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity: glow }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklch, var(--primary) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklch, var(--primary) 10%, transparent) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "linear-gradient(to bottom, black 55%, transparent)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(40rem 24rem at 74% 48%, color-mix(in oklch, var(--primary) 14%, transparent), transparent 70%)",
          }}
        />
      </motion.div>

      {/* vertical rail (editorial detail) */}
      <p className="pointer-events-none absolute top-1/2 left-5 hidden origin-left -translate-y-1/2 -rotate-90 font-mono text-[10px] tracking-[0.35em] text-muted-foreground uppercase xl:block">
        Classic ThinkPads — 2010 / 2020
      </p>

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[1.1fr_1fr]">
        <motion.div style={{ y: textY, opacity: fade }}>
          <motion.p
            className="font-mono text-xs tracking-[0.25em] text-primary uppercase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: wait }}
          >
            Pre-owned · Tested · Ready for work
          </motion.p>
          <h1
            aria-label="Built for work. Finished in red."
            className="mt-5 text-[clamp(2.75rem,5.6vw,4rem)] leading-[1.05] font-bold tracking-[-0.03em]"
          >
            {/* React Bits SplitText: letters rise out of a mask on load */}
            {["Built for work.", "Finished in red."].map((line, i) => (
              // SplitText renders inline-block, so each line gets its own block wrapper
              <span key={line} className="block">
              <SplitText
                text={line}
                tag="span"
                aria="hidden"
                splitType="chars"
                mask
                textAlign="left"
                trigger="load"
                delay={30}
                duration={1.2}
                ease="expo.out"
                from={{ yPercent: 200, rotation: 12, scaleY: 1.6 }}
                to={{ yPercent: 0, rotation: 0, scaleY: 1, delay: wait + i * 0.3 }}
                // letters pivot on their bottom-left corner; set in CSS, not in the tween, because GSAP
                // reading transform-origin per letter forces a layout for each one
                className={cn("pb-[0.07em] [&_.split-char]:origin-bottom-left", i === 1 && "text-primary")}
              />
              </span>
            ))}
          </h1>
          <motion.p
            className="mt-6 max-w-md text-pretty text-muted-foreground sm:text-lg"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: wait + 0.35 }}
          >
            ThinkPads and ThinkCentres from the decade they got everything right — plus the displays,
            TrackPoint keyboards, mice and bags that go with them.
          </motion.p>
          <motion.div
            className="mt-9 flex flex-wrap gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: wait + 0.45 }}
          >
            <Button size="lg" className="h-11 px-6" asChild>
              <Link to="/shop?category=laptops" onClick={signInFirst("/shop?category=laptops")}>
                Shop Laptops
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-11 px-6" asChild>
              <Link to="/shop" onClick={signInFirst("/shop")}>
                Browse Everything
              </Link>
            </Button>
          </motion.div>

          {products && (
            <motion.dl
              className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t pt-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: wait + 0.6 }}
            >
              <div>
                <dt className="text-xs text-muted-foreground">Machines</dt>
                <dd className="font-mono text-3xl tabular-nums">
                  <CountUp value={products.length} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">ThinkPads</dt>
                <dd className="font-mono text-3xl tabular-nums">
                  <CountUp value={products.filter((p) => p.category === "laptops").length} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Years covered</dt>
                <dd className="font-mono text-3xl tabular-nums">
                  <CountUp value={11} />
                </dd>
              </div>
            </motion.dl>
          )}
        </motion.div>

        {/* entrance (outer, GSAP) + scroll-linked tilt/zoom (inner, Motion) */}
        <div className="hero-art">
          <motion.div style={{ scale: artScale, y: artY, rotateX: artTilt, transformPerspective: 1200 }}>
            {/* Hero photo: the ThinkPad 25 (links to its page once products load) */}
            <Link
              to={tp25 ? `/products/${tp25.id}` : "/shop?category=laptops"}
              className="group relative mx-auto block w-full max-w-[34rem] rounded-3xl md:w-[118%] md:max-w-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <img
                src={HERO_IMAGE.src}
                srcSet={HERO_IMAGE.srcSet}
                sizes={HERO_IMAGE.sizes}
                alt="ThinkPad 25, 25th-anniversary edition"
                width={HERO_IMAGE.width}
                height={HERO_IMAGE.height}
                fetchPriority="high"
                className="relative w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.55)] transition-transform duration-700 ease-(--ease-out) group-hover:-rotate-1 group-hover:scale-[1.02]"
              />
              {!still && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ mask: `url(${HERO_IMAGE.src}) center / contain no-repeat` }}
                >
                  <span className="hero-sweep absolute inset-0 bg-linear-to-r from-transparent via-white/45 to-transparent mix-blend-overlay" />
                </span>
              )}
              <span className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-background/70 px-3 py-1.5 text-xs whitespace-nowrap backdrop-blur-md">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                ThinkPad 25 · 2017 limited edition
              </span>
            </Link>
          </motion.div>
        </div>
      </div>

      {/* scroll cue */}
      <motion.div
        aria-hidden
        style={{ opacity: fade }}
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 sm:flex"
      >
        <span className="font-mono text-[10px] tracking-[0.3em] text-muted-foreground uppercase">Scroll</span>
        <span className="scroll-cue h-10 w-px origin-top bg-foreground/40" />
      </motion.div>
    </section>
  )
}
