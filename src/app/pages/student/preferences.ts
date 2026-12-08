/** Learning preferences kept on this device (no server-side storage yet). */
export interface Preferences {
  timeZone: string;
  courseReminders: boolean;
  productUpdates: boolean;
  weeklyGoalHours: number;
}

const KEY = 'stp_preferences';

const DEFAULTS: Preferences = {
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  courseReminders: true,
  productUpdates: false,
  weeklyGoalHours: 8,
};

export function loadPreferences(): Preferences {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePreferences(prefs: Preferences): void {
  localStorage.setItem(KEY, JSON.stringify(prefs));
}

export const weeklyGoalHours = (): number => loadPreferences().weeklyGoalHours;
