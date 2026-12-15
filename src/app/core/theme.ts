import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'vu-lms-theme';

/**
 * Light/dark theme. The mode is stored in localStorage, mirrored onto
 * <html data-theme> so the global stylesheet can swap its tokens, and applied
 * before Angular starts by the inline script in index.html (no flash).
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly doc = inject(DOCUMENT);
  private readonly root = this.doc.documentElement;

  readonly mode = signal<ThemeMode>(this.initialMode());
  readonly dark = computed(() => this.mode() === 'dark');

  constructor() {
    // Runs once for the initial value, then again on every toggle.
    this.apply(this.mode());
    effect(() => this.apply(this.mode()));
  }

  toggle(): void {
    this.mode.update((mode) => (mode === 'dark' ? 'light' : 'dark'));
  }

  private apply(mode: ThemeMode): void {
    this.root.dataset['theme'] = mode;
    this.root.style.colorScheme = mode;
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage can be unavailable (private mode); the theme still applies.
    }
  }

  private initialMode(): ThemeMode {
    const applied = this.root.dataset['theme'];
    if (applied === 'light' || applied === 'dark') {
      return applied;
    }

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
    } catch {
      // Fall through to the OS preference.
    }

    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
}
