export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  design_code: string;
  colour: string;
  finish: string;
  dimensions: string;
  thickness?: string;
  available_thicknesses?: string[];
  description: string;
  price: number;
  price_minor: number;
  price_formatted: string;
  is_price_on_request: boolean;
  unit: string;
  price_inherited: boolean;
  primary_image: string;
  edgeband_image?: string | null;
  gallery: string[];
  parent_listing_id: string;
  parent_listing_name: string;
  source_listing_url: string;
  approval_status: string;
  source: 'local_verified' | 'aeonzap_live';
}

export interface Hotspot {
  id: string;
  label: string;
  subtitle: string;
  productId: string;
  position: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface SpatialPinConfig {
  id: string;
  x: string;
  y: string;
  productId: string;
  label: string;
  spec: string;
  side?: 'left' | 'right';
}

export interface SpatialStageConfig {
  index: number;
  number: string;
  title: string;
  headline: string;
  subline: string;
  image: string;
  pins: SpatialPinConfig[];
}
