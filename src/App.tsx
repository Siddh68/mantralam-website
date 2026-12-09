import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import rawCatalogue from './data/catalogue.json';
import type { Product, SpatialStageConfig } from './types';
import { IntroLoader } from './components/IntroLoader';
import { Navbar } from './components/Navbar';
import productMedia from './data/product-media.json';
import siteImageUpgrades from './data/site-image-upgrades.json';
import sitePhotoEnhanced from './data/site-photo-enhanced.json';
import { driveImage } from './lib/drive';
import { PhotoHero } from './components/hero/PhotoHero';
import { Catalogue } from './components/collections/Catalogue';
import { MaterialStudio } from './components/studio/MaterialStudio';
import { Applications } from './components/Applications';
import { ProductModal } from './components/ProductModal';
import { EnquiryModal } from './components/EnquiryModal';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { EnquiryListModal } from './components/EnquiryListModal';
// admin tools load only when /admin is opened
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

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
        // otherwise a sharper crop of the same design from the manufacturer's catalogue page
        const sharper = (siteImageUpgrades as Record<string, string>)[p.id];
        if (!media?.length && sharper && !override.primary_image) {
          withOverride = { ...withOverride, primary_image: `./${sharper}`, gallery: [`./${sharper}`, p.primary_image, ...(p.gallery || [])] };
        }
        // otherwise the AI-enhanced photo (scripts/enhance-site-photos.py); originals stay in the gallery
        const enhanced = (sitePhotoEnhanced as Record<string, string>)[p.id];
        if (!media?.length && !sharper && enhanced && !override.primary_image) {
          withOverride = { ...withOverride, primary_image: `./${enhanced}`, gallery: [`./${enhanced}`, ...(p.gallery || [])] };
        } else if (!override.primary_image && withOverride.primary_image === p.edgeband_image) {
          // never lead with the thin edge-band strip when a photo of the laminate itself exists
          const laminate = (p.gallery || []).find((g) => g !== p.edgeband_image);
          if (laminate) withOverride = { ...withOverride, primary_image: laminate };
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

        {/* 3. The catalogue: website products and every catalogue design, one grid */}
        <Catalogue
          siteProducts={allProducts}
          query={searchQuery}
          onQuery={setSearchQuery}
          category={selectedCategory}
          onCategory={setSelectedCategory}
          open={openCollection}
          onOpen={setOpenCollection}
          onSelectProduct={(p) => setActiveProduct(p)}
          onEnquire={(p) => setEnquiryProduct(p)}
          onAddToEnquiry={handleAddToEnquiry}
          onOpenAdmin={navigateToAdmin}
        />

        {/* 3a. Material Studio: one manufacturer room in each finish */}
        <MaterialStudio
          products={allProducts}
          onOpenCollection={setOpenCollection}
          onEnquire={(p) => setEnquiryProduct(p)}
          onAddToEnquiry={handleAddToEnquiry}
        />

        {/* 4. Spatial Applications */}
        <Applications onOpenCollection={setOpenCollection} />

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
