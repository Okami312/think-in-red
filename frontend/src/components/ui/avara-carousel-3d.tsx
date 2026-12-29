import { gsap } from "gsap"
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react"
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { Link } from "react-router"
import { ProductVisual } from "@/components/product-visual"
import { Button } from "@/components/ui/button"
import { useMediaQuery } from "@/lib/use-media-query"
import { cn } from "@/lib/utils"

/** Adapted from Carousel 3D by @algorizetech — https://21st.dev/@algorizetech/components/avara-carousel-3d */

export interface CarouselItem {
  id: string
  title: string
  category: string
  image: string | null
  description?: string
  price?: string
  href?: string
  /** Category illustration fallback and accent colour. */
  categorySlug?: string
}

export interface ThreeDCarouselProps extends React.HTMLAttributes<HTMLDivElement> {
  items: CarouselItem[]
  /** Autoplay is opt-in; visitors can also start it with the play button. */
  autoPlay?: boolean
  autoPlayInterval?: number
  showArrows?: boolean
  showDots?: boolean
}

type Slot = {
  x: number
  z: number
  scale: number
  rotateY: number
  zIndex: number
  opacity: number
}

const DRAG_THRESHOLD = 50

function offsetFor(index: number, activeIndex: number, total: number) {
  let offset = (index - activeIndex) % total
  if (offset > Math.floor(total / 2)) offset -= total
  if (offset < -Math.floor(total / 2)) offset += total
  return offset
}

function slotFor(offset: number, spacing: number): Slot {
  const distance = Math.abs(offset)
  return {
    x: offset * spacing,
    z: -distance * 140,
    scale: offset === 0 ? 1 : Math.max(0.7, 1 - distance * 0.15),
    rotateY: offset * -22,
    zIndex: 30 - distance * 10,
    opacity: offset === 0 ? 1 : Math.max(0.3, 1 - distance * 0.35),
  }
}

function outerTransform(slot: Slot) {
  return `translate3d(${slot.x}px, 0, ${slot.z}px) rotateY(${slot.rotateY}deg) scale(${slot.scale})`
}

