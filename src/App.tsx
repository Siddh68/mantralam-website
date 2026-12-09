import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import rawCatalogue from './data/catalogue.json';
import type { Product, SpatialStageConfig } from './types';
import { IntroLoader } from './components/IntroLoader';
import { Navbar } from './components/Navbar';
import productMedia from './data/product-media.json';
import { driveImage } from './lib/drive';
import { PhotoHero } from './components/hero/PhotoHero';
import { FeaturedCollections } from './components/FeaturedCollections';
import { DriveCollections } from './components/collections/DriveCollections';
import { MaterialStudio } from './components/studio/MaterialStudio';
import { Applications } from './components/Applications';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { EnquiryModal } from './components/EnquiryModal';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { EnquiryListModal } from './components/EnquiryListModal';
// admin tools load only when /admin is opened
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
import { Search, Lock } from 'lucide-react';

const baseProducts: Product[] = rawCatalogue as Product[];

const defaultSpatialStages: SpatialStageConfig[] = [
  {
    index: 0,
    number: '01',
    title: 'Living Room',
    headline: 'Surfaces That Define Spaces.',
    subline: 'Mystic MN-33 Cobblestone 3D Relief Feature Wall & Curated Living Ambience',
    image: './images/rooms/living_room_mn33.jpg',
    pins: [
      {
        id: 'pin-mn33',
        x: '28%',
        y: '38%',
        productId: 'MDW-PAN-780928-02',
        label: 'Mystic MN-33 Cobblestone',
        spec: 'Matte White 3D Relief Charcoal Wall Panel',
        side: 'right',
      },
    ],
  },
  {
    index: 1,
    number: '02',
    title: 'Architectural Kitchen',
    headline: 'Precision Craftsmanship.',
    subline: 'Flutes Vintage Charcoal Louvers on Island & Mantra Lam Roman Fabric Ivory Cabinetry',
    image: './images/rooms/kitchen.jpg',
    pins: [
      {
        id: 'pin-kitchen-louver',
        x: '48%',
        y: '56%',
        productId: 'MDW-PAN-285241-01',
        label: 'Flutes Vintage Louver Panel',
        spec: 'Slim Fit Charcoal Slat Louver Island Front',
        side: 'right',
      },
      {
        id: 'pin-kitchen-laminate',
        x: '76%',
        y: '30%',
        productId: 'MDW-LAM-190117-06',
        label: 'Mantra Lam ML-8356',
        spec: 'Roman Fabric Ivory Textured Cabinetry',
        side: 'left',
      },
    ],
  },
  {
    index: 2,
    number: '03',
    title: 'Master Bedroom',
    headline: 'Tactile Architectural Serenity.',
    subline: 'Full-Height Flutes Vintage Charcoal Louver Feature Wall with Cove LED Glow',
    image: './images/rooms/bedroom.jpg',
    pins: [
      {
        id: 'pin-bedroom-louver',
        x: '50%',
        y: '34%',
        productId: 'MDW-PAN-285241-01',
        label: 'Flutes Vintage Louver Slat Wall',
        spec: 'Slim Fit Fluted Charcoal Acoustic Louver Panel',
        side: 'right',
      },
    ],
  },
  {
    index: 3,
    number: '04',
    title: 'Walk-In Wardrobe Suite',
    headline: 'Bespoke Dressing Architecture.',
    subline: 'Hand-Woven Natural Rattan Cane Webbing Inset Tall Wardrobe Doors',
    image: './images/rooms/wardrobe.jpg',
    pins: [
      {
        id: 'pin-wardrobe-cane',
        x: '34%',
        y: '42%',
        productId: 'MDW-WEB-780929-01',
        label: 'Rattanex Natural Cane Webbing',
        spec: 'Hand-Woven Octagonal Natural Cane Mesh Door Insets',
        side: 'right',
      },
    ],
  },
];

