import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { pageList } from "@/lib/pagination"
import { cn } from "@/lib/utils"

export function Pagination({
  page,
  pages,
  hrefFor,
  onNavigate,
  className,
}: {
  page: number
  pages: number
  hrefFor: (page: number) => string
  onNavigate?: () => void
  className?: string
}) {
  if (pages <= 1) return null
  const edge = (to: number, label: string, icon: React.ReactNode, disabled: boolean) =>
    disabled ? (
      <Button variant="ghost" size="sm" disabled aria-label={label}>
        {icon}
      </Button>
    ) : (
      <Button variant="ghost" size="sm" asChild>
        <Link to={hrefFor(to)} aria-label={label} onClick={onNavigate}>
          {icon}
        </Link>
      </Button>
    )

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-1", className)}>
      {edge(page - 1, "Previous page", <ChevronLeftIcon />, page <= 1)}
      {pageList(page, pages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1.5 text-muted-foreground" aria-hidden>
            …
          </span>
        ) : (
          <Button
            key={p}
            variant={p === page ? "outline" : "ghost"}
            size="sm"
            className="min-w-9 font-mono tabular-nums"
            asChild
          >
            <Link to={hrefFor(p)} aria-label={`Page ${p}`} aria-current={p === page ? "page" : undefined} onClick={onNavigate}>
              {p}
            </Link>
          </Button>
        ),
      )}
      {edge(page + 1, "Next page", <ChevronRightIcon />, page >= pages)}
    </nav>
  )
}
