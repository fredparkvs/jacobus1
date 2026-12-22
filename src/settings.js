// Remembered where the browser allows it; the game works the same where it does not.
const KEY = 'sunday-drive';
export const DEFAULTS = { music: 0.7, sfx: 0.6, muted: false, station: 0, hood: false, graphics: 'auto', film: true, units: 'km/h', seenHint: false };

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}
export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private browsing or a sandboxed frame: nothing to do.
  }
}
