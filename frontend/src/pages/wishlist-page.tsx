import { HeartIcon, LockIcon } from "lucide-react"
import { Link } from "react-router"
import { ProductGrid } from "@/components/product-grid"
import { Seo } from "@/components/seo"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth"
import { useAuthDialog } from "@/lib/auth-dialog"
import { useWishlist } from "@/lib/wishlist"

const SIGN_IN_REASON = "Sign in or create an account to view your wishlist."

export function WishlistPage() {
  const auth = useAuth()
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Seo
        title={auth.account ? "Your Wishlist" : "Sign In to Your Wishlist"}
        description="Machines and gear you saved to your ThinkInRed wishlist in this browser."
        noIndex
      />
      {auth.account ? <WishlistContents /> : <SignInToWishlist />}
    </div>
  )
}

function SignInToWishlist() {
  const { open } = useAuthDialog()

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <LockIcon className="size-5" aria-hidden />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Sign in to view your wishlist</h1>
      <p className="text-muted-foreground">Save the machines you’re interested in and find them here on any visit in this browser.</p>
      <div className="flex gap-2">
        <Button onClick={() => open({ reason: SIGN_IN_REASON })}>Sign In</Button>
        <Button variant="outline" onClick={() => open({ mode: "register", reason: SIGN_IN_REASON })}>
          Create Account
        </Button>
      </div>
      <Link to="/shop" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to the shop
      </Link>
    </div>
  )
}

function WishlistContents() {
  const { items, count } = useWishlist()
  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-space-grotesk text-xs tracking-[0.25em] text-primary uppercase">Saved items</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Your wishlist</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {count === 0 ? "Nothing saved yet." : `${count} saved item${count === 1 ? "" : "s"}`}
          </p>
        </div>
        {count > 0 && (
          <Button variant="outline" asChild>
            <Link to="/shop">Continue shopping</Link>
          </Button>
        )}
      </header>

      {count === 0 ? <EmptyWishlist /> : <ProductGrid products={items} priorityCount={4} />}
    </>
  )
}

function EmptyWishlist() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <HeartIcon className="size-6" aria-hidden />
      </span>
      <div>
        <h2 className="text-xl font-semibold">Your wishlist is empty</h2>
        <p className="mt-1 text-sm text-muted-foreground">Select the heart on any product to keep it here.</p>
      </div>
      <Button asChild>
        <Link to="/shop">Browse the shop</Link>
      </Button>
    </div>
  )
}
