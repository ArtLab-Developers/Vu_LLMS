import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { Api } from './api';
import { AuthResponse, MessageResponse, Role, User } from './models';

/** Where each role lands after signing in. */
export const homeFor = (role: Role | null | undefined): string =>
  role === 'Admin' || role === 'Instructor' ? '/admin' : '/student';

const TOKEN_KEY = 'vu_lms_token';
const USER_KEY = 'vu_lms_user';

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  private readonly tokenSignal = signal<string | null>(
    localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY),
  );
  private readonly userSignal = signal<User | null>(this.readStoredUser());

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isLoggedIn = () => this.tokenSignal() !== null;
  readonly role = (): Role | null => this.userSignal()?.role ?? null;

  /** `remember: false` keeps the session only until the browser closes. */
  login(email: string, password: string, remember = true): Observable<User> {
    return this.api
      .post<AuthResponse>('/auth/login', { email, password })
      .pipe(
        tap((response) => this.setSession(response, remember)),
        map((response) => response.user),
      );
  }

  register(fullName: string, email: string, password: string): Observable<User> {
    return this.api
      .post<AuthResponse>('/auth/register', { fullName, email, password })
      .pipe(
        tap((response) => this.setSession(response)),
        map((response) => response.user),
      );
  }

  refreshMe(): Observable<User> {
    return this.api.get<User>('/auth/me').pipe(
      tap((user) => {
        this.store().setItem(USER_KEY, JSON.stringify(user));
        this.userSignal.set(user);
      }),
    );
  }

  updateProfile(fullName: string, email: string): Observable<User> {
    return this.api.put<User>('/auth/me', { fullName, email }).pipe(
      tap((user) => {
        this.store().setItem(USER_KEY, JSON.stringify(user));
        this.userSignal.set(user);
      }),
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<MessageResponse> {
    return this.api.post<MessageResponse>('/auth/change-password', { currentPassword, newPassword });
  }

  logout(navigate = true): void {
    for (const store of [localStorage, sessionStorage]) {
      store.removeItem(TOKEN_KEY);
      store.removeItem(USER_KEY);
    }
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    if (navigate) {
      void this.router.navigate(['/sign-in']);
    }
  }

  hasRole(...roles: Role[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }

  clearInvalidSession(): void {
    if (this.tokenSignal()) {
      this.logout(false);
    }
  }

  private store(): Storage {
    return sessionStorage.getItem(TOKEN_KEY) ? sessionStorage : localStorage;
  }

  private setSession(response: AuthResponse, remember = true): void {
    const store = remember ? localStorage : sessionStorage;
    (remember ? sessionStorage : localStorage).removeItem(TOKEN_KEY);
    store.setItem(TOKEN_KEY, response.token);
    store.setItem(USER_KEY, JSON.stringify(response.user));
    this.tokenSignal.set(response.token);
    this.userSignal.set(response.user);
  }

  private readStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as User;
    } catch {
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(USER_KEY);
      return null;
    }
  }
}