function CarouselCard({
  item,
  index,
  activeIndex,
  total,
  spacing,
  reduceMotion,
  onSelect,
  onDragEnd,
}: {
  item: CarouselItem
  index: number
  activeIndex: number
  total: number
  spacing: number
  reduceMotion: boolean
  onSelect: () => void
  onDragEnd: (offsetX: number) => void
}) {
  const offset = offsetFor(index, activeIndex, total)
  const isCenter = offset === 0
  const hidden = Math.abs(offset) > 2
  const slot = useMemo(() => slotFor(offset, spacing), [offset, spacing])
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const renderedSlot = useRef(slot)
  const tweenRef = useRef<gsap.core.Tween | null>(null)
  const drag = useRef({ active: false, pointerId: 0, startX: 0, startY: 0, dragging: false })
  const suppressClick = useRef(false)
  const [initialStyle] = useState<CSSProperties>(() => {
    const initial = slotFor(offset, 220)
    return { transform: outerTransform(initial), zIndex: initial.zIndex, opacity: initial.opacity }
  })

  const paint = useCallback((next: Slot) => {
    const element = outerRef.current
    if (!element) return
    element.style.transform = outerTransform(next)
    element.style.zIndex = String(Math.round(next.zIndex))
    element.style.opacity = String(next.opacity)
    renderedSlot.current = next
  }, [])

  const animateTo = useCallback(
    (target: Slot, duration = 0.7) => {
      tweenRef.current?.kill()
      const from = { ...renderedSlot.current }
      const playhead = { value: 0 }
      const tween = gsap.to(playhead, {
        value: 1,
        duration: reduceMotion ? 0 : duration,
        ease: "power3.out",
        onUpdate: () => {
          const t = playhead.value
          paint({
            x: from.x + (target.x - from.x) * t,
            z: from.z + (target.z - from.z) * t,
            scale: from.scale + (target.scale - from.scale) * t,
            rotateY: from.rotateY + (target.rotateY - from.rotateY) * t,
            zIndex: from.zIndex + (target.zIndex - from.zIndex) * t,
            opacity: from.opacity + (target.opacity - from.opacity) * t,
          })
        },
        onComplete: () => paint(target),
      })
      tweenRef.current = tween
      return tween
    },
    [paint, reduceMotion],
  )

  useLayoutEffect(() => {
    const tween = animateTo(slot)
    return () => {
      tween.kill()
    }
  }, [slot, animateTo])

  function tiltInner(rotationX: number, rotationY: number, scale: number) {
    if (!innerRef.current) return
    innerRef.current.style.transform = `rotateX(${rotationX}deg) rotateY(${rotationY}deg) scale(${scale})`
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (!isCenter || total < 2 || event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    suppressClick.current = false
    tweenRef.current?.kill()
    drag.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLAnchorElement>) {
    const current = drag.current
    if (current.active && current.pointerId === event.pointerId) {
      const deltaX = event.clientX - current.startX
      const deltaY = event.clientY - current.startY
      if (!current.dragging && Math.hypot(deltaX, deltaY) < 4) return
      current.dragging = true
      suppressClick.current = true
      tweenRef.current?.kill()
      paint({ ...renderedSlot.current, x: deltaX * 0.2 })
      return
    }

    if (event.pointerType === "touch" || reduceMotion || !innerRef.current) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - (rect.left + rect.width / 2)
    const y = event.clientY - (rect.top + rect.height / 2)
    tiltInner(Math.max(-10, Math.min(10, (y / 150) * -10)), Math.max(-10, Math.min(10, (x / 150) * 10)), isCenter ? 1.02 : 1.05)
  }

  function finishDrag(event: ReactPointerEvent<HTMLAnchorElement>, cancelled = false) {
    const current = drag.current
    if (!current.active || current.pointerId !== event.pointerId) return
    const distance = event.clientX - current.startX
    const dragged = current.dragging
    current.active = false
    current.dragging = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (!dragged) return

    if (!cancelled && Math.abs(distance) >= DRAG_THRESHOLD) {
      onDragEnd(distance)
    } else {
      animateTo(slot, 0.45)
    }
  }

  return (
    <div
      ref={outerRef}
      aria-hidden={hidden}
      style={{ ...initialStyle, visibility: hidden ? "hidden" : "visible" }}
      className={cn(
        "absolute inset-0 m-auto h-[340px] w-[260px] sm:h-[400px] sm:w-[320px] md:h-[420px] md:w-[360px]",
        hidden && "pointer-events-none",
      )}
    >
      <Link
        to={item.href ?? "#"}
        aria-label={isCenter ? `View ${item.title}` : `Show ${item.title}`}
        aria-current={isCenter ? "true" : undefined}
        tabIndex={hidden ? -1 : 0}
        draggable={false}
        onClick={(event) => {
          if (suppressClick.current) {
            event.preventDefault()
            suppressClick.current = false
          } else if (!isCenter) {
            event.preventDefault()
            onSelect()
          } else if (!item.href) {
            event.preventDefault()
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishDrag(event)}
        onPointerCancel={(event) => finishDrag(event, true)}
        onPointerLeave={() => tiltInner(0, 0, 1)}
        className={cn(
          "block size-full rounded-3xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          isCenter ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        )}
        style={{ touchAction: isCenter ? "pan-y" : "auto" }}
      >
        <div
          ref={innerRef}
          className={cn(
            "size-full overflow-hidden rounded-3xl bg-card shadow-[0_24px_48px_-24px_rgb(0_0_0/0.35)] [transform-style:preserve-3d]",
            !isCenter && "opacity-90",
          )}
          style={{
            transform: "rotateX(0deg) rotateY(0deg) scale(1)",
            transition: reduceMotion ? "none" : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <div className="relative size-full overflow-hidden">
            <ProductVisual
              category={item.categorySlug ?? "other"}
              imageUrl={item.image}
              alt={item.title}
              sizes="360px"
              priority={isCenter}
              className="size-full"
              imageClassName="p-[7%]"
              photoScale={0.86}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end p-6 text-white">
              <span className="mb-2 w-fit rounded-full bg-primary/90 px-3 py-1 text-xs font-semibold tracking-wider whitespace-nowrap uppercase shadow-sm backdrop-blur-md">
                {item.category}
              </span>
              <h3 className="text-xl leading-snug font-semibold tracking-tight md:text-2xl">{item.title}</h3>
              {item.price && <p className="mt-1 font-mono text-sm font-medium">{item.price}</p>}
              {item.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-200">{item.description}</p>}
            </div>
          </div>
        </div>
      </Link>
    </div>
  )
}

export const ThreeDCarousel = forwardRef<HTMLDivElement, ThreeDCarouselProps>(function ThreeDCarousel(
  {
    items,
    autoPlay = false,
    autoPlayInterval = 4000,
    showArrows = true,
    showDots = true,
    className,
    ...props
  },
  ref,
) {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)")
  const hintId = useId()
  const compact = useMediaQuery("(max-width: 639px)")
  const spacing = compact ? 120 : 220
  const [activeState, setActiveState] = useState(0)
  const [isPlaying, setIsPlaying] = useState(autoPlay)
  const [isHovered, setIsHovered] = useState(false)
  const [isFocusPaused, setIsFocusPaused] = useState(false)
  const total = items.length
  const activeIndex = total === 0 ? 0 : activeState % total

  const handleNext = useCallback(() => {
    setActiveState((current) => (total === 0 ? 0 : (current + 1) % total))
  }, [total])

  const handlePrev = useCallback(() => {
    setActiveState((current) => (total === 0 ? 0 : (current - 1 + total) % total))
  }, [total])

  useEffect(() => {
    if (!showArrows || !isPlaying || reduceMotion || isHovered || isFocusPaused || total < 2) return
    const timer = setInterval(() => {
      if (!document.hidden) handleNext()
    }, autoPlayInterval)
    return () => clearInterval(timer)
  }, [showArrows, isPlaying, reduceMotion, isHovered, isFocusPaused, total, handleNext, autoPlayInterval])

  if (total === 0) return null

  const ariaLabel = props["aria-label"] ?? "3D carousel"

  return (
    <div
      {...props}
      ref={ref}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      aria-describedby={hintId}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault()
          handlePrev()
        } else if (event.key === "ArrowRight") {
          event.preventDefault()
          handleNext()
        }
      }}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsFocusPaused(false)
      }}
      className={cn(
        "relative flex h-[540px] w-full flex-col items-center justify-center overflow-hidden py-6 select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:h-[620px]",
        className,
      )}
    >
      <p id={hintId} className="sr-only">
        Use the previous and next buttons, pagination dots, or left and right arrow keys to browse. Drag the center card
        horizontally to change slides.
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        Slide {activeIndex + 1} of {total}: {items[activeIndex].title}
      </p>

      <div className="relative flex h-[360px] w-full max-w-5xl items-center justify-center [perspective:1200px] [transform-style:preserve-3d] sm:h-[400px] md:h-[420px]">
        {items.map((item, index) => (
          <CarouselCard
            key={item.id}
            item={item}
            index={index}
            activeIndex={activeIndex}
            total={total}
            spacing={spacing}
            reduceMotion={reduceMotion}
            onSelect={() => setActiveState(index)}
            onDragEnd={(offsetX) => {
              if (offsetX < -DRAG_THRESHOLD) handleNext()
              else if (offsetX > DRAG_THRESHOLD) handlePrev()
            }}
          />
        ))}
      </div>

      {showArrows && (
        <div className="relative z-40 mt-2 flex items-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="rounded-full bg-card shadow-md"
            aria-label="Previous slide"
            disabled={total < 2}
            onClick={handlePrev}
          >
            <ChevronLeftIcon className="size-5" />
          </Button>
          {!reduceMotion && total > 1 && (
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              className="rounded-full bg-card shadow-md"
              aria-label={isPlaying ? "Pause autoplay" : "Start autoplay"}
              onClick={() => {
                setIsFocusPaused(false)
                setIsPlaying((current) => !current)
              }}
            >
              {isPlaying ? <PauseIcon className="size-5" /> : <PlayIcon className="size-5" />}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="rounded-full bg-card shadow-md"
            aria-label="Next slide"
            disabled={total < 2}
            onClick={handleNext}
          >
            <ChevronRightIcon className="size-5" />
          </Button>
        </div>
      )}

      {showDots && total > 1 && (
        <div className="relative z-40 mt-4 flex items-center gap-2 rounded-full bg-card p-2 shadow-md">
          {items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveState(index)}
              aria-label={`Go to slide ${index + 1}: ${item.title}`}
              aria-current={index === activeIndex ? "true" : undefined}
              className={cn(
                "size-2 cursor-pointer rounded-full bg-foreground/20 transition-[background-color,scale] duration-500 hover:bg-foreground/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
                index === activeIndex && "scale-125 bg-primary",
              )}
            />
          ))}
        </div>
      )}
    </div>
  )
})

ThreeDCarousel.displayName = "ThreeDCarousel"

export default ThreeDCarousel
