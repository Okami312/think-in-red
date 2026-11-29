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
  /** Who listed it; null for the store's own products. */
  seller_id?: number | null
  seller?: { id: number; name: string } | null
}

/** Fields sent when creating/editing; the API sets the seller from the token. */
export type ProductInput = Omit<Product, "id" | "seller_id" | "seller">

export type Admin = { id: number; email: string; name: string }

export type Role = "admin" | "user"

/** Whoever is signed in: an admin (manages the store) or a user (buys and sells). */
export type Account = { id: number; email: string; name: string; role: Role }

/** POST /auth/login (admins). */
export type LoginResponse = { access_token: string; admin: Admin }

/** POST /auth/signin and /auth/register (users). */
export type SessionResponse = { access_token: string; user: Account }
