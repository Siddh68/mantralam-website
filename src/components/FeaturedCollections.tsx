import React, { useState } from 'react';

interface CollectionItem {
  title: string;
  subtitle: string;
  category: string;
  image: string;
  badge: string;
  brand: string;
}

interface FeaturedCollectionsProps {
  onSelectCategory: (category: string) => void;
}

const CollectionCard: React.FC<{
  col: CollectionItem;
  onSelect: (category: string) => void;
}> = ({ col, onSelect }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <article
      onClick={() => onSelect(col.category)}
      className="group cursor-pointer bg-white border border-neutral-200 hover:border-neutral-400 rounded-md overflow-hidden transition-all duration-200 flex flex-col justify-between shadow-sm hover:shadow"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        {!hasError && col.image ? (
          <img
            src={col.image}
            alt={col.title}
            loading="lazy"
            onError={() => setHasError(true)}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-100 select-none">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
              PORTFOLIO ARCHIVE
            </span>
            <span className="text-sm text-neutral-800 font-medium">
              {col.title}
            </span>
            <div className="w-8 h-[1px] bg-neutral-300 my-2" />
            <span className="text-xs text-neutral-600 max-w-[200px] leading-tight">
              Showroom photography in production. Physical samples at Bengaluru warehouse.
            </span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 bg-white px-2.5 py-1 text-xs font-medium uppercase text-neutral-800 border border-neutral-200 shadow-sm rounded">
          {col.badge}
        </div>
        <div className="absolute top-2.5 right-2.5 bg-neutral-900 text-white px-2.5 py-1 text-xs font-medium uppercase rounded shadow-sm">
          {col.brand}
        </div>
      </div>

      <div className="p-5 sm:p-6 flex flex-col justify-between flex-1 gap-4">
        <div>
          <h3 className="text-lg sm:text-xl font-semibold text-neutral-900 group-hover:text-neutral-700 transition-colors">
            {col.title}
          </h3>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            {col.subtitle}
          </p>
        </div>

        <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-800 group-hover:text-neutral-950 transition-colors">
          <span>View Collection</span>
          <span className="text-neutral-400 group-hover:text-neutral-700 transition-colors">Select</span>
        </div>
      </div>
    </article>
  );
};

export const FeaturedCollections: React.FC<FeaturedCollectionsProps> = ({ onSelectCategory }) => {
  const collections: CollectionItem[] = [
    {
      title: 'Decorative Laminates',
      subtitle: 'Mantra Lam 1.0mm and 0.8mm textured, fabric, woodgrain and solid sheets with matching edge bands.',
      category: 'Laminate Sheet',
      image: './images/products/MDW-LAM-285213-01/ML-8356-Mantra-Lam-ML-8356-Roman-Fabric-Ivory-Decorative-Laminate.png',
      badge: '20 Designs',
      brand: 'Mantra Lam'
    },
    {
      title: 'Charcoal 3D Wall Panels',
      subtitle: 'Geometric acoustic wall panels with deep relief patterns for feature accents.',
      category: 'Wall Panel',
      image: './images/products/MDW-PAN-204009-01/MN-03-Mystic-MN-03-Cream-Travertine-Charcoal-Wall-Panel.png',
      badge: '24 Patterns',
      brand: 'Mystic 3D'
    },
    {
      title: 'Natural Cane Webbing',
      subtitle: 'Hand-woven natural rattan cane webbing in octagonal, square, radio weave and herringbone rolls.',
      category: 'Webbing Roll',
      image: './images/products/MDW-WEB-169573-01/RTX-Double-Square-Dark-Rattanex-Double-Square-Dark-Cane-Webbing-Roll.png',
      badge: '16 Weaves',
      brand: 'Rattanex'
    },
    {
      title: 'Acrylic Marble Sheets',
      subtitle: 'High-gloss acrylic slabs reproducing Calacatta, Statuario and scratch-resistant 6H surfaces.',
      category: 'Acrylic Laminates',
      image: './images/products/MDW-ACR-780929-01/IN-90901-Indygo-IN-90901-Luxe-Marble-White-Gold-1-5mm-Acrylic-Laminate.png',
      badge: 'Luxe Slabs',
      brand: 'Indygo'
    },
    {
      title: 'Axilam Architectural Laminates',
      subtitle: 'European oak, walnut, denari chestnut and sandstone synchronised texture surfaces.',
      category: 'axilam laminated sheet',
      image: './images/products/MDW-AXI-285940-01/1360-ISH-Axilam-1360-ISH-Cerejeira-Walnut-1-25mm-Decorative-Laminate.png',
      badge: 'Natural Woodgrains',
      brand: 'Axilam'
    },
    {
      title: 'Plywood & Structural Boards',
      subtitle: 'Calibrated BWP, marine grade, hardwood core and moisture-resistant interior boards.',
      category: 'Plywood Board',
      image: './images/products/MDW-PLY-285213-01/RT-PLY-STD-Raintree-Brown-Hardwood-Plywood-Board.jpeg',
      badge: 'Structural Base',
      brand: 'Mahaveer Timber'
    },
    {
      title: 'Architectural Louvers & Panels',
      subtitle: 'Fluted panels, decorative resin sheets, phenolic boards and composite interior elements.',
      category: 'Charcoal Wall Panel',
      image: './images/products/MDW-PAN-285299-01/CH-12MM-STD-12mm-Charcoal-High-Density-Wall-Panel.jpeg',
      badge: 'Acoustic Louvers',
      brand: 'Specialty Surfaces'
    }
  ];

  const handleSelect = (category: string) => {
    onSelectCategory(category);
    const el = document.getElementById('catalogue');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="collections" className="py-16 sm:py-24 border-b border-neutral-200 bg-neutral-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-10 sm:mb-14">
          <div>
            <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-2">
              CURATED MATERIAL PORTFOLIO
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl text-neutral-900 font-bold tracking-tight">
              Featured Collections
            </h2>
          </div>
          <p className="text-sm text-neutral-600 max-w-md leading-relaxed">
            Every collection represents architectural durability, authentic texture, and verified specifications for architects, interior designers, and bespoke furniture manufacturers.
          </p>
        </div>

        {/* Collections Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {collections.map((col, idx) => (
            <CollectionCard
              key={idx}
              col={col}
              onSelect={handleSelect}
            />
          ))}
        </div>

      </div>
    </section>
  );
};
