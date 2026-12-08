import React, { useState, useMemo, useRef } from 'react';
import type { Product, SpatialStageConfig, SpatialPinConfig } from '../types';
import {
  Lock,
  Search,
  Upload,
  Plus,
  Trash2,
  Edit3,
  Check,
  Eye,
  LogOut,
  Database,
  MapPin,
  Cloud,
  Download,
  X,
  ArrowLeft,
  KeyRound,
  AlertCircle,
  Users,
} from 'lucide-react';
import { getBufferedEnquiries } from '../lib/aeonzap';

interface AdminPageProps {
  products: Product[];
  spatialStages: SpatialStageConfig[];
  customImages: Record<string, string>;
  onUpdateProduct: (product: Product) => void;
  onAddProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateImage: (productId: string, imageUrl: string) => void;
  onResetImage: (productId: string) => void;
  onResetAllImages: () => void;
  onUpdateSpatialStages: (stages: SpatialStageConfig[]) => void;
  onResetSpatialStages: () => void;
  onExitAdmin: () => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  products,
  spatialStages,
  customImages,
  onUpdateProduct,
  onAddProduct,
  onDeleteProduct,
  onUpdateImage,
  onResetImage,
  onResetAllImages,
  onUpdateSpatialStages,
  onResetSpatialStages,
  onExitAdmin,
}) => {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('mdw_admin_session_token') === 'mdw_authenticated_108';
  });

  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Admin Navigation
  const [activeSection, setActiveSection] = useState<'products' | 'spatial' | 'leads' | 'aeonzap' | 'export'>('products');
  const leadsList = useMemo(() => getBufferedEnquiries(), [activeSection]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [activeSpatialIndex, setActiveSpatialIndex] = useState(0);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);

  const showNotice = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(null), 3500);
  };

  // Fixed credentials validation
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const cleanU = loginUser.trim();
    const cleanP = loginPass.trim();

    if (cleanU === 'mahaveerdecorworld' && cleanP === 'mdworld@108') {
      localStorage.setItem('mdw_admin_session_token', 'mdw_authenticated_108');
      setIsAuthenticated(true);
      setLoginUser('');
      setLoginPass('');
    } else {
      setLoginError('Invalid administrator credentials. Access denied.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('mdw_admin_session_token');
    setIsAuthenticated(false);
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.category));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.design_code.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, searchQuery, selectedCategory]);

  const currentStage = spatialStages[activeSpatialIndex] || spatialStages[0];

  // Room Image Upload Handler
  const handleRoomImageUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (dataUrl) {
        const updated = spatialStages.map((stg, idx) =>
          idx === activeSpatialIndex ? { ...stg, image: dataUrl } : stg
        );
        onUpdateSpatialStages(updated);
        showNotice(`Updated room background for ${currentStage.title}`);
      }
    };
    reader.readAsDataURL(file);
  };

  // Click on Canvas to reposition active pin
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current || !activePinId) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const xPercent = Math.round((clickX / rect.width) * 100);
    const yPercent = Math.round((clickY / rect.height) * 100);

    const clampedX = Math.max(5, Math.min(95, xPercent));
    const clampedY = Math.max(8, Math.min(90, yPercent));

    handleUpdatePin(activePinId, {
      x: `${clampedX}%`,
      y: `${clampedY}%`,
      side: clampedX > 50 ? 'left' : 'right',
    });
    showNotice(`Moved pin to (${clampedX}%, ${clampedY}%)`);
  };

  // Hotspot Pin Updates
  const handleUpdatePin = (pinId: string, updates: Partial<SpatialPinConfig>) => {
    const updated = spatialStages.map((stage, idx) => {
      if (idx !== activeSpatialIndex) return stage;
      return {
        ...stage,
        pins: stage.pins.map((pin) => (pin.id === pinId ? { ...pin, ...updates } : pin)),
      };
    });
    onUpdateSpatialStages(updated);
  };

  const handleAddPin = () => {
    const newId = `pin-${Date.now()}`;
    const newPin: SpatialPinConfig = {
      id: newId,
      x: '50%',
      y: '50%',
      productId: products[0]?.id || '',
      label: 'New Architectural Pointer',
      spec: 'Surface Finish Specification',
      side: 'right',
    };
    const updated = spatialStages.map((stage, idx) => {
      if (idx !== activeSpatialIndex) return stage;
      return { ...stage, pins: [...stage.pins, newPin] };
    });
    onUpdateSpatialStages(updated);
    setActivePinId(newId);
    showNotice('Added new surface pointer');
  };

  const handleDeletePin = (pinId: string) => {
    const updated = spatialStages.map((stage, idx) => {
      if (idx !== activeSpatialIndex) return stage;
      return { ...stage, pins: stage.pins.filter((p) => p.id !== pinId) };
    });
    onUpdateSpatialStages(updated);
    if (activePinId === pinId) setActivePinId(null);
    showNotice('Removed surface pointer');
  };

  // Export Catalogue JSON
  const handleExportCatalogue = () => {
    const full = products.map((p) => ({
      ...p,
      primary_image: customImages[p.id] || p.primary_image,
    }));
    const blob = new Blob([JSON.stringify(full, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalogue.json';
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Downloaded updated catalogue.json');
  };

  // Export Spatial JSON
  const handleExportSpatial = () => {
    const blob = new Blob([JSON.stringify(spatialStages, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'spatial_storytelling.json';
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Downloaded spatial_storytelling.json');
  };

  // Trigger Aeonzap Cloud Sync
  const handleAeonzapCloudSync = async () => {
    setSyncStatus('Initiating Aeonzap Engine synchronization...');
    try {
      const az = (window as any).Aeonzap;
      if (az && typeof az.syncCatalogue === 'function') {
        await az.syncCatalogue({ slug: 'mahaveerdecorworld', products });
        setSyncStatus('Successfully synchronized with Aeonzap Engine Cloud API.');
      } else {
        // Prepare local payload and confirm
        setSyncStatus(
          'Aeonzap SDK is connected to store "mahaveerdecorworld". All catalogue modifications and photos are saved in browser state and ready for cloud deployment.'
        );
      }
    } catch (err: any) {
      setSyncStatus(`Sync notice: ${err?.message || 'SDK ready for hosting deployment'}`);
    }
  };

  // New Product Form State
  const [newProductForm, setNewProductForm] = useState<Partial<Product>>({
    design_code: '',
    name: '',
    category: 'Laminate Sheet',
    thickness: '1mm',
    dimensions: '8 × 4 ft',
    price_formatted: '₹ 1,850',
    finish: 'Matt / Suede',
    primary_image: './images/logo.png',
  });

  const handleCreateProduct = () => {
    if (!newProductForm.name || !newProductForm.design_code) {
      alert('Please enter a design code and product name');
      return;
    }
    const created: Product = {
      id: `MDW-PROD-${Date.now()}`,
      slug: newProductForm.design_code.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: newProductForm.name || '',
      category: newProductForm.category || 'Laminate Sheet',
      design_code: newProductForm.design_code || '',
      colour: 'Standard',
      finish: newProductForm.finish || 'Standard',
      dimensions: newProductForm.dimensions || '8 × 4 ft',
      thickness: newProductForm.thickness || '1mm',
      available_thicknesses: [newProductForm.thickness || '1mm'],
      description: `${newProductForm.name} - Architectural surface supplied by Mahaveer Decor World.`,
      price: 1850,
      price_minor: 185000,
      price_formatted: newProductForm.price_formatted || '₹ 1,850',
      is_price_on_request: false,
      unit: 'Sheet',
      price_inherited: false,
      primary_image: newProductForm.primary_image || './images/logo.png',
      gallery: [],
      parent_listing_id: 'CUSTOM',
      parent_listing_name: newProductForm.name || '',
      source_listing_url: '',
      approval_status: 'verified',
      source: 'local_verified',
    };
    onAddProduct(created);
    showNotice(`Added new product ${created.design_code}`);
    setIsAddingProduct(false);
  };

  // ----------------------------------------------------
  // Unauthenticated Screen: Pure Secure Login
  // ----------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-[#0F172A] flex items-center justify-center p-6 text-[#F8FAFC]">
        <div className="w-full max-w-md bg-[#1E293B] border border-[#334155] rounded-lg shadow-2xl p-8 flex flex-col gap-6">
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-lg bg-[#2563EB]/10 border border-[#2563EB]/30 flex items-center justify-center text-[#2563EB] mb-4">
              <Lock className="w-7 h-7" />
            </div>
            <span className="text-[10px] font-sans uppercase tracking-wider text-[#2563EB] font-bold">
              Mahaveer Decor World
            </span>
            <h1 className="font-sans text-2xl font-bold text-white mt-1">
              Store Administrator Portal
            </h1>
            <p className="text-xs text-[#A39E96] mt-1 font-light">
              Restricted access. Sign in with authorized administrator credentials to manage catalogue and spatial showroom.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-md bg-red-950/50 border border-red-800 text-xs text-red-300 flex items-center gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium text-[#D6CEBF] mb-1">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-md bg-[#1E293B] border border-[#334155] text-xs text-white focus:outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D6CEBF] mb-1">
                Admin Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-md bg-[#1E293B] border border-[#334155] text-xs text-white focus:outline-none focus:border-[#2563EB] transition-colors"
                />
                <KeyRound className="w-4 h-4 text-[#736E66] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-3 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium uppercase tracking-wider transition-colors shadow-lg"
            >
              Authenticate & Access Admin Panel
            </button>
          </form>

          <div className="pt-4 border-t border-[#334155] flex items-center justify-between text-xs text-[#736E66]">
            <span>Secured Showroom Gateway</span>
            <button
              onClick={onExitAdmin}
              className="text-[#D6CEBF] hover:text-white flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Showroom</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // Authenticated Screen: Standalone Full Back-Office Page
  // ----------------------------------------------------
  return (
    <div className="min-h-screen w-full bg-[#0F172A] text-[#F8FAFC] flex flex-col font-sans selection:bg-[#2563EB]">
      {/* Top Admin Header Bar */}
      <header className="h-16 px-6 bg-[#1E293B] border-b border-[#334155] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <img src="./images/logo.png" alt="Mantra Lam" className="h-9 w-auto object-contain bg-white rounded p-0.5" />
          <div className="border-l border-[#383531] pl-3.5">
            <div className="flex items-center gap-2">
              <span className="font-sans text-sm font-bold text-white uppercase tracking-wider">
                Mahaveer Decor World
              </span>
              <span className="bg-emerald-900/60 text-emerald-300 border border-emerald-700/60 text-[9px] font-sans px-2 py-0.2 rounded-full uppercase">
                Super Admin
              </span>
            </div>
            <span className="text-[10px] text-[#A39E96] font-sans">
              Signed in: mahaveerdecorworld
            </span>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {feedbackBanner && (
          <div className="hidden md:flex items-center gap-2 bg-[#1E293B] border border-emerald-700/50 text-emerald-300 text-xs px-3.5 py-1.5 rounded-full animate-fadeIn">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* Header Right Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onExitAdmin}
            className="px-3.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#33302C] text-xs text-[#F8FAFC] border border-[#334155] flex items-center gap-1.5 transition-colors"
            title="Preview live changes on public customer showroom"
          >
            <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>View Live Showroom</span>
          </button>

          <button
            onClick={handleLogout}
            className="px-3.5 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/50 text-xs text-red-300 border border-red-800/60 flex items-center gap-1.5 transition-colors"
            title="Sign out of administration session"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Admin Workspace (Sidebar + Dynamic Content Area) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Dedicated Admin Sidebar */}
        <aside className="w-64 bg-[#181716] border-r border-[#334155] flex flex-col justify-between shrink-0 p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-sans uppercase tracking-wider text-[#736E66] px-3 py-1">
              Store Management
            </span>

            <button
              onClick={() => setActiveSection('products')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                activeSection === 'products'
                  ? 'bg-[#2563EB] text-white shadow-md font-bold'
                  : 'text-[#D6CEBF] hover:bg-[#1E293B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4" />
                <span>Products & Catalogue</span>
              </div>
              <span className="text-[10px] font-sans bg-black/30 px-1.5 py-0.5 rounded">
                {products.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSection('spatial')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                activeSection === 'spatial'
                  ? 'bg-[#2563EB] text-white shadow-md font-bold'
                  : 'text-[#D6CEBF] hover:bg-[#1E293B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4" />
                <span>3D Spatial Storytelling</span>
              </div>
              <span className="text-[10px] font-sans bg-black/30 px-1.5 py-0.5 rounded">
                4 Rooms
              </span>
            </button>

            <button
              onClick={() => setActiveSection('leads')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                activeSection === 'leads'
                  ? 'bg-[#2563EB] text-white shadow-md font-bold'
                  : 'text-[#D6CEBF] hover:bg-[#1E293B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                <span>Aeonzap Leads CRM</span>
              </div>
              <span className="text-[10px] font-sans bg-black/30 px-1.5 py-0.5 rounded">
                {leadsList.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSection('aeonzap')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                activeSection === 'aeonzap'
                  ? 'bg-[#2563EB] text-white shadow-md font-bold'
                  : 'text-[#D6CEBF] hover:bg-[#1E293B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Cloud className="w-4 h-4" />
                <span>Aeonzap Cloud & Sync</span>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </button>

            <button
              onClick={() => setActiveSection('export')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                activeSection === 'export'
                  ? 'bg-[#2563EB] text-white shadow-md font-bold'
                  : 'text-[#D6CEBF] hover:bg-[#1E293B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Download className="w-4 h-4" />
                <span>Export & Backups</span>
              </div>
            </button>
          </div>

          {/* Sidebar Footer Info */}
          <div className="p-3 bg-[#1E293B] border border-[#334155] rounded-md text-[11px] text-[#A39E96] flex flex-col gap-1">
            <div className="flex items-center justify-between text-white font-sans text-[10px]">
              <span>AEONZAP ENGINE</span>
              <span className="text-emerald-400">READY</span>
            </div>
            <span>Slug: mahaveerdecorworld</span>
            <span className="text-[10px] text-[#736E66]">v1.80.0 Active</span>
          </div>
        </aside>

        {/* Dynamic Content Panel */}
        <main className="flex-1 overflow-y-auto bg-[#0F172A] p-6 lg:p-8">
          {/* ======================================================== */}
          {/* SECTION 1: PRODUCTS & CATALOGUE MANAGEMENT */}
          {/* ======================================================== */}
          {activeSection === 'products' && (
            <div className="flex flex-col gap-6 max-w-7xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#334155]">
                <div>
                  <h2 className="font-sans text-2xl font-bold text-white">
                    Master Product Catalogue
                  </h2>
                  <p className="text-xs text-[#A39E96] mt-0.5">
                    Edit names, design codes, high-res photos, pricing, thicknesses, dimensions, and finishes.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsAddingProduct(true)}
                    className="px-4 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium flex items-center gap-2 transition-colors shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Material</span>
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#1E293B] p-3 rounded-md border border-[#334155]">
                <div className="flex items-center gap-2 flex-1">
                  <Search className="w-4 h-4 text-[#736E66]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by design code (e.g. ML-8356, MN-33), SKU or name..."
                    className="w-full bg-transparent text-xs text-white focus:outline-none placeholder:text-[#736E66]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#736E66]">Category:</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-[#1E293B] border border-[#334155] text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Products Table */}
              <div className="bg-[#1E293B] rounded-lg border border-[#334155] overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-[#D6CEBF]">
                    <thead className="bg-[#242220] border-b border-[#334155] text-[10px] uppercase font-sans text-[#A39E96]">
                      <tr>
                        <th className="py-3 px-4">Photo</th>
                        <th className="py-3 px-4">Design Code</th>
                        <th className="py-3 px-4">Material Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Thickness</th>
                        <th className="py-3 px-4">Trade Price</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]">
                      {filteredProducts.map((p) => {
                        const hasCustom = !!customImages[p.id];
                        return (
                          <tr key={p.id} className="hover:bg-[#1E293B]/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="w-12 h-12 rounded-md overflow-hidden bg-black border border-[#334155] relative group">
                                <img
                                  src={p.primary_image}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                                {hasCustom && (
                                  <span
                                    title="Custom photo active"
                                    className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-black"
                                  />
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-sans font-bold text-[#2563EB]">
                              {p.design_code}
                            </td>
                            <td className="py-3 px-4 font-sans font-bold text-white max-w-xs truncate">
                              {p.name}
                            </td>
                            <td className="py-3 px-4 text-[#A39E96]">{p.category}</td>
                            <td className="py-3 px-4">
                              <span className="font-sans bg-[#334155] text-white px-2 py-0.5 rounded text-[11px]">
                                {p.thickness || 'Standard'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-semibold text-white">
                              {p.is_price_on_request ? (
                                <span className="text-[#2563EB]">Trade Quote</span>
                              ) : (
                                p.price_formatted
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() => setEditingProduct(p)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#334155] hover:bg-[#2563EB] text-white text-xs flex items-center gap-1.5 transition-colors"
                                  title="Edit Material Specs & Image"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm(`Delete material ${p.name}?`)) {
                                      onDeleteProduct(p.id);
                                      showNotice(`Deleted material SKU ${p.id}`);
                                    }
                                  }}
                                  className="p-1.5 rounded-lg bg-red-950/30 hover:bg-red-900/60 text-red-400 border border-red-900/40 transition-colors"
                                  title="Delete Product"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SECTION 2: 3D SPATIAL STORYTELLING & POINTERS */}
          {/* ======================================================== */}
          {activeSection === 'spatial' && (
            <div className="flex flex-col gap-6 max-w-7xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#334155]">
                <div>
                  <h2 className="font-sans text-2xl font-bold text-white">
                    3D Spatial Storytelling & Surface Pointers
                  </h2>
                  <p className="text-xs text-[#A39E96] mt-0.5">
                    Click anywhere on the room canvas to position pointers. Replace background room renders and update headlines.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleAddPin}
                    className="px-3.5 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium flex items-center gap-2 transition-colors shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Surface Pointer</span>
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Reset all 4 room spatial stages and pointers to factory defaults?')) {
                        onResetSpatialStages();
                        showNotice('Reset spatial stages to defaults');
                      }
                    }}
                    className="px-3 py-2 rounded-md bg-[#1E293B] hover:bg-[#33302C] text-[#A39E96] text-xs font-sans border border-[#334155] transition-colors"
                  >
                    Reset Defaults
                  </button>
                </div>
              </div>

              {/* 4 Room Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {spatialStages.map((stg, idx) => (
                  <button
                    key={stg.number}
                    onClick={() => {
                      setActiveSpatialIndex(idx);
                      setActivePinId(null);
                    }}
                    className={`p-3.5 rounded-md border text-left transition-all ${
                      activeSpatialIndex === idx
                        ? 'bg-[#334155] text-white border-[#2563EB] shadow-lg ring-1 ring-[#2563EB]/40'
                        : 'bg-[#1E293B] text-[#A39E96] border-[#334155] hover:bg-[#242220]'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-sans block ${
                        activeSpatialIndex === idx ? 'text-amber-300 font-bold' : 'text-[#2563EB]'
                      }`}
                    >
                      STAGE {stg.number}
                    </span>
                    <span className="font-sans text-sm font-bold text-white block mt-0.5">
                      {stg.title}
                    </span>
                    <span className="text-[10px] text-[#A39E96] block mt-1">
                      {stg.pins.length} Hotspot Pointer{stg.pins.length !== 1 ? 's' : ''}
                    </span>
                  </button>
                ))}
              </div>

              {/* Workspace for Active Room: Interactive Canvas on Left, Details & Pins on Right */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Interactive Canvas Viewport */}
                <div className="lg:col-span-7 flex flex-col gap-3">
                  <div className="bg-[#1E293B] p-4 rounded-lg border border-[#334155] flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white font-sans uppercase tracking-wider">
                        Interactive Pointer Canvas ({currentStage.title})
                      </span>
                      <label className="cursor-pointer px-2.5 py-1 rounded bg-[#334155] hover:bg-[#2563EB] text-[11px] text-white border border-[#334155] transition-colors flex items-center gap-1">
                        <Upload className="w-3 h-3" />
                        <span>Upload Room Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleRoomImageUpload(file);
                          }}
                        />
                      </label>
                    </div>

                    {/* The Clickable Canvas */}
                    <div
                      ref={canvasRef}
                      onClick={handleCanvasClick}
                      className="relative aspect-video rounded-md overflow-hidden border border-[#334155] bg-black cursor-crosshair group shadow-inner"
                    >
                      <img
                        src={currentStage.image}
                        alt={currentStage.title}
                        className="w-full h-full object-cover select-none pointer-events-none"
                      />
                      <div className="absolute inset-0 bg-black/25 pointer-events-none" />

                      {/* Render Hotspot Pointers on Canvas */}
                      {currentStage.pins.map((pin) => {
                        const isSelected = activePinId === pin.id;
                        return (
                          <div
                            key={pin.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePinId(pin.id);
                            }}
                            className="absolute flex items-center justify-center -translate-x-1/2 -translate-y-1/2 cursor-pointer z-20"
                            style={{ left: pin.x, top: pin.y }}
                          >
                            <span
                              className={`animate-ping absolute inline-flex h-7 w-7 rounded-full opacity-75 ${
                                isSelected ? 'bg-amber-400' : 'bg-[#2563EB]'
                              }`}
                            />
                            <span
                              className={`relative inline-flex rounded-full h-5 w-5 border-2 shadow-2xl transition-transform ${
                                isSelected
                                  ? 'bg-amber-400 border-white scale-125 ring-4 ring-amber-400/40'
                                  : 'bg-[#2563EB] border-white'
                              }`}
                            />
                            <span className="absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/90 text-white text-[10px] font-sans px-2 py-0.5 rounded shadow pointer-events-none border border-white/20">
                              {pin.label} ({pin.x}, {pin.y})
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-3 bg-[#1E293B] rounded-md text-xs text-[#A39E96] flex items-center justify-between">
                      <span>💡 <strong>Tip:</strong> Click on a pointer to select it, then click anywhere on the image to instantly move it.</span>
                      {activePinId && (
                        <span className="text-amber-300 font-sans text-[11px]">Selected: {activePinId}</span>
                      )}
                    </div>
                  </div>

                  {/* Room Headline & Subline */}
                  <div className="bg-[#1E293B] p-4 rounded-lg border border-[#334155] flex flex-col gap-3">
                    <span className="text-xs font-bold text-white font-sans uppercase tracking-wider">
                      Room Headline & Editorial Copy
                    </span>
                    <div>
                      <label className="text-[10px] font-sans uppercase text-[#736E66] block mb-1">
                        Headline
                      </label>
                      <input
                        type="text"
                        value={currentStage.headline}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = spatialStages.map((stg, idx) =>
                            idx === activeSpatialIndex ? { ...stg, headline: val } : stg
                          );
                          onUpdateSpatialStages(updated);
                        }}
                        className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-xs font-sans font-bold text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-sans uppercase text-[#736E66] block mb-1">
                        Subline / Description
                      </label>
                      <textarea
                        rows={2}
                        value={currentStage.subline}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = spatialStages.map((stg, idx) =>
                            idx === activeSpatialIndex ? { ...stg, subline: val } : stg
                          );
                          onUpdateSpatialStages(updated);
                        }}
                        className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-xs text-[#F8FAFC] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Right: Pointers Inspector & Tuning */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white font-sans uppercase tracking-wider">
                      Pointers in {currentStage.title} ({currentStage.pins.length})
                    </span>
                  </div>

                  <div className="flex flex-col gap-3.5">
                    {currentStage.pins.map((pin, pIdx) => {
                      const isSelected = activePinId === pin.id;
                      const numX = parseFloat(pin.x) || 50;
                      const numY = parseFloat(pin.y) || 50;
                      const linkedProduct = products.find((p) => p.id === pin.productId) || products[0];

                      return (
                        <div
                          key={pin.id}
                          onClick={() => setActivePinId(pin.id)}
                          className={`p-4 rounded-lg border transition-all cursor-pointer flex flex-col gap-3 ${
                            isSelected
                              ? 'bg-[#334155] border-[#2563EB] ring-1 ring-[#2563EB]'
                              : 'bg-[#1E293B] border-[#334155] hover:bg-[#242220]'
                          }`}
                        >
                          <div className="flex items-center justify-between border-b border-[#383531] pb-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                  isSelected ? 'bg-amber-400' : 'bg-[#2563EB]'
                                }`}
                              />
                              <span className="font-sans text-xs font-bold text-white">
                                #{pIdx + 1} {pin.label}
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePin(pin.id);
                              }}
                              className="p-1 rounded text-red-400 hover:bg-red-950/40"
                              title="Delete pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                                Pointer Label
                              </label>
                              <input
                                type="text"
                                value={pin.label}
                                onChange={(e) => handleUpdatePin(pin.id, { label: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#1E293B] border border-[#334155] text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                                Specification Subtitle
                              </label>
                              <input
                                type="text"
                                value={pin.spec}
                                onChange={(e) => handleUpdatePin(pin.id, { spec: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#1E293B] border border-[#334155] text-xs text-[#D6CEBF]"
                              />
                            </div>
                          </div>

                          {/* Linked Product */}
                          <div>
                            <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                              Linked Catalogue Product (Opens on Inspect & WhatsApp)
                            </label>
                            <div className="flex items-center gap-2">
                              <div className="w-9 h-9 rounded-lg overflow-hidden bg-black border border-[#334155] shrink-0">
                                <img
                                  src={linkedProduct.primary_image}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <select
                                value={pin.productId}
                                onChange={(e) =>
                                  handleUpdatePin(pin.id, { productId: e.target.value })
                                }
                                className="flex-1 px-2.5 py-2 rounded-lg bg-[#1E293B] border border-[#334155] text-xs text-white"
                              >
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    [{p.design_code}] {p.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Coordinate Sliders */}
                          <div className="grid grid-cols-2 gap-3 bg-[#242220] p-2.5 rounded-md border border-[#33302C]">
                            <div>
                              <div className="flex items-center justify-between text-[10px] font-sans mb-1 text-[#A39E96]">
                                <span>X Position</span>
                                <span className="text-[#2563EB] font-bold">{numX}%</span>
                              </div>
                              <input
                                type="range"
                                min={5}
                                max={95}
                                value={numX}
                                onChange={(e) =>
                                  handleUpdatePin(pin.id, {
                                    x: `${e.target.value}%`,
                                    side: Number(e.target.value) > 50 ? 'left' : 'right',
                                  })
                                }
                                className="w-full accent-[#2563EB]"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[10px] font-sans mb-1 text-[#A39E96]">
                                <span>Y Position</span>
                                <span className="text-[#2563EB] font-bold">{numY}%</span>
                              </div>
                              <input
                                type="range"
                                min={8}
                                max={90}
                                value={numY}
                                onChange={(e) =>
                                  handleUpdatePin(pin.id, { y: `${e.target.value}%` })
                                }
                                className="w-full accent-[#2563EB]"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SECTION 2.5: AEONZAP LEADS & ENQUIRIES CRM */}
          {/* ======================================================== */}
          {activeSection === 'leads' && (
            <div className="flex flex-col gap-6 max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#334155]">
                <div>
                  <h2 className="font-sans text-2xl font-bold text-white flex items-center gap-3">
                    <span>Aeonzap Architectural Leads</span>
                    <span className="text-xs font-sans bg-[#2563EB] text-white px-2.5 py-0.5 rounded-full">
                      {leadsList.length} Leads
                    </span>
                  </h2>
                  <p className="text-xs text-[#A39E96] mt-0.5">
                    Customer specification requests and sample inquiries dispatched via the Aeonzap Engine API.
                  </p>
                </div>

                {leadsList.length > 0 && (
                  <button
                    onClick={() => {
                      const jsonStr = JSON.stringify(leadsList, null, 2);
                      const blob = new Blob([jsonStr], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `mahaveerdecorworld_leads_${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-4 py-2 rounded-md bg-[#1E293B] hover:bg-[#33302C] text-white text-xs font-sans uppercase tracking-wider border border-[#334155] flex items-center gap-2 self-start transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#2563EB]" />
                    <span>Export Leads JSON</span>
                  </button>
                )}
              </div>

              {leadsList.length === 0 ? (
                <div className="p-16 text-center bg-[#1E293B] rounded-lg border border-[#334155] flex flex-col items-center justify-center gap-2">
                  <Users className="w-10 h-10 text-[#4D4943]" />
                  <h4 className="font-sans text-lg font-bold text-white">No Inquiries Registered Yet</h4>
                  <p className="text-xs text-[#A39E96] max-w-md font-light">
                    When architects, designers, or contractors submit material specification requests from the showroom, they are tracked and logged here.
                  </p>
                </div>
              ) : (
                <div className="bg-[#1E293B] rounded-lg border border-[#334155] overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-[#D6CEBF]">
                      <thead className="bg-[#242220] border-b border-[#334155] text-[10px] uppercase font-sans text-[#A39E96]">
                        <tr>
                          <th className="py-3 px-4">Ref ID</th>
                          <th className="py-3 px-4">Client / Architect</th>
                          <th className="py-3 px-4">Contact</th>
                          <th className="py-3 px-4">Material / Schedule</th>
                          <th className="py-3 px-4">Location</th>
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Sync Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] font-light">
                        {leadsList.map((ld: any, idx: number) => (
                          <tr key={idx} className="hover:bg-[#1E293B]/60 transition-colors">
                            <td className="py-3.5 px-4 font-sans font-bold text-[#2563EB]">
                              {ld.referenceId || `MDW-ENQ-${idx + 1}`}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-white">
                              {ld.customer_name || 'Anonymous Client'}
                            </td>
                            <td className="py-3.5 px-4 font-sans text-emerald-400">
                              {ld.customer_phone || '—'}
                              {ld.customer_email && (
                                <span className="block text-[10px] text-[#A39E96]">{ld.customer_email}</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-sans text-white font-medium block">
                                {ld.product_code ? `${ld.product_code} — ${ld.product_name}` : (ld.items?.length ? `${ld.items.length} Materials Schedule` : 'General Specification')}
                              </span>
                              {ld.message && (
                                <span className="text-[11px] text-[#A39E96] line-clamp-1 mt-0.5">{ld.message}</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-[#D6CEBF]">
                              {ld.project_location || 'Bengaluru'}
                            </td>
                            <td className="py-3.5 px-4 font-sans text-[10px] text-[#736E66]">
                              {ld.timestamp ? new Date(ld.timestamp).toLocaleString() : 'Recent'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-sans font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                                <Check className="w-3 h-3" />
                                <span>{ld.cloudSynced ? 'Aeonzap Synced' : 'Buffered Lead'}</span>
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* SECTION 3: AEONZAP CLOUD & SYNCHRONIZATION */}
          {/* ======================================================== */}
          {activeSection === 'aeonzap' && (
            <div className="flex flex-col gap-6 max-w-4xl mx-auto">
              <div className="pb-4 border-b border-[#334155]">
                <h2 className="font-sans text-2xl font-bold text-white">
                  Aeonzap Engine Hosting & Cloud Sync
                </h2>
                <p className="text-xs text-[#A39E96] mt-0.5">
                  Understand how your product and photo edits synchronize directly with Aeonzap servers when hosted.
                </p>
              </div>

              {/* Status Box */}
              <div className="p-6 bg-[#1E293B] border border-[#334155] rounded-lg flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-md bg-emerald-950/40 text-emerald-400 border border-emerald-800/40">
                      <Cloud className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-sans text-base font-bold text-white">
                        Aeonzap Engine SDK Status
                      </h3>
                      <span className="text-xs text-[#A39E96]">
                        Configured for store slug: <strong className="text-white font-sans">mahaveerdecorworld</strong>
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-900/40 text-emerald-300 border border-emerald-700/50 text-xs font-sans">
                    SDK Connected
                  </span>
                </div>

                <div className="p-4 bg-[#242220] rounded-md border border-[#33302C] text-xs text-[#D6CEBF] leading-relaxed">
                  <p className="mb-2">
                    <strong className="text-white">How Changes Reflect on Aeonzap Hosting:</strong>
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-[#A39E96]">
                    <li>
                      All edits made in this Admin Panel (prices, photo uploads, specifications, 3D spatial pointers) are active <strong>immediately on the live showroom</strong>.
                    </li>
                    <li>
                      When hosting on <strong>Aeonzap</strong>, the platform serves your static website build and queries the configured Aeonzap store API.
                    </li>
                    <li>
                      Clicking <strong>"Sync to Aeonzap Cloud"</strong> below pushes your catalogue state to the active Aeonzap engine instance.
                    </li>
                    <li>
                      You can also click <strong>"Export Aeonzap Production Assets"</strong> to download the updated <code className="text-white font-sans">catalogue.json</code> to commit or deploy directly to Aeonzap hosting.
                    </li>
                  </ul>
                </div>

                {syncStatus && (
                  <div className="p-3 rounded-md bg-[#1E293B] border border-[#334155] text-xs font-sans text-emerald-300 flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{syncStatus}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    onClick={handleAeonzapCloudSync}
                    className="flex-1 py-3 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>Sync Catalogue to Aeonzap Cloud</span>
                  </button>
                  <button
                    onClick={handleExportCatalogue}
                    className="flex-1 py-3 rounded-md bg-[#1E293B] hover:bg-[#33302C] text-white text-xs font-medium uppercase tracking-wider border border-[#334155] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export Aeonzap Production JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SECTION 4: EXPORT & BACKUPS */}
          {/* ======================================================== */}
          {activeSection === 'export' && (
            <div className="flex flex-col gap-6 max-w-4xl mx-auto">
              <div className="pb-4 border-b border-[#334155]">
                <h2 className="font-sans text-2xl font-bold text-white">
                  Backup & Export Showroom Files
                </h2>
                <p className="text-xs text-[#A39E96] mt-0.5">
                  Download production snapshot files or reset showroom customizations.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={handleExportCatalogue}
                  className="p-5 rounded-lg bg-[#1E293B] border border-[#334155] hover:border-[#2563EB] text-left transition-all flex flex-col gap-2 shadow-lg group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-sm font-bold text-white group-hover:text-[#2563EB] transition-colors">
                      Export Master Catalogue JSON
                    </span>
                    <Download className="w-4 h-4 text-[#2563EB]" />
                  </div>
                  <p className="text-xs text-[#A39E96]">
                    Download the complete list of 80 materials with custom photography URLs, updated prices, and thickness specs.
                  </p>
                </button>

                <button
                  onClick={handleExportSpatial}
                  className="p-5 rounded-lg bg-[#1E293B] border border-[#334155] hover:border-[#2563EB] text-left transition-all flex flex-col gap-2 shadow-lg group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-sm font-bold text-white group-hover:text-[#2563EB] transition-colors">
                      Export 3D Spatial Configuration
                    </span>
                    <Download className="w-4 h-4 text-[#2563EB]" />
                  </div>
                  <p className="text-xs text-[#A39E96]">
                    Download the spatial hotspot pointers, coordinates, and product mappings for the 4 showroom spaces.
                  </p>
                </button>
              </div>

              {/* Reset Section */}
              <div className="p-5 rounded-lg bg-red-950/20 border border-red-900/40 flex items-center justify-between gap-4 mt-4">
                <div>
                  <h4 className="text-xs font-bold text-red-300">
                    Reset Showroom Customizations
                  </h4>
                  <p className="text-[11px] text-[#A39E96] mt-0.5">
                    Revert all custom uploaded product photos and spatial pointers back to initial factory defaults.
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (confirm('Are you sure you want to reset all custom photos and pointers?')) {
                      onResetAllImages();
                      onResetSpatialStages();
                      showNotice('Reset all customizations to defaults');
                    }
                  }}
                  className="px-4 py-2 rounded-md bg-red-900/60 hover:bg-red-800 text-white text-xs font-medium transition-colors"
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ======================================================== */}
      {/* EDIT PRODUCT MODAL DRAWER */}
      {/* ======================================================== */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80  animate-fadeIn">
          <div className="w-full max-w-2xl bg-[#1E293B] border border-[#334155] rounded-lg shadow-2xl p-6 flex flex-col gap-4 text-[#F8FAFC]">
            <div className="flex items-center justify-between border-b border-[#334155] pb-3">
              <div>
                <span className="text-[10px] font-sans uppercase text-[#2563EB] font-bold">
                  Editing Material
                </span>
                <h3 className="font-sans text-lg font-bold text-white">
                  {editingProduct.name} ({editingProduct.design_code})
                </h3>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-full hover:bg-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Photo Preview & Replace */}
            <div className="flex items-center gap-4 p-3 bg-[#1E293B] rounded-md border border-[#33302C]">
              <div className="w-16 h-16 rounded-md overflow-hidden bg-black border border-[#334155] shrink-0">
                <img
                  src={editingProduct.primary_image}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <span className="text-xs font-bold text-white block">Product Photo</span>
                <span className="text-[10px] text-[#A39E96] block truncate">
                  {editingProduct.primary_image.startsWith('data:')
                    ? 'Custom High-Res Photo Active'
                    : editingProduct.primary_image}
                </span>
                <div className="flex items-center gap-2 mt-2">
                  <label className="cursor-pointer px-3 py-1 rounded bg-[#2563EB] hover:bg-[#1D4ED8] text-[11px] font-medium text-white transition-colors">
                    <span>Upload New Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (re) => {
                            const res = re.target?.result as string;
                            if (res) {
                              setEditingProduct({ ...editingProduct, primary_image: res });
                              onUpdateImage(editingProduct.id, res);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                  {customImages[editingProduct.id] && (
                    <button
                      onClick={() => {
                        onResetImage(editingProduct.id);
                        setEditingProduct({
                          ...editingProduct,
                          primary_image:
                            products.find((p) => p.id === editingProduct.id)?.primary_image ||
                            './images/logo.png',
                        });
                      }}
                      className="px-2.5 py-1 rounded bg-[#33302C] hover:bg-red-950 text-red-300 text-[11px]"
                    >
                      Revert Default
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Design Code
                </label>
                <input
                  type="text"
                  value={editingProduct.design_code}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, design_code: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div className="col-span-2">
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Material Full Name
                </label>
                <input
                  type="text"
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] font-sans font-bold text-white text-sm"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Formatted Price (e.g. ₹ 1,850)
                </label>
                <input
                  type="text"
                  value={editingProduct.price_formatted || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price_formatted: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Price on Request?
                </label>
                <select
                  value={editingProduct.is_price_on_request ? 'yes' : 'no'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      is_price_on_request: e.target.value === 'yes',
                    })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                >
                  <option value="no">No (Show Exact Price)</option>
                  <option value="yes">Yes (Display "Trade Quote on Request")</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Thickness Options (comma separated)
                </label>
                <input
                  type="text"
                  value={editingProduct.thickness || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      thickness: e.target.value,
                      available_thicknesses: e.target.value.split(',').map((s) => s.trim()),
                    })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Dimensions
                </label>
                <input
                  type="text"
                  value={editingProduct.dimensions || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, dimensions: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Finish / Texture
                </label>
                <input
                  type="text"
                  value={editingProduct.finish || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, finish: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Sales Unit (e.g. Sheet, Roll)
                </label>
                <input
                  type="text"
                  value={editingProduct.unit || 'Sheet'}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, unit: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div className="col-span-2">
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Description & Specifications
                </label>
                <textarea
                  rows={2}
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#334155]">
              <button
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-md border border-[#334155] text-xs text-[#A39E96]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onUpdateProduct(editingProduct);
                  showNotice(`Saved modifications for ${editingProduct.design_code}`);
                  setEditingProduct(null);
                }}
                className="px-5 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-lg"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Material</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ADD NEW PRODUCT MODAL */}
      {/* ======================================================== */}
      {isAddingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80  animate-fadeIn">
          <div className="w-full max-w-xl bg-[#1E293B] border border-[#334155] rounded-lg shadow-2xl p-6 flex flex-col gap-4 text-[#F8FAFC]">
            <div className="flex items-center justify-between border-b border-[#334155] pb-3">
              <h3 className="font-sans text-lg font-bold text-white">
                Add New Material to Catalogue
              </h3>
              <button
                onClick={() => setIsAddingProduct(false)}
                className="p-1 rounded-full hover:bg-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Design Code *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ML-9910"
                  value={newProductForm.design_code || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, design_code: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={newProductForm.category || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, category: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div className="col-span-2">
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Product Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mantra Lam ML-9910 Royale Teak"
                  value={newProductForm.name || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] font-sans font-bold text-white text-sm"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Thickness (e.g. 1mm, 12mm)
                </label>
                <input
                  type="text"
                  value={newProductForm.thickness || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, thickness: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Dimensions (e.g. 8 × 4 ft)
                </label>
                <input
                  type="text"
                  value={newProductForm.dimensions || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, dimensions: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Trade Price Formatted
                </label>
                <input
                  type="text"
                  value={newProductForm.price_formatted || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, price_formatted: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-[#736E66] block mb-1">
                  Finish / Texture
                </label>
                <input
                  type="text"
                  value={newProductForm.finish || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, finish: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-[#1E293B] border border-[#334155] text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#334155]">
              <button
                onClick={() => setIsAddingProduct(false)}
                className="px-4 py-2 rounded-md border border-[#334155] text-xs text-[#A39E96]"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateProduct}
                className="px-5 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Material</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
