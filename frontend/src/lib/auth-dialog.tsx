import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react"
import type { AuthMode } from "@/components/auth-dialog"
import { useAuth } from "@/lib/auth"

// The forms (and zod / react-hook-form) download the first time the modal
// opens, instead of with every page.
const AuthDialog = lazy(() => import("@/components/auth-dialog").then((m) => ({ default: m.AuthDialog })))

export type OpenAuthOptions = {
  mode?: AuthMode
  /** Why we're asking, e.g. "Sign in to add items to your cart." */
  reason?: string
  /** Runs once the visitor has signed in or created an account. */
  onSuccess?: () => void
}

type AuthDialogState = { open: (options?: OpenAuthOptions) => void }

const AuthDialogContext = createContext<AuthDialogState | null>(null)

/** Hosts the one sign-in / create-account modal, so anything can open it. */
export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [options, setOptions] = useState<OpenAuthOptions>({})
  /** Bumped on each open to remount the dialog: fresh forms, requested mode. */
  const [session, setSession] = useState(0)
  // Held in a ref so a re-render can't drop the callback mid-submit.
  const onSuccess = useRef<(() => void) | undefined>(undefined)

  const open = useCallback((next: OpenAuthOptions = {}) => {
    onSuccess.current = next.onSuccess
    setOptions(next)
    setSession((n) => n + 1)
    setOpen(true)
  }, [])

  const handleSuccess = useCallback(() => {
    setOpen(false)
    const run = onSuccess.current
    onSuccess.current = undefined
    run?.()
  }, [])

  const value = useMemo(() => ({ open }), [open])
  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      {session > 0 && (
        <Suspense fallback={null}>
          <AuthDialog
            key={session}
            open={isOpen}
            onOpenChange={setOpen}
            initialMode={options.mode ?? "signin"}
            reason={options.reason}
            onSuccess={handleSuccess}
          />
        </Suspense>
      )}
    </AuthDialogContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuthDialog() {
  const ctx = useContext(AuthDialogContext)
  if (!ctx) throw new Error("useAuthDialog must be used inside <AuthDialogProvider>")
  return ctx
}

/**
 * Wraps an action that needs an account: runs it straight away when signed
 * in, otherwise opens the sign-in modal and runs it after signing in.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useRequireAccount() {
  const { isAuthenticated } = useAuth()
  const { open } = useAuthDialog()
  return useCallback(
    (action: () => void, reason: string) => {
      if (isAuthenticated) action()
      else open({ reason, onSuccess: action })
    },
    [isAuthenticated, open],
  )
}
