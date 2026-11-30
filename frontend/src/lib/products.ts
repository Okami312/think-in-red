import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import type { Condition, KeyboardLayout } from "@/lib/listing"
import type { Page, Product, ProductInput, SellerProfile } from "@/lib/types"

// Everything lives under ["products"], so invalidating `all` refreshes every
// list, search, model list and seller profile (its listing count).
const keys = {
  all: ["products"] as const,
  one: (id: number) => ["products", id] as const,
  /** Per account, so switching accounts never shows someone else's cached listings. */
  mine: (accountId: number | undefined) => ["products", "mine", accountId] as const,
  search: (search: ProductSearch) => ["products", "search", search] as const,
  models: (category: string | undefined) => ["products", "models", category] as const,
  seller: (id: number) => ["products", "seller", id] as const,
}

export const SEARCH_SORTS = {
  featured: "Featured",
  newest: "Newest listings",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
} as const
export type SearchSort = keyof typeof SEARCH_SORTS

/** Filters for GET /products/search. Names match the API's query parameters. */
export type ProductSearch = {
  q?: string
  category?: string
  condition?: Condition[]
  model?: string
  seller_id?: number
  min_price?: number
  max_price?: number
  min_ram?: number
  min_storage?: number
  min_battery?: number
  keyboard_layout?: KeyboardLayout
  sort?: SearchSort
  page?: number
  limit?: number
}

/** { category: "laptops", condition: ["used", "new"] } → "category=laptops&condition=used%2Cnew" */
export function searchQueryString(search: ProductSearch): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
    params.set(key, Array.isArray(value) ? value.join(",") : String(value))
  }
  return params.toString()
}

export function useProducts() {
  return useQuery({ queryKey: keys.all, queryFn: () => api<Product[]>("/products") })
}

/** One page of filtered, sorted results. Keeps showing the last page while the next one loads. */
export function useProductSearch(search: ProductSearch, { enabled = true } = {}) {
  return useQuery({
    queryKey: keys.search(search),
    queryFn: () => {
      const query = searchQueryString(search)
      return api<Page<Product>>(`/products/search${query ? `?${query}` : ""}`)
    },
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Every model that has a listing (optionally within one category), for the model filter. */
export function useModels(category?: string) {
  return useQuery({
    queryKey: keys.models(category),
    queryFn: () =>
      api<{ models: string[] }>(`/products/facets${category ? `?category=${encodeURIComponent(category)}` : ""}`).then(
        (r) => r.models,
      ),
  })
}

export function useSeller(id: number) {
  return useQuery({
    queryKey: keys.seller(id),
    queryFn: () => api<SellerProfile>(`/users/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/** The signed-in user's own listings. */
export function useMyProducts() {
  const { account } = useAuth()
  return useQuery({
    queryKey: keys.mine(account?.id),
    queryFn: () => api<Product[]>("/products/mine", { auth: true }),
    enabled: account?.role === "user",
  })
}

export function useProduct(id: number) {
  return useQuery({
    queryKey: keys.one(id),
    queryFn: () => api<Product>(`/products/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useCreateProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ProductInput) =>
      api<Product>("/products", { method: "POST", body: input, auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  })
}

export function useUpdateProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<ProductInput> }) =>
      api<Product>(`/products/${id}`, { method: "PUT", body: input, auth: true }),
    onSuccess: (product) => {
      qc.setQueryData(keys.one(product.id), product)
      return qc.invalidateQueries({ queryKey: keys.all })
    },
  })
}

export function useDeleteProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      api<void>(`/products/${id}`, { method: "DELETE", auth: true }),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: keys.one(id) })
      return qc.invalidateQueries({ queryKey: keys.all })
    },
  })
}

/**
 * Deletes several products, one request each, and reports which failed.
 * Not all-or-nothing: products deleted before a failure stay deleted.
 */
export function useDeleteProducts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: number[]) => {
      const results = await Promise.allSettled(
        ids.map((id) => api<void>(`/products/${id}`, { method: "DELETE", auth: true })),
      )
      const deleted = ids.filter((_, i) => results[i].status === "fulfilled")
      return { deleted, failed: ids.length - deleted.length }
    },
    onSuccess: ({ deleted }) => {
      deleted.forEach((id) => qc.removeQueries({ queryKey: keys.one(id) }))
      return qc.invalidateQueries({ queryKey: keys.all })
    },
  })
}
