/**
 * Page numbers to show: always the first and last, the current page and its
 * neighbours, with null where pages are skipped. 1 … 4 5 6 … 12
 */
export function pageList(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...wanted].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (prev !== undefined && p - prev === 2) out.push(prev + 1) // a gap of one page: just show it
    else if (prev !== undefined && p - prev > 2) out.push(null)
    out.push(p)
  })
  return out
}
