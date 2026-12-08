// src/lib/aeonzap.ts
// Official Aeonzap Engine SDK v1.81.0 integration module
// Store slug: mahaveerdecorworld

export interface SdkStatus {
  loaded: boolean;
  initialized: boolean;
  error: string | null;
  errorCode: string | null;
  origin: string;
  storeMode: string | null;
  storeName: string | null;
  isLive: boolean;
}

export interface AeonzapEnquiryPayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  message?: string;
  /** internal catalogue id (MDW-…), which is also the product's SKU in Aeonzap */
  product_id?: string;
  product_slug?: string;
  product_name?: string;
  product_code?: string;
  project_location?: string;
  items?: Array<{ id: string; name: string; design_code?: string; category?: string }>;
  lead_type?: 'single_product' | 'multi_specification' | 'trade_general' | 'sample_request';
}

export interface EnquirySubmissionResult {
  ok: boolean;
  referenceId: string;
  recordedAs: string;
  message: string;
  timestamp: string;
  cloudSynced: boolean;
  orderNumber?: string;
  /** plain-text version of the enquiry, for the call/email fallback when cloud delivery failed */
  fallbackText: string;
}

let sdkPromise: Promise<any> | null = null;
const cachedStatus: SdkStatus = {
  loaded: false,
  initialized: false,
  error: null,
  errorCode: null,
  origin: typeof window !== 'undefined' ? window.location.origin : '',
  storeMode: null,
  storeName: null,
  isLive: false,
};

export async function getAeonzap(): Promise<{ az: any; status: SdkStatus }> {
  if (typeof window === 'undefined') {
    return { az: null, status: cachedStatus };
  }

  if (!sdkPromise) {
    sdkPromise = (async () => {
      try {
        // Load official SDK dynamically
        const dynamicImport = new Function('url', 'return import(url)');
        const sdkUrl = 'https://aeonzap.com/sdk/v1/mahaveerdecorworld/aeonzap.js';
        const module = await dynamicImport(sdkUrl);
        const Aeonzap = module.default || module;
        cachedStatus.loaded = true;

        try {
          await Aeonzap.init({ slug: 'mahaveerdecorworld' });
          cachedStatus.initialized = true;

          try {
            const cfg = await Aeonzap.config();
            if (cfg && cfg.store) {
              cachedStatus.storeMode = cfg.store.mode || 'website';
              cachedStatus.storeName = cfg.store.name || 'Mahaveer Decor World';
              cachedStatus.isLive = true;
            }
          } catch (cfgErr: any) {
            console.warn('[Aeonzap SDK] config() notice:', cfgErr);
            cachedStatus.error = cfgErr.message || 'Config retrieval failed';
            cachedStatus.errorCode = cfgErr.code || cfgErr.error || 'origin_not_allowed';
          }
        } catch (initErr: any) {
          console.warn('[Aeonzap SDK] init() notice:', initErr);
          cachedStatus.error = initErr.message || 'Init failed';
          cachedStatus.errorCode = initErr.code || 'init_error';
        }

        return Aeonzap;
      } catch (loadErr: any) {
        console.warn('[Aeonzap SDK] Running in offline/standalone client mode:', loadErr);
        cachedStatus.error = loadErr.message || 'SDK script download failed';
        cachedStatus.errorCode = 'script_load_error';
        return null;
      }
    })();
  }

  const az = await sdkPromise;
  return { az, status: cachedStatus };
}

export function getSdkStatus(): SdkStatus {
  return cachedStatus;
}

const uuidCache = new Map<string, string | null>();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * enquiries.create only links an enquiry to a product when product_id is the
 * Aeonzap product UUID. The site's catalogue uses MDW-… ids, which are the
 * products' SKUs in Aeonzap, so look the UUID up (slug first, then SKU search).
 * Returns null when no confident match exists; the enquiry is then sent unlinked
 * (the code and name are always in the message text).
 */
async function resolveProductUuid(az: any, sku?: string, slug?: string): Promise<string | null> {
  if (!sku && !slug) return null;
  if (sku && UUID_RE.test(sku)) return sku;
  const key = `${sku}|${slug}`;
  if (uuidCache.has(key)) return uuidCache.get(key)!;
  let found: string | null = null;
  try {
    if (slug && az.products?.get) {
      const { product } = await az.products.get(slug);
      if (product?.id && (!sku || !product.sku || product.sku === sku)) found = product.id;
    }
  } catch { /* not found by slug */ }
  if (!found && sku && az.products?.list) {
    try {
      const { products } = await az.products.list({ q: sku, limit: 10 });
      const hit = (products || []).find((p: any) => p.sku === sku);
      if (hit?.id) found = hit.id;
    } catch { /* search unavailable */ }
  }
  uuidCache.set(key, found);
  return found;
}

