import type { Product } from '../types';

/** A price is shown only when the product really has one; everything else is "price on request". */
export function hasPrice(p: Pick<Product, 'is_price_on_request' | 'price_minor' | 'price_formatted'>): boolean {
  return !p.is_price_on_request && typeof p.price_minor === 'number' && p.price_minor > 0 && !!p.price_formatted;
}
