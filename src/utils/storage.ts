/**
 * Typed local storage helper wrapping uni.getStorageSync / uni.setStorageSync
 * so offline-first game state never throws in restricted environments.
 */
export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = uni.getStorageSync(key);
    if (raw === "" || raw === undefined || raw === null) {
      return fallback;
    }
    if (typeof raw === "string") {
      return JSON.parse(raw) as T;
    }
    return raw as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    uni.setStorageSync(key, JSON.stringify(value));
  } catch {
    // Storage quota or sandbox errors are non-fatal for gameplay continuity
  }
}
