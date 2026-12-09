import React, { useState } from 'react';
import type { Product } from '../types';
import { hasPrice } from '../lib/price';
import { sized } from '../lib/drive';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onEnquire: (product: Product) => void;
  /** quick add to the enquiry list */
  onAdd?: (product: Product) => void;
  /** range / brand label shown on the photo */
  brand?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect, onEnquire, onAdd, brand: rangeLabel }) => {
  const [imgError, setImgError] = useState(false);

  // Extract brand name cleanly
  let brand = rangeLabel || 'Mahaveer Decor';
  if (rangeLabel) { /* given by the catalogue */ }
  else if (product.name.includes('Mantra Lam')) brand = 'Mantra Lam';
  else if (product.name.includes('Axilam')) brand = 'Axilam';
  else if (product.name.includes('Mystic 3D') || product.name.includes('Mystic')) brand = 'Mystic 3D';
  else if (product.name.includes('Rattanex') || product.design_code.startsWith('RTX')) brand = 'Rattanex';
  else if (product.name.includes('Indygo')) brand = 'Indygo';
  else if (product.name.includes('Sunmica')) brand = 'Sunmica';

  return (
    <article
      onClick={() => onSelect(product)}
      className="sx-card group cursor-pointer flex flex-col justify-between"
    >
      {/* Specimen Visual Swatch Frame */}
      <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
        {!imgError && product.primary_image ? (
          <img referrerPolicy="no-referrer"
            src={sized(product.primary_image, 640)}
            alt={`${product.design_code} ${product.name}`}
            loading="lazy"
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-50 select-none">
            <span className="text-xs uppercase text-neutral-400 font-medium mb-1">
              Sample Archive
            </span>
            <span className="text-sm text-neutral-800 font-semibold">
              {product.design_code || 'Material Index'}
            </span>
            <p className="text-xs text-neutral-500 max-w-[170px] mt-2 leading-relaxed font-normal">
              High resolution photograph in preparation. Physical swatch available in showroom.
            </p>
          </div>
        )}

        {/* Brand Label */}
        <div className="pc-brand absolute top-2.5 left-2.5 max-w-[80%] truncate bg-white/95 px-2 py-0.5 text-xs text-neutral-700 border border-neutral-200 rounded-sm font-medium">
          {brand}
        </div>

        {/* Edge-band indicator */}
        {product.edgeband_image && (
          <div className="pc-band absolute top-2.5 right-2.5 bg-neutral-900 text-white px-2 py-0.5 text-[11px] rounded-sm font-medium">
            Matching Band
          </div>
        )}
      </div>

      {/* Product Information */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-neutral-900">
              {product.design_code || 'Standard'}
            </span>
            <span className="pc-cat text-xs text-neutral-500 truncate">
              {product.category}
            </span>
          </div>

          <h3 className="text-sm font-semibold text-neutral-900 leading-snug line-clamp-2 group-hover:text-neutral-700 transition-colors">
            {product.name}
          </h3>

          {(() => {
            const facts = [product.colour, product.finish, product.dimensions, product.thickness].filter(Boolean);
            return facts.length ? (
              <div className="text-xs text-neutral-600 mt-2 line-clamp-1">{facts.join(' / ')}</div>
            ) : null;
          })()}
          {product.approval_status === 'needs_review' && (
            <div className="text-[11px] text-amber-700 mt-1.5">Code to be confirmed</div>
          )}
        </div>

        {/* Price and Action */}
        <div className="pc-foot pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
          <div>
            {!hasPrice(product) ? (
              <span className="text-xs font-medium text-neutral-600">
                Price on Request
              </span>
            ) : (
              <div className="flex items-baseline gap-1">
                <span className="text-sm font-bold text-neutral-900">
                  {product.price_formatted}
                </span>
                {product.unit && (
                  <span className="text-xs text-neutral-500">
                    /{product.unit}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="pc-actions flex items-center gap-1.5">
          {onAdd && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onAdd(product); }}
              className="text-xs font-semibold w-7 h-7 grid place-items-center border border-neutral-300 text-neutral-800 hover:bg-neutral-900 hover:text-white rounded transition-colors"
              aria-label={`Add ${product.design_code} to enquiry list`}
              title="Add to enquiry list"
            >+</button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnquire(product);
            }}
            className="text-xs font-medium px-3 py-1.5 border border-neutral-300 text-neutral-800 hover:bg-neutral-900 hover:text-white rounded transition-colors"
          >
            {hasPrice(product) ? 'Enquire' : 'Request price'}
          </button>
          </div>
        </div>
      </div>
    </article>
  );
};
