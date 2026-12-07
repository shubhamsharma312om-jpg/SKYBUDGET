/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const SLOT_STORAGE_KEY = 'skybudget:maps-explicit-key-slot';

function readEnvSlotValues() {
  const primary = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const backup = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY_BACKUP || '').trim();
  const envSlot = (import.meta.env.VITE_GOOGLE_MAPS_ACTIVE_KEY_SLOT || '').trim().toLowerCase();
  return { primary, backup, envSlot };
}

/**
 * Returns the explicitly configured key slot ('primary' | 'backup').
 * Defaults to 'primary' and NEVER automatically switches keys to evade project quotas.
 */
export function getExplicitMapsKeySlot() {
  const { primary, backup, envSlot } = readEnvSlotValues();

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const saved = window.sessionStorage.getItem(SLOT_STORAGE_KEY);
      if (saved === 'backup' && backup) return 'backup';
      if (saved === 'primary' && primary) return 'primary';
    } catch {
      // Ignore storage restrictions
    }
  }

  if (envSlot === 'backup' && backup) return 'backup';
  if (primary) return 'primary';
  if (backup) return 'backup';
  return 'primary';
}

export function setExplicitMapsKeySlot(slot) {
  const clean = slot === 'backup' ? 'backup' : 'primary';
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(SLOT_STORAGE_KEY, clean);
    } catch {
      // Ignore storage errors
    }
  }
  return getExplicitMapsKeySlot();
}

/**
 * Resolves the active Google Maps Platform key from environment variables only.
 * Never logs or exposes the key value.
 */
export function getActiveGoogleMapsApiKey(explicitSlot = null) {
  const { primary, backup } = readEnvSlotValues();
  const slot = explicitSlot || getExplicitMapsKeySlot();
  if (slot === 'backup') {
    return backup;
  }
  return primary;
}

/**
 * Non-secret configuration summary safe for diagnostics and UI indicators.
 */
export function getMapsKeyConfigurationSummary() {
  const { primary, backup } = readEnvSlotValues();
  const activeSlot = getExplicitMapsKeySlot();
  return {
    primaryConfigured: Boolean(primary),
    backupConfigured: Boolean(backup),
    activeSlot,
    activeConfigured: activeSlot === 'backup' ? Boolean(backup) : Boolean(primary),
  };
}
