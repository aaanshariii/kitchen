import type { RolePinMap, RolePinRecord, UserRole } from '../types/kitchen';

// Default initial 4-digit PINs for first-time setup (immediately changeable by Owner/Head Chef)
const INITIAL_PIN_DEFAULTS: Record<UserRole, string> = {
  owner: '1111',
  head_chef: '2222',
  cook: '3333',
  helper: '4444',
};

export function getInitialPinHint(role: UserRole): string {
  return INITIAL_PIN_DEFAULTS[role];
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

/**
 * Pure-JS fallback hash (FNV-1a dual-pass hex) for non-secure contexts
 * where crypto.subtle might be unavailable.
 */
function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function generateSalt(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback below
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const payload = `kh-pin-v1:${salt}:${pin.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback below
  }
  return `fb:${fallbackHash(payload)}`;
}

// Synchronous seed helper using deterministic salt so initial RolePinMap is always ready immediately
export function createDefaultRolePins(): RolePinMap {
  const build = (role: UserRole): RolePinRecord => {
    const salt = `seed-${role}-v1`;
    const payload = `kh-pin-v1:${salt}:${INITIAL_PIN_DEFAULTS[role]}`;
    return {
      salt,
      hash: `fb:${fallbackHash(payload)}`,
      isCustom: false,
    };
  };
  return {
    owner: build('owner'),
    head_chef: build('head_chef'),
    cook: build('cook'),
    helper: build('helper'),
  };
}

export async function createPinRecord(pin: string): Promise<RolePinRecord> {
  const salt = generateSalt();
  const hash = await hashPin(pin, salt);
  return {
    salt,
    hash,
    isCustom: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyRolePin(pin: string, record: RolePinRecord): Promise<boolean> {
  const trimmed = pin.trim();
  if (!isValidPinFormat(trimmed)) return false;
  if (record.hash.startsWith('fb:')) {
    const payload = `kh-pin-v1:${record.salt}:${trimmed}`;
    return `fb:${fallbackHash(payload)}` === record.hash;
  }
  const computed = await hashPin(trimmed, record.salt);
  return computed === record.hash;
}

export function canManageKitchen(role: UserRole): boolean {
  return role === 'owner' || role === 'head_chef';
}
