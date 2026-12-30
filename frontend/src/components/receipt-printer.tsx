import { CircleCheckIcon, Loader2Icon } from "lucide-react"
import { motion } from "motion/react"
import { useState, type ReactNode } from "react"
import { Logo } from "@/components/logo"

const STATUS = {
  processing: "Processing your order",
  printing: "Printing your receipt",
  complete: "Order confirmed",
}

/** The paper comes out in ten pushes; each eases in and out, so it seems to stop after every line. */
const FEED = Array.from({ length: 11 }, (_, push) => `${push * 10 - 100}%`)

/**
 * The printer at the end of checkout. Without a receipt the order is still being processed;
 * once there is one, the paper feeds out and the order shows as confirmed.
 */
export function ReceiptPrinter({
  screen,
  action,
  receipt,
}: {
  /** Shown on the printer's screen, above the status. */
  screen: ReactNode
  /** Button on the case, next to the logo. */
  action?: ReactNode
  receipt?: ReactNode
}) {
  const [printed, setPrinted] = useState(false)
  const stage = !receipt ? "processing" : printed ? "complete" : "printing"
  return (
    <div className="w-full max-w-md text-left">
      {/* "dark": the case is black in both themes, like a ThinkPad */}
      <div className="dark relative rounded-[1.5rem] border border-black/60 bg-secondary p-3 pb-8 text-foreground shadow-[0_20px_36px_-20px_rgb(0_0_0/0.55),0_6px_14px_-8px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.14)]">
        <div className="flex h-10 items-start justify-between pl-1">
          <Logo />
          {action}
        </div>
        <div className="space-y-4 rounded-xl border border-black bg-background p-4 font-mono text-xs shadow-[inset_0_2px_12px_rgb(0_0_0/0.6)]">
          {screen}
          <p role="status">
            <span key={stage} className="flex animate-enter items-center gap-2 text-muted-foreground">
              {stage === "complete" ? (
                <CircleCheckIcon className="size-4 text-success" aria-hidden />
              ) : (
                <Loader2Icon className="size-4 animate-spin" aria-hidden />
              )}
              {STATUS[stage]}
            </span>
          </p>
        </div>
        <div aria-hidden className="absolute inset-x-6 bottom-3 h-2 rounded-sm bg-black" />
      </div>

      {/* Starts halfway down the slot and hides the paper that hasn't come out yet */}
      <div className="relative -mt-4 overflow-hidden px-8 pb-8">
        {receipt && (
          <>
            {/* With reduced motion the app's MotionConfig skips the feed, and this still reports completion. */}
            <motion.div
              // -mt-2: the receipt's torn top edge stays inside the slot
              className="-mt-2 will-change-transform"
              initial={{ y: "-100%" }}
              animate={{ y: FEED }}
              transition={{ duration: 1.75, ease: [0.77, 0, 0.175, 1] }}
              onAnimationComplete={() => setPrinted(true)}
            >
              {receipt}
            </motion.div>
            <div aria-hidden className="absolute inset-x-8 -top-1 h-2 bg-black/75 blur-[6px]" />
          </>
        )}
      </div>
    </div>
  )
}
