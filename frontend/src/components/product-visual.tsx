import { useState } from "react"
import { ProductArt } from "@/components/product-art"
import { categoryStyle } from "@/lib/categories"
import { imageSrcSet, resolveImageUrl, scaleSizes } from "@/lib/images"
import { cn } from "@/lib/utils"

/**
 * Product image if there is one (and it loads), otherwise the category
 * illustration on a subtle dot-grid backdrop.
 */
export function ProductVisual({
  category,
  imageUrl,
  alt = "",
  className,
  artClassName,
  animated,
  imageClassName,
  sizes,
  photoScale = 0.86,
  priority = false,
}: {
  category: string
  imageUrl?: string | null
  alt?: string
  className?: string
  artClassName?: string
  animated?: boolean
  imageClassName?: string
  /**
   * How wide this box is drawn, as an <img sizes> value (e.g. "64px"), so the
   * browser picks the smallest copy from the srcset that still looks sharp.
   * The default 7% padding is taken off here.
   */
  sizes?: string
  /**
   * How much of the box's width the photo really covers: 0.86 for the default
   * p-[7%] padding; pass your own with a different padding in imageClassName, and
   * less in boxes wider than the photo (object-contain letterboxes it).
   */
  photoScale?: number
  /**
   * The page's main image (likely its LCP): load it immediately at high
   * priority instead of lazily.
   */
  priority?: boolean
}) {
  // Remember which URL failed, so a new URL gets a fresh attempt.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const src = resolveImageUrl(imageUrl)
  const showImage = src && failedUrl !== src

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-muted/60 text-foreground/80",
        className,
      )}
      style={{
        ...categoryStyle(category),
        // category-coloured glow + subtle dot grid (also behind cut-out product photos)
        backgroundImage:
          "radial-gradient(ellipse at 50% 65%, color-mix(in oklch, var(--accent) 22%, transparent), transparent 70%), radial-gradient(circle, color-mix(in oklch, var(--foreground) 9%, transparent) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 14px 14px",
      }}
    >
      {showImage ? (
        <img
          src={src}
          srcSet={imageSrcSet(imageUrl)}
          sizes={sizes && scaleSizes(sizes, photoScale)}
          alt={alt}
          width={800}
          height={600}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onError={() => setFailedUrl(src)}
          className={cn("size-full object-contain p-[7%] drop-shadow-2xl", imageClassName)}
        />
      ) : (
        <ProductArt category={category} animated={animated} className={cn("w-3/5", artClassName)} />
      )}
    </div>
  )
}
