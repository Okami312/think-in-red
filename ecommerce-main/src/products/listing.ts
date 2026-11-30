// Fixed listing values. Keep in sync with frontend/src/lib/listing.ts.

/** How worn the item is. Every listing has one. */
export const CONDITIONS = ['new', 'refurbished', 'used', 'for_parts'] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Keyboard layouts a laptop can ship with; "other" covers the rest. */
export const KEYBOARD_LAYOUTS = [
  'us',
  'uk',
  'de',
  'fr',
  'it',
  'es',
  'nordic',
  'other',
] as const;
export type KeyboardLayout = (typeof KEYBOARD_LAYOUTS)[number];

/** Ways to order search results. "featured": available first, then featured, then oldest. */
export const SORTS = ['featured', 'newest', 'price_asc', 'price_desc'] as const;
export type Sort = (typeof SORTS)[number];

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 60;
