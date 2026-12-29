import { useNavigation } from "react-router"

/** Indeterminate top bar for lazy routes and other router loading states. */
export function RouteLoadingBar() {
  const navigation = useNavigation()
  if (navigation.state === "idle") return null

  return (
    <div
      className="route-loading fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-primary/15"
      role="progressbar"
      aria-label="Loading page"
    >
      <div className="route-loading-bar h-full bg-primary shadow-[0_0_8px_var(--primary)]" />
    </div>
  )
}
