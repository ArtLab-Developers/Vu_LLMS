import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '../core/auth';
import { Toast, errorMessage } from '../core/ui';
import { loadPreferences, Preferences, savePreferences } from '../pages/student/preferences';
import { Icon } from './icon';

const ZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

/** Profile, preferences and password: shared by the student and admin panels. */
@Component({
  selector: 'app-account-settings',
  imports: [FormsModule, Icon, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.scss',
})
export class AccountSettings {
  protected readonly auth = inject(Auth);
  private readonly toast = inject(Toast);

  /** Show learning preferences (students only). */
  readonly preferences = input(true);
  /** Date shown as "Member since". */
  readonly memberSince = input<string | null>(null);
  /** Show the password form open by default. */
  readonly passwordOpen = input(false);

  protected readonly zones = ZONES.includes(loadPreferences().timeZone) ? ZONES : [loadPreferences().timeZone, ...ZONES];
  protected readonly fullName = signal(this.auth.user()?.fullName ?? '');
  protected readonly email = signal(this.auth.user()?.email ?? '');
  protected readonly prefs = signal<Preferences>(loadPreferences());
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly showPassword = signal(false);
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly pwBusy = signal(false);
  protected readonly pwError = signal<string | null>(null);

  ngOnInit(): void {
    this.showPassword.set(this.passwordOpen());
  }

  protected setPref<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
    this.prefs.update((p) => ({ ...p, [key]: value }));
  }

  protected zoneLabel(zone: string): string {
    try {
      const offset = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
        .formatToParts(new Date())
        .find((p) => p.type === 'timeZoneName')?.value;
      return `(${offset?.replace('GMT', 'GMT') ?? 'GMT'}) ${zone.split('/').pop()?.replace('_', ' ')}`;
    } catch {
      return zone;
    }
  }

  protected save(): void {
    this.error.set(null);
    if (!this.fullName().trim() || !/^\S+@\S+\.\S+$/.test(this.email().trim())) {
      this.error.set('Enter your name and a valid email address.');
      return;
    }
    this.saving.set(true);
    savePreferences(this.prefs());
    this.auth.updateProfile(this.fullName().trim(), this.email().trim()).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.show('Your changes have been saved.');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected changePassword(): void {
    this.pwError.set(null);
    if (this.next().length < 8 || !/\d/.test(this.next())) {
      this.pwError.set('Use at least 8 characters, including a number.');
      return;
    }
    this.pwBusy.set(true);
    this.auth.changePassword(this.current(), this.next()).subscribe({
      next: () => {
        this.pwBusy.set(false);
        this.current.set('');
        this.next.set('');
        this.showPassword.set(false);
        this.toast.show('Password updated.');
      },
      error: (err) => {
        this.pwBusy.set(false);
        this.pwError.set(errorMessage(err));
      },
    });
  }
}
