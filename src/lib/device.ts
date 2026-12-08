import type { Tier } from '../three/SurfaceScene';

export interface DeviceProfile {
  tier: Tier | 'static';
  reducedMotion: boolean;
  touch: boolean;
  reason: string;
}

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * Decide how much of the cinematic experience this device gets.
 *  high   – desktop-class GPU: full resolution, antialiasing, 2k shadows
 *  mid    – phones / tablets / modest laptops: same choreography, lower resolution
 *  static – reduced motion, data saver, no WebGL2 or very weak hardware:
 *           real photographs and pre-rendered frames, no WebGL at all
 */
export function getDeviceProfile(): DeviceProfile {
  const mm = (q: string) => typeof window !== 'undefined' && window.matchMedia?.(q).matches;
  const reducedMotion = !!mm('(prefers-reduced-motion: reduce)');
  const touch = !!mm('(pointer: coarse)');
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory;
  const saveData = !!nav.connection?.saveData;
  const slowNet = /(^|-)2g$/.test(nav.connection?.effectiveType || '');

  if (new URLSearchParams(location.search).has('static')) return { tier: 'static', reducedMotion, touch, reason: 'forced' };
  if (reducedMotion) return { tier: 'static', reducedMotion, touch, reason: 'prefers-reduced-motion' };
  if (saveData || slowNet) return { tier: 'static', reducedMotion, touch, reason: 'data-saver' };
  if (!hasWebGL2()) return { tier: 'static', reducedMotion, touch, reason: 'no-webgl2' };
  if ((mem && mem <= 2) || cores <= 2) return { tier: 'static', reducedMotion, touch, reason: 'low-memory' };
  if (touch || cores < 6 || (mem && mem < 8) || window.innerWidth < 900) return { tier: 'mid', reducedMotion, touch, reason: 'mobile-or-modest' };
  return { tier: 'high', reducedMotion, touch, reason: 'desktop' };
}
