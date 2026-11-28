import type { ProductOut } from '../api/generated/onlineStoreAPI.schemas'
import { currentLocale } from '../i18n'

// Formats a decimal string (as returned by the API) into a hryvnia price.
// Whole amounts drop the ",00" (₴34 599); others keep kopecks (₴99,50).
export function formatPrice(value: string): string {
  const n = Number(value)
  const cents = Number.isInteger(n) ? 0 : 2
  return `₴${n.toLocaleString(currentLocale(), {
    minimumFractionDigits: cents,
    maximumFractionDigits: cents,
  })}`
}

// The price actually charged: the discount price when an active sale applies,
// otherwise the regular price. Returned as a number for arithmetic.
export function effectivePrice(product: ProductOut): number {
  if (product.discount_price != null && product.is_active) {
    return Number(product.discount_price)
  }
  return Number(product.price)
}
