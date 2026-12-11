import { Capacitor } from '@capacitor/core';

export type RuntimeEnvironment = 'desktop' | 'android' | 'web';

export function isTauri(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window || '__TAURI__' in window;
}

export function isAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getRuntimeEnvironment(): RuntimeEnvironment {
  if (isTauri()) return 'desktop';
  if (isAndroid()) return 'android';
  return 'web';
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function isNewerVersion(remote: string, installed: string): boolean {
  const rParts = remote.replace(/^v/, '').split('.').map(Number);
  const iParts = installed.replace(/^v/, '').split('.').map(Number);
  const len = Math.max(rParts.length, iParts.length);
  for (let i = 0; i < len; i++) {
    const r = rParts[i] || 0;
    const l = iParts[i] || 0;
    if (r > l) return true;
    if (r < l) return false;
  }
  return false;
}

export function isValidHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}
