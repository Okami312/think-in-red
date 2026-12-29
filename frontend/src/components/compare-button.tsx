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
  className,
}: {
  product: Product
  showLabel?: boolean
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
        className,
      )}
      onClick={toggle}
    >
      <GitCompareArrowsIcon data-icon={showLabel ? "inline-start" : undefined} />
      {showLabel && "Compare"}
    </Button>
  )
}
