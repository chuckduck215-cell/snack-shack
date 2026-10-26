// Progress is stored in the browser's localStorage on this device.

const KEY = 'wildhunt-save-v1';

export function defaultSave() {
  return {
    money: 300,
    guns: ['rimfire'],
    equipped: 'rimfire',
    gear: [],
    stats: { kills: {}, best: {}, earned: 0, shots: 0, hits: 0, hunts: 0 },
    settings: { quality: null, sens: 1, sound: true },
  };
}

export function loadSave() {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const data = JSON.parse(raw);
    return {
      ...d,
      ...data,
      stats: { ...d.stats, ...data.stats },
      settings: { ...d.settings, ...data.settings },
    };
  } catch {
    return d;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