export function App() {
  // Standalone Route Mode: Showroom vs Dedicated Admin Page
  const [currentView, setCurrentView] = useState<'showroom' | 'admin'>(() => {
    if (typeof window !== 'undefined') {
      if (
        window.location.pathname.startsWith('/admin') ||
        window.location.hash.startsWith('#/admin')
      ) {
        return 'admin';
      }
    }
    return 'showroom';
  });

  useEffect(() => {
    const handlePopState = () => {
      if (
        window.location.pathname.startsWith('/admin') ||
        window.location.hash.startsWith('#/admin')
      ) {
        setCurrentView('admin');
      } else {
        setCurrentView('showroom');
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const navigateToAdmin = () => {
    setCurrentView('admin');
    window.location.hash = '#/admin';
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateToShowroom = () => {
    setCurrentView('showroom');
    window.location.hash = '#/';
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // State Management
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [enquiryProduct, setEnquiryProduct] = useState<Product | null>(null);
  const [enquiryItems, setEnquiryItems] = useState<Product[]>([]);
  const [isEnquiryListOpen, setIsEnquiryListOpen] = useState(false);
  const [isOverHero, setIsOverHero] = useState(true);

  // 3D Spatial Hotspot Configuration
  const [spatialStages, setSpatialStages] = useState<SpatialStageConfig[]>(() => {
    try {
      const saved = localStorage.getItem('mdw_spatial_config');
      return saved ? JSON.parse(saved) : defaultSpatialStages;
    } catch {
      return defaultSpatialStages;
    }
  });

  // Persistent user-uploaded photos via localStorage
  const [customImages, setCustomImages] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('mdw_custom_product_images');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Product specification overrides & custom additions
  const [productOverrides, setProductOverrides] = useState<Record<string, Partial<Product>>>(() => {
    try {
      const saved = localStorage.getItem('mdw_product_overrides');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [deletedProductIds, setDeletedProductIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mdw_deleted_products');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleUpdateCustomImage = (productId: string, newImageUrl: string) => {
    setCustomImages((prev) => {
      const updated = { ...prev, [productId]: newImageUrl };
      try {
        localStorage.setItem('mdw_custom_product_images', JSON.stringify(updated));
      } catch (err) {
        console.warn('LocalStorage quota limit reached:', err);
      }
      return updated;
    });
  };

  const handleResetCustomImage = (productId: string) => {
    setCustomImages((prev) => {
      const updated = { ...prev };
      delete updated[productId];
      try {
        localStorage.setItem('mdw_custom_product_images', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const handleResetAllCustomImages = () => {
    setCustomImages({});
    try {
      localStorage.removeItem('mdw_custom_product_images');
    } catch {
      // ignore
    }
  };

  // Product CRUD Handlers
  const handleUpdateProduct = (updated: Product) => {
    setProductOverrides((prev) => {
      const next = { ...prev, [updated.id]: updated };
      localStorage.setItem('mdw_product_overrides', JSON.stringify(next));
      return next;
    });
  };

  const handleAddProduct = (newProd: Product) => {
    setProductOverrides((prev) => {
      const next = { ...prev, [newProd.id]: newProd };
      localStorage.setItem('mdw_product_overrides', JSON.stringify(next));
      return next;
    });
  };

  const handleDeleteProduct = (productId: string) => {
    setDeletedProductIds((prev) => {
      const next = [...prev, productId];
      localStorage.setItem('mdw_deleted_products', JSON.stringify(next));
      return next;
    });
  };

  // Spatial Hotspots Handlers
  const handleUpdateSpatialStages = (stages: SpatialStageConfig[]) => {
    setSpatialStages(stages);
    localStorage.setItem('mdw_spatial_config', JSON.stringify(stages));
  };

  const handleResetSpatialStages = () => {
    setSpatialStages(defaultSpatialStages);
    localStorage.removeItem('mdw_spatial_config');
  };

  // Derive consolidated active catalogue
  const allProducts = useMemo(() => {
    const deletedSet = new Set(deletedProductIds);
    const combined = baseProducts
      .filter((p) => !deletedSet.has(p.id))
      .map((p) => {
        const override = productOverrides[p.id] || {};
        let withOverride = { ...p, ...override };
        // higher-resolution manufacturer photos from Drive (exact code/name matches only)
        const media = (productMedia as Record<string, { media: { id: string }[] }>)[p.id]?.media;
        if (media?.length && !override.primary_image) {
          const drive = media.map((m) => driveImage(m.id, 1600));
          withOverride = { ...withOverride, primary_image: drive[0], gallery: [...drive, ...(p.gallery || [])] };
        }
        return customImages[p.id]
          ? { ...withOverride, primary_image: customImages[p.id] }
          : withOverride;
      });

    Object.keys(productOverrides).forEach((id) => {
      if (!baseProducts.some((p) => p.id === id) && !deletedSet.has(id)) {
        const newP = productOverrides[id] as Product;
        if (newP && newP.name) {
          combined.push(customImages[id] ? { ...newP, primary_image: customImages[id] } : newP);
        }
      }
    });

    return combined;
  }, [productOverrides, customImages, deletedProductIds]);

  // Keep active modal product in sync
  const currentActiveProduct = useMemo(() => {
    if (!activeProduct) return null;
    return allProducts.find((p) => p.id === activeProduct.id) || activeProduct;
  }, [activeProduct, allProducts]);

  // Show header once user scrolls past hero section
  useEffect(() => {
    if (currentView === 'admin') return;

    const handleScroll = () => {
      const collectionsEl = document.getElementById('collections');
      if (collectionsEl) {
        const rect = collectionsEl.getBoundingClientRect();
        setIsOverHero(rect.top > 72);
      } else {
        setIsOverHero(window.scrollY < window.innerHeight * 2.5);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [currentView]);

  // Category list
  const categories = useMemo(() => {
    return [
      { id: 'All', label: 'All Materials (80)' },
      { id: 'Laminate Sheet', label: 'Decorative Laminates (20)' },
      { id: 'Wall Panel', label: 'Charcoal 3D Panels (24)' },
      { id: 'Webbing Roll', label: 'Cane Webbing (16)' },
      { id: 'axilam laminated sheet', label: 'Axilam Woodgrains (6)' },
      { id: 'Acrylic Laminates', label: 'Acrylic Marble Slabs (3)' },
      { id: 'Plywood Board', label: 'Plywood & Boards (5)' },
      { id: 'Charcoal Wall Panel', label: 'Fluted Louvers (1)' },
      { id: 'Resin Panel', label: 'Resin Panels (1)' },
      { id: 'Sunmica Laminate', label: 'Sunmica Laminate (2)' },
      { id: 'phenolic sheet', label: 'Phenolic Sheet (1)' },
      { id: 'decorative laminated sheet', label: 'Decorative Sheets (1)' },
    ];
  }, []);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return allProducts.filter((p) => {
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.design_code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [allProducts, selectedCategory, searchQuery]);

  const [openCollection, setOpenCollection] = useState<string | null>(null);

  const handleAddToEnquiry = (prod: Product) => {
    if (!enquiryItems.some((i) => i.id === prod.id)) {
      setEnquiryItems((prev) => [...prev, prod]);
    }
    setIsEnquiryListOpen(true);
  };

  const handleRemoveFromEnquiry = (id: string) => {
    setEnquiryItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleJumpToCatalogue = (category?: string) => {
    if (category) {
      setSelectedCategory(category);
    }
    const el = document.getElementById('catalogue');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  // ----------------------------------------------------
  // ROUTE 1: Dedicated Standalone Admin Page View
  // ----------------------------------------------------
  if (currentView === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen grid place-items-center text-sm text-neutral-500">Loading admin…</div>}>
      <AdminPage
        products={allProducts}
        spatialStages={spatialStages}
        customImages={customImages}
        onUpdateProduct={handleUpdateProduct}
        onAddProduct={handleAddProduct}
        onDeleteProduct={handleDeleteProduct}
        onUpdateImage={handleUpdateCustomImage}
        onResetImage={handleResetCustomImage}
        onResetAllImages={handleResetAllCustomImages}
        onUpdateSpatialStages={handleUpdateSpatialStages}
        onResetSpatialStages={handleResetSpatialStages}
        onExitAdmin={navigateToShowroom}
      />
      </Suspense>
    );
  }

  // ----------------------------------------------------
  // ROUTE 2: Public Customer Showroom View
  // ----------------------------------------------------
  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col font-sans selection:bg-neutral-900 selection:text-white">
      {/* 0. Intro loader with the Mantra Lam logo */}
      <IntroLoader />

      {/* 1. Header */}
      <Navbar
        overlay={isOverHero}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        enquiryCount={enquiryItems.length}
        onOpenEnquiryList={() => setIsEnquiryListOpen(true)}
        isAdminAuthenticated={false}
        onOpenAdmin={navigateToAdmin}
      />

      <main className="flex-1 w-full flex flex-col">
        {/* 2. Pinned Scrollytelling Hero */}
        <PhotoHero
          onShowCollection={(slug) => setOpenCollection(slug)}
          onOpenStudio={() => document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' })}
        />

        {/* 3. Drive collections: every range with its catalogue designs, photos, videos and PDFs */}
        <DriveCollections
          open={openCollection}
          onOpen={setOpenCollection}
          onSelectProduct={(p) => setActiveProduct(p)}
          onEnquire={(p) => setEnquiryProduct(p)}
          onAddToEnquiry={handleAddToEnquiry}
        />

        {/* 3a. Material Studio: one manufacturer room in each finish */}
        <MaterialStudio
          onOpenCollection={setOpenCollection}
          onEnquire={(p) => setEnquiryProduct(p)}
          onAddToEnquiry={handleAddToEnquiry}
        />

        {/* 3b. Featured ranges from the website catalogue */}
        <FeaturedCollections onSelectCategory={(cat) => handleJumpToCatalogue(cat)} />

        {/* 4. Spatial Applications */}
        <Applications />

        {/* 5. Complete Material Catalogue Grid */}
        <section id="catalogue" className="py-14 sm:py-20 md:py-28 border-b border-neutral-200 bg-neutral-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6 sm:gap-8">
            {/* Header & Search */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 pb-5 sm:pb-6 border-b border-neutral-200">
              <div>
                <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1.5 sm:mb-2 font-semibold">
                  Complete Catalogue Archive
                </span>
                <h2 className="text-2xl sm:text-3xl md:text-4xl text-neutral-900 font-bold flex items-center gap-2.5 sm:gap-3 flex-wrap tracking-tight">
                  <span>Architectural Surface Library</span>
                  <span className="text-xs sm:text-sm font-normal text-neutral-600 bg-neutral-200/70 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded border border-neutral-300">
                    {filteredProducts.length} items
                  </span>
                </h2>
              </div>

              {/* Action buttons: Admin Portal trigger & Search Filter */}
              <div className="w-full md:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                <button
                  onClick={navigateToAdmin}
                  className="px-3.5 py-2 bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-300 text-xs font-semibold uppercase tracking-wider rounded flex items-center justify-center gap-2 transition-colors"
                  title="Administrator Portal"
                >
                  <Lock className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Admin Portal</span>
                </button>

                <div className="w-full sm:w-72 relative">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-neutral-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by code or finish..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none placeholder:text-neutral-400"
                  />
                </div>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider rounded whitespace-nowrap transition-colors border ${
                    selectedCategory === c.id
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Product Cards Grid */}
            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onSelect={(prod) => setActiveProduct(prod)}
                    onEnquire={(prod) => setEnquiryProduct(prod)}
                  />
                ))}
              </div>
            ) : (
              <div className="p-16 text-center bg-white border border-neutral-200 rounded-md flex flex-col items-center justify-center gap-3">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">Material Index</span>
                <h4 className="text-xl font-bold text-neutral-900">No Materials Found</h4>
                <p className="text-xs text-neutral-600 max-w-sm">
                  No materials match your active search filter. Reset filters to view all 80 catalogued designs.
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-neutral-900 text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-neutral-800 transition-colors"
                >
                  <span>Reset Material Filters</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 6. About Mahaveer Decor World & Nikesh Jain */}
        <AboutSection />

        {/* 7. Contact & Location Information */}
        <ContactSection />
      </main>

      {/* 8. Editorial Luxury Footer */}
      <Footer onOpenAdmin={navigateToAdmin} />

      {/* Single Product Specification Enquiry Modal (Direct Aeonzap Engine API) */}
      <EnquiryModal
        product={enquiryProduct}
        onClose={() => setEnquiryProduct(null)}
      />

      {/* Product Detail Modal */}
      <ProductModal
        product={currentActiveProduct}
        onClose={() => setActiveProduct(null)}
        onEnquire={(p) => {
          setEnquiryProduct(p);
          setActiveProduct(null);
        }}
        onAddToSchedule={(p) => handleAddToEnquiry(p)}
        isAdminAuthenticated={false}
      />

      {/* Multi-Item Specification Schedule Drawer/Modal */}
      <EnquiryListModal
        isOpen={isEnquiryListOpen}
        onClose={() => setIsEnquiryListOpen(false)}
        items={enquiryItems}
        onRemoveItem={handleRemoveFromEnquiry}
        onClearAll={() => setEnquiryItems([])}
      />
    </div>
  );
}

export default App;
