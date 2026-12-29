import { HouseIcon, RefreshCwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ServerErrorPage({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-16 text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, color-mix(in oklch, var(--primary) 12%, transparent), transparent 60%)",
        }}
      />
      <div className="relative w-full max-w-lg text-center">
        <div role="img" aria-label="ThinkInRed" className="flex items-center justify-center gap-2">
          <span className="relative flex size-9 items-center justify-center rounded-[10px] bg-foreground">
            <span className="size-2.5 rounded-full bg-primary" />
          </span>
          <span className="text-xl font-semibold tracking-tight">
            ThinkIn<span className="text-primary">Red</span>
          </span>
        </div>

        <p className="mt-10 text-8xl leading-none font-bold tracking-[-0.08em] text-primary sm:text-9xl">500</p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Something went wrong.</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          This page couldn’t be displayed. Try again, or head back to the shop—your browser-saved cart, wishlist and
          history will still be here.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" className="h-11 rounded-full px-6" onClick={onRetry}>
            <RefreshCwIcon data-icon="inline-start" />
            Try Again
          </Button>
          <Button size="lg" variant="outline" className="h-11 rounded-full px-6" asChild>
            <a href="/">
              <HouseIcon data-icon="inline-start" />
              Back to Home
            </a>
          </Button>
        </div>
      </div>
    </main>
  )
}