/**
 * Submit an official lead / specification enquiry to Aeonzap Engine API
 * Following Aeonzap SDK v1.81.0 specifications for Enquiry Mode & Leads
 */
export async function submitAeonzapEnquiry(
  payload: AeonzapEnquiryPayload
): Promise<EnquirySubmissionResult> {
  const timestamp = new Date().toISOString();
  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const referenceId = `MDW-ENQ-${dateStr}-${randomSuffix}`;

  // Formulate structured architectural enquiry message
  let compositeMessage = payload.message || '';
  if (payload.product_code || payload.product_name) {
    compositeMessage = `[Product Specification]: ${payload.product_code || ''} — ${payload.product_name || ''}\n${compositeMessage}`;
  }
  if (payload.project_location) {
    compositeMessage += `\n[Project Location]: ${payload.project_location}`;
  }
  if (payload.items && payload.items.length > 0) {
    const itemsList = payload.items
      .map((it, idx) => `${idx + 1}. ${it.design_code || 'CODE'} — ${it.name} (${it.category || 'General'})`)
      .join('\n');
    compositeMessage += `\n\n[Specification Schedule (${payload.items.length} materials)]:\n${itemsList}`;
  }

  let cloudSynced = false;
  let orderNumber: string | undefined = undefined;
  let responseMessage = 'Specification enquiry registered with Mahaveer Decor World trade desk.';

  try {
    const { az } = await getAeonzap();
    if (az) {
      // 1. Try official SDK v1.81.0 enquiries.create (or enquiries.submit)
      if (az.enquiries && typeof az.enquiries.create === 'function') {
        const productUuid = await resolveProductUuid(az, payload.product_id, payload.product_slug);
        const sdkRes = await az.enquiries.create({
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          customer_email: payload.customer_email || undefined,
          message: compositeMessage,
          ...(productUuid ? { product_id: productUuid } : {}),
        });

        cloudSynced = true;
        if (sdkRes && sdkRes.reference) {
          orderNumber = sdkRes.reference;
        }
        if (sdkRes && sdkRes.message) {
          responseMessage = sdkRes.message;
        }
      } 
      // 2. Try generic forms.submit fallback if form exists
      else if (az.forms && typeof az.forms.submit === 'function') {
        await az.forms.submit('enquiries', {
          name: payload.customer_name,
          phone: payload.customer_phone,
          email: payload.customer_email,
          message: compositeMessage,
        });
        cloudSynced = true;
      }

      // Track lead analytics event in Aeonzap Engine
      if (az.analytics && typeof az.analytics.event === 'function') {
        try {
          az.analytics.event('enquiry_submitted', {
            reference: referenceId,
            product_id: payload.product_id,
            product_code: payload.product_code,
            item_count: payload.items?.length || 1,
          });
        } catch (evErr) {
          // Non-blocking
        }
      }
    }
  } catch (err: any) {
    console.warn('[Aeonzap SDK] Cloud submission deferred to local buffer:', err);
  }

  // Persistent Local Lead CRM buffer (never lose a lead)
  const storedRecord = {
    referenceId,
    timestamp,
    customer_name: payload.customer_name,
    customer_phone: payload.customer_phone,
    customer_email: payload.customer_email || '',
    project_location: payload.project_location || '',
    product_name: payload.product_name || '',
    product_code: payload.product_code || '',
    items: payload.items || [],
    message: compositeMessage,
    cloudSynced,
    status: 'New Lead',
  };

  try {
    if (typeof window !== 'undefined') {
      const existingRaw = localStorage.getItem('mdw_aeonzap_enquiries_crm');
      const list = existingRaw ? JSON.parse(existingRaw) : [];
      list.unshift(storedRecord);
      localStorage.setItem('mdw_aeonzap_enquiries_crm', JSON.stringify(list.slice(0, 500)));
    }
  } catch (storageErr) {
    console.warn('Local lead storage notice:', storageErr);
  }

  const fallbackText = [
    `Enquiry ${referenceId}`,
    `Name: ${payload.customer_name}`,
    `Phone: ${payload.customer_phone}`,
    payload.customer_email ? `Email: ${payload.customer_email}` : '',
    compositeMessage.trim(),
  ].filter(Boolean).join('\n');

  return {
    // ok only when the store actually received it; the visitor's own browser buffer is not delivery
    ok: cloudSynced,
    fallbackText,
    referenceId,
    recordedAs: cloudSynced ? 'aeonzap_engine_lead' : 'buffered_architectural_lead',
    message: responseMessage,
    timestamp,
    cloudSynced,
    orderNumber,
  };
}

/**
 * Retrieve all registered Aeonzap leads for the back-office admin view
 */
export function getBufferedEnquiries(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('mdw_aeonzap_enquiries_crm');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
