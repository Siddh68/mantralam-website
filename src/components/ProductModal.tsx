import React, { useEffect, useState } from 'react';
import type { Product } from '../types';
import { hasPrice } from '../lib/price';
import { sized } from '../lib/drive';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onEnquire: (product: Product) => void;
  onAddToSchedule?: (product: Product) => void;
  isAdminAuthenticated?: boolean;
  onUploadPhoto?: (productId: string, file: File) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  onClose,
  onEnquire,
  onAddToSchedule,
  isAdminAuthenticated = false,
  onUploadPhoto,
}) => {
  const [imgError, setImgError] = useState(false);
  const [selectedThickness, setSelectedThickness] = useState<string | null>(null);
  const [activeImg, setActiveImg] = useState(0);
  useEffect(() => { setActiveImg(0); setImgError(false); }, [product?.id]);

  if (!product) return null;
  const images = Array.from(new Set([product.primary_image, ...(product.gallery || [])].filter(Boolean))) as string[];
  const mainImg = images[Math.min(activeImg, images.length - 1)];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-4xl max-h-[92dvh] bg-white border border-neutral-200 rounded-lg shadow-2xl p-5 sm:p-8 md:p-10 text-neutral-900 overflow-y-auto flex flex-col md:flex-row gap-6 md:gap-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button 
          onClick={onClose}
          type="button"
          aria-label="Close specification sheet"
          className="absolute top-4 right-4 p-2 text-neutral-500 hover:text-neutral-900 transition-colors"
        >
          <span className="text-base font-semibold">✕</span>
        </button>

        {/* Left Column: Visual Swatches & Edge Band */}
        <div className="w-full md:w-1/2 flex flex-col gap-4">
          <div className="aspect-square w-full max-w-[340px] sm:max-w-none mx-auto bg-neutral-100 border border-neutral-200 rounded-md flex items-center justify-center overflow-hidden">
            {!imgError && product.primary_image ? (
              <a href={sized(mainImg, 2400)} target="_blank" rel="noreferrer" className="block w-full h-full cursor-zoom-in" title="Open full size">
                <img referrerPolicy="no-referrer"
                  src={sized(mainImg, 1200)}
                  alt={`${product.design_code} - ${product.name}`}
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              </a>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-neutral-100">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold mb-1">
                  SPECIFICATION ARCHIVE
                </span>
                <span className="text-base text-neutral-800 font-semibold mb-2">
                  {product.design_code || 'Material Index'}
                </span>
                <div className="w-8 h-[1px] bg-neutral-300 my-2" />
                <p className="text-xs text-neutral-600 max-w-xs leading-relaxed">
                  Showroom photography is in production. Physical architectural swatches and spec sheets are available for inspection at our Bengaluru warehouse.
                </p>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar" role="list" aria-label="Product photos">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  role="listitem"
                  onClick={() => { setActiveImg(i); setImgError(false); }}
                  className={`shrink-0 w-16 h-16 rounded overflow-hidden border ${i === activeImg ? 'border-neutral-900' : 'border-neutral-200 opacity-70 hover:opacity-100'}`}
                  aria-label={`Photo ${i + 1} of ${images.length}`}
                >
                  <img referrerPolicy="no-referrer" src={sized(src, 160)} alt="" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Admin Photo Replacement Button */}
          {isAdminAuthenticated && (
            <div className="flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 rounded">
              <span className="text-xs text-neutral-600">
                {product.primary_image && product.primary_image.startsWith('data:') ? 'Custom Photo Active' : 'Factory Catalog Photo'}
              </span>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-900 hover:bg-neutral-800 text-xs text-white rounded transition-colors">
                <span>Replace Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file && onUploadPhoto) {
                      onUploadPhoto(product.id, file);
                    }
                  }}
                />
              </label>
            </div>
          )}

          {/* Edge band accessory callout if available */}
          {product.edgeband_image && (
            <div className="p-4 bg-neutral-50 border border-neutral-200 rounded flex flex-col gap-2">
              <span className="text-xs uppercase tracking-wider text-neutral-700 font-semibold">
                Matching 22mm Edge-Band Strip Available
              </span>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Color-matched 22mm edge-banding tape manufactured specifically for seamless panel and cabinet edging.
              </p>
              <div className="h-10 w-full overflow-hidden bg-neutral-100 border border-neutral-200 rounded mt-1">
                <img referrerPolicy="no-referrer" 
                  src={product.edgeband_image} 
                  alt={`${product.name} Edge Band`}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Architectural Specifications & Actions */}
        <div className="w-full md:w-1/2 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-4">
            
            {/* Header info */}
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-bold text-neutral-600 tracking-wider uppercase">
                  {product.design_code}
                </span>
                <span className="text-xs text-neutral-400">/</span>
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-medium">
                  {product.category}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-neutral-900 leading-tight">
                {product.name}
              </h2>
            </div>

            {/* Price Box */}
            <div className="p-4 bg-neutral-50 border border-neutral-200 rounded flex items-baseline justify-between">
              <div>
                <span className="text-xs text-neutral-500 uppercase tracking-wider block">
                  Commercial Pricing
                </span>
                {!hasPrice(product) ? (
                  <span className="text-sm tracking-wider uppercase text-neutral-800 font-semibold mt-0.5 block">
                    Trade Price on Request
                  </span>
                ) : (
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-xl font-bold text-neutral-900">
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
              <span className="text-xs text-neutral-500 uppercase font-medium">
                Bengaluru Warehouse
              </span>
            </div>

            {/* Technical Specification Matrix */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded">
                <span className="text-neutral-500 text-xs uppercase tracking-wider block">Dimensions</span>
                <span className="text-xs font-semibold text-neutral-900 mt-0.5 block">{product.dimensions || 'On request'}</span>
              </div>
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded">
                <span className="text-neutral-500 text-xs uppercase tracking-wider block">Thickness</span>
                <span className="text-xs font-semibold text-neutral-900 mt-0.5 block">{selectedThickness || product.thickness || 'On request'}</span>
              </div>
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded">
                <span className="text-neutral-500 text-xs uppercase tracking-wider block">Surface Finish</span>
                <span className="text-xs font-medium text-neutral-900 mt-0.5 block">{product.finish || 'On request'}</span>
              </div>
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded">
                <span className="text-neutral-500 text-xs uppercase tracking-wider block">Colour / Shade</span>
                <span className="text-xs font-medium text-neutral-900 mt-0.5 block">{product.colour || 'As shown'}</span>
              </div>
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded col-span-2">
                <span className="text-neutral-500 text-xs uppercase tracking-wider block">Catalogue SKU</span>
                <span className="text-xs text-neutral-900 mt-0.5 block font-mono">{product.id}</span>
              </div>
            </div>

            {/* Available Thicknesses Box */}
            {product.available_thicknesses && product.available_thicknesses.length > 0 && (
              <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs uppercase tracking-wider text-neutral-700 font-semibold">
                    Available Thickness Specifications
                  </span>
                  <span className="text-xs text-neutral-500">Select option</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {product.available_thicknesses.map((th, idx) => {
                    const isSelected = (selectedThickness === th) || (!selectedThickness && th.startsWith(product.thickness || '___'));
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedThickness(th)}
                        className={`text-xs px-2.5 py-1 rounded transition-colors border ${
                          isSelected
                            ? 'bg-neutral-900 text-white border-neutral-900'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                        }`}
                      >
                        {th}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="text-xs text-neutral-600 leading-relaxed max-h-32 overflow-y-auto pr-1">
              {product.description}
            </div>

            {/* Source Reference */}
            <div className="text-xs text-neutral-500 pt-2 border-t border-neutral-200 flex items-center justify-between">
              <span>Collection: {product.parent_listing_name}</span>
              <a 
                href={product.source_listing_url} 
                target="_blank" 
                rel="noreferrer" 
                className="text-neutral-800 hover:underline font-medium"
              >
                {product.id.startsWith('CAT-') ? 'View catalogue' : 'Profile Reference'}
              </a>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onEnquire(product)}
              className="flex-1 py-3 px-5 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold tracking-wider uppercase rounded transition-colors"
            >
              {hasPrice(product) ? 'Enquire Specification' : 'Request price'}
            </button>
            {onAddToSchedule && (
              <button
                type="button"
                onClick={() => onAddToSchedule(product)}
                className="py-3 px-5 bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-300 rounded text-xs font-semibold tracking-wider uppercase transition-colors"
              >
                + Add to Schedule
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
