import { GitCompareArrowsIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { COMPARE_LIMIT } from "@/lib/comparison"
import { useCompare } from "@/lib/compare"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

export function CompareButton({
  product,
  showLabel = false,
  iconOnlyOnMobile = false,
  className,
}: {
  product: Product
  showLabel?: boolean
  iconOnlyOnMobile?: boolean
  className?: string
}) {
  const comparison = useCompare()
  const selected = comparison.has(product.id)

  function toggle() {
    const result = comparison.toggle(product)
    if (result === "limit") {
      toast.error(`You can compare up to ${COMPARE_LIMIT} products. Remove one first.`)
    } else if (result === "removed") {
      toast.success(`Removed ${product.name} from comparison`)
    } else {
      toast.success(`Added ${product.name} to comparison`)
    }
  }

  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      size={showLabel ? "lg" : "icon-sm"}
      aria-label={`Compare ${product.name}`}
      aria-pressed={selected}
      className={cn(
        "relative z-10",
        !showLabel && "rounded-full shadow-sm backdrop-blur",
        !showLabel && !selected && "bg-background/85",
        iconOnlyOnMobile && "max-sm:size-14! max-sm:gap-0 max-sm:rounded-full max-sm:px-0",
        className,
      )}
      onClick={toggle}
    >
      <GitCompareArrowsIcon
        data-icon={showLabel && !iconOnlyOnMobile ? "inline-start" : undefined}
        className={iconOnlyOnMobile ? "max-sm:size-6" : undefined}
      />
      {showLabel && <span className={cn(iconOnlyOnMobile && "max-sm:hidden")}>Compare</span>}
    </Button>
  )
}
