import React, { useState } from 'react';
import type { Product } from '../types';
import { hasPrice } from '../lib/price';
import { sized } from '../lib/drive';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onEnquire: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect, onEnquire }) => {
  const [imgError, setImgError] = useState(false);

  // Extract brand name cleanly
  let brand = 'Mahaveer Decor';
  if (product.name.includes('Mantra Lam')) brand = 'Mantra Lam';
  else if (product.name.includes('Axilam')) brand = 'Axilam';
  else if (product.name.includes('Mystic 3D') || product.name.includes('Mystic')) brand = 'Mystic 3D';
  else if (product.name.includes('Rattanex') || product.design_code.startsWith('RTX')) brand = 'Rattanex';
  else if (product.name.includes('Indygo')) brand = 'Indygo';
  else if (product.name.includes('Sunmica')) brand = 'Sunmica';

  return (
    <article
      onClick={() => onSelect(product)}
      className="group cursor-pointer bg-white border border-neutral-200 hover:border-neutral-900 rounded-md transition-colors duration-200 flex flex-col justify-between overflow-hidden"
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
        <div className="absolute top-2.5 left-2.5 bg-white/95 px-2 py-0.5 text-xs text-neutral-700 border border-neutral-200 rounded-sm font-medium">
          {brand}
        </div>

        {/* Edge-band indicator */}
        {product.edgeband_image && (
          <div className="absolute top-2.5 right-2.5 bg-neutral-900 text-white px-2 py-0.5 text-[11px] rounded-sm font-medium">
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
            <span className="text-xs text-neutral-500 truncate">
              {product.category}
            </span>
          </div>

          <h3 className="text-sm font-semibold text-neutral-900 leading-snug line-clamp-2 group-hover:text-neutral-700 transition-colors">
            {product.name}
          </h3>

          <div className="text-xs text-neutral-600 mt-2 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
            <span>{product.finish || 'Standard Finish'}</span>
            <span className="text-neutral-400">/</span>
            <span>{product.dimensions || '8 x 4 ft'}</span>
            {product.thickness && (
              <>
                <span className="text-neutral-400">/</span>
                <span className="font-medium text-neutral-800">
                  {product.thickness}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Price and Action */}
        <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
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
    </article>
  );
};
