import React, { useState } from 'react';

interface SpaceItem {
  title: string;
  tag: string;
  desc: string;
  materials: string;
  image: string;
}

const ApplicationCard: React.FC<{ sp: SpaceItem }> = ({ sp }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <article className="bg-white border border-neutral-200 rounded-md overflow-hidden flex flex-col justify-between shadow-sm hover:shadow transition-shadow">
      <div>
        <div className="relative aspect-[16/10] overflow-hidden bg-neutral-100">
          {!hasError && sp.image ? (
            <img
              src={sp.image}
              alt={sp.title}
              loading="lazy"
              onError={() => setHasError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-100 select-none">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
                SPATIAL ARCHIVE
              </span>
              <span className="text-sm text-neutral-800 font-medium">
                {sp.title}
              </span>
            </div>
          )}
          <div className="absolute bottom-2.5 left-2.5 bg-neutral-900 text-white px-2.5 py-1 text-xs font-medium uppercase rounded shadow-sm">
            {sp.tag}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="text-lg sm:text-xl font-semibold text-neutral-900">
            {sp.title}
          </h3>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            {sp.desc}
          </p>
        </div>
      </div>

      <div className="mx-5 sm:mx-6 pb-5 pt-3 border-t border-neutral-100 text-xs text-neutral-600">
        <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-0.5">
          Specified Materials
        </span>
        <span className="text-xs text-neutral-800">{sp.materials}</span>
      </div>
    </article>
  );
};

export const Applications: React.FC = () => {
  const spaces: SpaceItem[] = [
    {
      title: 'Living Spaces',
      tag: 'Acoustic Walls & Panelling',
      desc: 'Fluted charcoal louvers and tactile fabric laminates creating serene, sound-tempered living sanctuaries.',
      materials: 'Mystic 3D Charcoal MN-33, Mantra Lam Roman Fabric',
      image: './images/rooms/living_room_mn33.jpg'
    },
    {
      title: 'Architectural Kitchens',
      tag: 'Countertops & Cabinetry',
      desc: 'Seamless Calacatta acrylic marble waterfall counters paired with moisture-resistant calibrated plywood cores.',
      materials: 'Indygo IN-90901 Calacatta, Calibrated BWP Board',
      image: './images/rooms/kitchen.jpg'
    },
    {
      title: 'Master Bedrooms',
      tag: 'Fluted Headboards & Louvers',
      desc: 'Warm European oak synchronized laminates integrated with vertical slats for grounding bedroom backdrops.',
      materials: 'Axilam 1360-ISH Cerejeira Walnut, Fluted Louver Slabs',
      image: './images/rooms/bedroom.jpg'
    },
    {
      title: 'Bespoke Wardrobe Suites',
      tag: 'Natural Cane Webbing Doors',
      desc: 'Hand-woven Rattanex cane webbing inserts offering breathable, vintage-modern cabinetry elegance.',
      materials: 'Rattanex Double Square Cane, Natural Octagonal Roll',
      image: './images/rooms/wardrobe.jpg'
    },
    {
      title: 'Feature Wall Installations',
      tag: 'Sculptural Relief Panelling',
      desc: 'Geometric 3D charcoal tiles creating architectural depth, dramatic shadow play, and visual texture.',
      materials: 'Mystic 3D Wave Grid, Beige Marble Geometric Panels',
      image: './images/products/MDW-PAN-204009-15/MN-339-Mystic-MN-339-Beige-Marble-Diamond-Geometric-Charcoal-Panel.png'
    },
    {
      title: 'Commercial & Retail Interiors',
      tag: 'High-Traffic Surfaces',
      desc: 'Heavy-duty 1.0mm laminates and phenolic compact sheets engineered for endurance in hotels, offices, and boutiques.',
      materials: 'Mantra Lam High-Pressure 1.0mm, Phenolic Compact Sheets',
      image: './images/products/MDW-PHE-285940-01/PHE-LAM-HPL-Industrial-Phenolic-High-Pressure-Compact-Laminate.jpeg'
    }
  ];

  return (
    <section id="applications" className="py-16 sm:py-24 bg-white border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="max-w-2xl mb-10 sm:mb-14">
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-2">
            SPATIAL ENVIRONMENTS
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl text-neutral-900 font-bold tracking-tight">
            Applications & Architectural Context
          </h2>
          <p className="text-sm text-neutral-600 mt-3 leading-relaxed">
            Architectural materials perform best when purposefully paired with specific spatial requirements. 
            Here is how designers deploy Mahaveer Decor World materials across residential and commercial settings.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {spaces.map((sp, i) => (
            <ApplicationCard key={i} sp={sp} />
          ))}
        </div>

      </div>
    </section>
  );
};
