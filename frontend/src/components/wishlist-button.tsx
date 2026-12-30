import { HeartIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useRequireAccount } from "@/lib/auth-dialog"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useWishlist } from "@/lib/wishlist"

const SIGN_IN_REASON = "Sign in or create an account to save items to your wishlist."

export function WishlistButton({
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
  const wishlist = useWishlist()
  const requireAccount = useRequireAccount()
  const saved = wishlist.has(product.id)

  return (
    <Button
      type="button"
      variant={saved ? "default" : "outline"}
      size={showLabel ? "lg" : "icon-sm"}
      aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`}
      aria-pressed={saved}
      className={cn(
        "relative z-10",
        !showLabel && "rounded-full shadow-sm backdrop-blur",
        !showLabel && !saved && "bg-background/85",
        iconOnlyOnMobile && "max-sm:size-14! max-sm:gap-0 max-sm:rounded-full max-sm:px-0",
        className,
      )}
      onClick={() =>
        requireAccount(() => {
          wishlist.toggle(product)
          if (saved) toast.success(`Removed ${product.name} from your wishlist`)
          else toast.success(`Saved ${product.name} to your wishlist`)
        }, SIGN_IN_REASON)
      }
    >
      <HeartIcon
        data-icon={showLabel && !iconOnlyOnMobile ? "inline-start" : undefined}
        className={cn(saved && "fill-current", iconOnlyOnMobile && "max-sm:size-6")}
      />
      {showLabel && (
        <span className={cn(iconOnlyOnMobile && "max-sm:hidden")}>{saved ? "Saved to Wishlist" : "Add to Wishlist"}</span>
      )}
    </Button>
  )
}
