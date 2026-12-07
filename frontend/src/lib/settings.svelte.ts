/** Player settings, persisted locally. */
const KEY = 'nexus49.settings.v1';

export interface SettingsData {
  sound: boolean;
  music: number;
  sfx: number;
  turbo: 0 | 1 | 2;
  reducedMotion: boolean;
  reducedFlash: boolean;
  spacebar: boolean;
}

function initial(): SettingsData {
  const prefersReduced =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base: SettingsData = {
    sound: true,
    music: 0.4,
    sfx: 0.7,
    turbo: 0,
    reducedMotion: prefersReduced,
    reducedFlash: prefersReduced,
    spacebar: true,
  };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<SettingsData>) };
  } catch {
    /* ignore */
  }
  return base;
}

class Settings {
  data = $state<SettingsData>(initial());

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* ignore */
    }
  }
}

export const settings = new Settings();
