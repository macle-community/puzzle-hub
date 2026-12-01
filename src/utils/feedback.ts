/**
 * Triggers short haptic feedback when enabled by the player.
 */
export function triggerHaptic(enabled: boolean): void {
  if (!enabled) return;
  try {
    uni.vibrateShort({});
  } catch {
    // Ignore on platforms without vibration support (e.g. desktop H5)
  }
}
