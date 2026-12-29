import { HeartIcon, LayoutDashboardIcon, LogInIcon, LogOutIcon, PackageIcon, StoreIcon, TagIcon } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import { useWishlist } from "@/lib/wishlist"

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase() || "?"
}

/** Top-bar account control, next to the cart: "Sign In" for guests, an account menu after. */
export function AccountMenu() {
  const auth = useAuth()
  const { open } = useAuthDialog()
  const wishlist = useWishlist()

  if (!auth.account) {
    return (
      <Button variant="outline" size="sm" onClick={() => open()} aria-label="Sign in">
        <LogInIcon data-icon="inline-start" />
        <span className="hidden sm:inline">Sign In</span>
      </Button>
    )
  }

  const { account } = auth
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full font-mono text-xs" aria-label={`Account: ${account.name}`}>
          {initials(account.name)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span className="truncate">{account.name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{account.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/orders">
            <PackageIcon />
            Order History
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/wishlist">
            <HeartIcon />
            Wishlist
            {wishlist.count > 0 && (
              <span className="ml-auto rounded-full bg-primary px-1.5 font-mono text-[0.7rem] text-primary-foreground tabular-nums">
                {wishlist.count > 99 ? "99+" : wishlist.count}
              </span>
            )}
          </Link>
        </DropdownMenuItem>
        {auth.isAdmin ? (
          <DropdownMenuItem asChild>
            <Link to="/admin">
              <LayoutDashboardIcon />
              Admin Panel
            </Link>
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <Link to="/sell">
                <StoreIcon />
                My Listings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/sell?new=1">
                <TagIcon />
                Sell an Item
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={auth.logout}>
          <LogOutIcon />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
