import { useState, useMemo, useEffect } from 'react';
import rawCatalogue from './data/catalogue.json';
import type { Product } from './types';
import { IntroLoader } from './components/IntroLoader';
import { Navbar } from './components/Navbar';
import bundledProductMedia from './data/product-media.json';
import { fetchLive } from './lib/live';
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

const baseProducts: Product[] = rawCatalogue as Product[];


export // Catalogue data comes only from the build (the browser-only admin editor was removed)
const customImages: Record<string, string> = {};
const productOverrides: Record<string, Partial<Product>> = {};
const deletedProductIds: string[] = [];

function App() {
  // State Management
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [enquiryProduct, setEnquiryProduct] = useState<Product | null>(null);
  const [enquiryItems, setEnquiryItems] = useState<Product[]>([]);
  const [isEnquiryListOpen, setIsEnquiryListOpen] = useState(false);
  const [isOverHero, setIsOverHero] = useState(true);

  // Drive photos matched to store products: bundled copy first, then the live engine's version
  const [productMedia, setProductMedia] = useState(bundledProductMedia as Record<string, { media: { id: string }[] }>);
  useEffect(() => {
    fetchLive('product-media', async () => bundledProductMedia).then((m) => setProductMedia(m as Record<string, { media: { id: string }[] }>));
  }, []);


  // Derive consolidated active catalogue
  const allProducts = useMemo(() => {
    const deletedSet = new Set(deletedProductIds);
    const combined = baseProducts
      .filter((p) => !deletedSet.has(p.id))
      .map((p) => {
        const override = productOverrides[p.id] || {};
        let withOverride = { ...p, ...override };
        // higher-resolution manufacturer photos from Drive (exact code/name matches only)
        const media = productMedia[p.id]?.media;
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
  }, [productMedia]);

  // Keep active modal product in sync
  const currentActiveProduct = useMemo(() => {
    if (!activeProduct) return null;
    return allProducts.find((p) => p.id === activeProduct.id) || activeProduct;
  }, [activeProduct, allProducts]);

  // Show header once user scrolls past hero section
  useEffect(() => {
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
  }, []);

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
      <Footer />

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
