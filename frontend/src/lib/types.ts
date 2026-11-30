import type { Condition, KeyboardLayout } from "@/lib/listing"

export type Spec = { label: string; value: string }

export type Product = {
  id: number
  name: string
  /** One of CATEGORIES (see lib/categories.ts) */
  category: string
  description: string
  price: number
  currency: string
  available_quantity: number
  /** YYYY-MM-DD, first day the product can be sold */
  sold_from: string | null
  /** YYYY-MM-DD, last day the product can be sold */
  sold_to: string | null
  image_url: string | null
  /** Extra images for the product page gallery */
  gallery: string[]
  specs: Spec[]
  featured: boolean
  condition: Condition
  // Structured specs, so listings can be filtered. Empty (null) for accessories.
  /** e.g. "T480", without the "ThinkPad" prefix */
  model: string | null
  cpu: string | null
  ram_gb: number | null
  /** In GB; 1 TB is 1000 */
  storage_gb: number | null
  screen_inches: number | null
  /** Battery capacity left, 0–100 % */
  battery_health: number | null
  keyboard_layout: KeyboardLayout | null
  /** ISO timestamp of when it was listed */
  created_at?: string
  /** Who listed it; null for the store's own products. */
  seller_id?: number | null
  seller?: { id: number; name: string } | null
}

/** Fields sent when creating/editing; the API sets the seller and date itself. */
export type ProductInput = Omit<Product, "id" | "seller_id" | "seller" | "created_at">

/** One page of results from GET /products/search. */
export type Page<T> = { items: T[]; total: number; page: number; limit: number }

/** GET /users/:id: what anyone can see about a seller. */
export type SellerProfile = { id: number; name: string; member_since: string; listings: number }

export type Admin = { id: number; email: string; name: string }

export type Role = "admin" | "user"

/** Whoever is signed in: an admin (manages the store) or a user (buys and sells). */
export type Account = { id: number; email: string; name: string; role: Role }

/** POST /auth/login (admins). */
export type LoginResponse = { access_token: string; admin: Admin }

/** POST /auth/signin and /auth/register (users). */
export type SessionResponse = { access_token: string; user: Account }
