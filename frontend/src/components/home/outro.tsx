import { useGSAP } from "@gsap/react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useReducedMotion } from "motion/react"
import { useRef } from "react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"

gsap.registerPlugin(ScrollTrigger, useGSAP)

const WORD = "THINK IN RED"
// weight and tracking are set here on both layers, so the red <p> lines up with the outlined <h2>
const TYPE = "text-[12.5vw] leading-[0.85] font-bold tracking-[-0.06em] whitespace-nowrap"

// Both layers are split the same way so per-letter spans line up exactly (splitting drops kerning).
const letters = (className?: string) =>
  [...WORD].map((ch, i) => (
    <span key={i} aria-hidden className={"inline-block " + (className ?? "")}>
      {ch === " " ? " " : ch}
    </span>
  ))

/**
 * Closing wordmark. Pinned while you scroll: red letters crash down onto their
 * outlines one by one, a red flash floods the screen, then the wordmark settles
 * with a glow and the call to action rises in.
 */
export function Outro() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()

  useGSAP(
    (_context, contextSafe) => {
      if (reduce) return
      const q = gsap.utils.selector(ref)
      let ro: ResizeObserver | undefined
      let timer = 0

      // Built only when the visitor scrolls near: this sits at the bottom of the page, so its
      // measuring and pinning stay out of the initial load (and the sections above have settled).
      const build = contextSafe!(() => {
        // Read every animated element's transform in one batch before any tween writes styles;
        // otherwise each letter's read follows the previous letter's write and forces its own layout.
        q(".outro-ghost, .outro-char, .outro-word, .outro-fill, .outro-cta").forEach((el: Element) => gsap.getProperty(el, "x"))
        const tl = gsap.timeline({
          defaults: { ease: "power4.in" },
          scrollTrigger: { trigger: ref.current, start: "top top", end: "+=140%", pin: true, scrub: 0.8 },
        })
        tl.from(q(".outro-ghost"), { opacity: 0, scale: 1.15, duration: 0.6, ease: "power2.out" })
          .from(
            q(".outro-char"),
            {
              yPercent: -160,
              scale: 2.6,
              opacity: 0,
              rotation: () => gsap.utils.random(-25, 25),
              filter: "blur(12px)",
              stagger: { each: 0.12, from: "random" },
              duration: 0.5,
            },
            "<0.2",
          )
          .fromTo(q(".outro-flash"), { opacity: 0 }, { opacity: 0.9, duration: 0.08, ease: "none" })
          .to(q(".outro-flash"), { opacity: 0, duration: 0.5, ease: "power2.out" })
          .fromTo(q(".outro-word"), { x: -14 }, { x: 0, duration: 0.3, ease: "elastic.out(1.4, 0.3)", immediateRender: false }, "<")
          .to(
            q(".outro-fill"),
            { textShadow: "0 0 60px color-mix(in oklch, var(--primary) 60%, transparent)", duration: 0.6 },
            "<",
          )
          .from(q(".outro-cta"), { y: 40, opacity: 0, duration: 0.5, ease: "power3.out" }, "<0.1")

        // Content above can still change height later (late images); re-measure the pin then.
        // A refresh measures the whole page, so wait until the height settles and only refresh on a real change.
        let height: number | undefined
        ro = new ResizeObserver(([entry]) => {
          const next = Math.round(entry.contentRect.height)
          if (height === undefined || next === height) {
            height = next
            return
          }
          height = next
          clearTimeout(timer)
          timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
        })
        ro.observe(document.body)
      })

      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return
          io.disconnect()
          build()
        },
        { rootMargin: "0px 0px 150% 0px" },
      )
      io.observe(ref.current!)
      return () => {
        io.disconnect()
        ro?.disconnect()
        clearTimeout(timer)
      }
    },
    { scope: ref, dependencies: [reduce] },
  )

  return (
    <section ref={ref} className="relative flex min-h-svh flex-col justify-center overflow-hidden py-16">
      <div aria-hidden className="outro-flash pointer-events-none absolute inset-0 bg-primary opacity-0" />
      <div className="outro-word relative mx-auto w-fit px-2 select-none">
        <h2
          aria-label={WORD}
          className={TYPE + " outro-ghost text-transparent"}
          style={{ WebkitTextStroke: "1px color-mix(in oklch, var(--foreground) 30%, transparent)" }}
        >
          {letters()}
        </h2>
        <p aria-hidden className={TYPE + " outro-fill absolute inset-0 origin-center px-2 text-primary"}>
          {letters("outro-char")}
        </p>
      </div>
      <div className="outro-cta relative mx-auto mt-12 flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-4">
        <p className="max-w-sm text-pretty text-muted-foreground">
          Every machine is tested and cleaned before it ships. Find the one you’ve been looking for.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" className="h-11 px-6" asChild>
            <Link to="/shop">Browse the Catalog</Link>
          </Button>
          <Button size="lg" variant="outline" className="h-11 px-6" asChild>
            <Link to="/shop?category=laptops">Shop Laptops</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
