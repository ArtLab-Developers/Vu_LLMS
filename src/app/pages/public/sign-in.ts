import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth, homeFor } from '../../core/auth';
import { errorMessage } from '../../core/ui';
import { Icon } from '../../shared/icon';

type Portal = 'Student' | 'Admin';

@Component({
  selector: 'app-sign-in',
  imports: [FormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container">
      <form class="card auth-card" (ngSubmit)="submit()" #form="ngForm">
        <h1>Welcome back.</h1>
        <p class="sub">Sign in to continue your learning journey.</p>

        <div class="segmented" role="tablist" aria-label="Account type">
          @for (p of portals; track p) {
            <button type="button" role="tab" [class.active]="portal() === p" [attr.aria-selected]="portal() === p"
              (click)="portal.set(p); error.set(null)">{{ p }}</button>
          }
        </div>

        @if (error(); as e) {
          <div class="form-error" role="alert">{{ e }}</div>
        }

        <div class="field">
          <label for="email">Email address</label>
          <input id="email" name="email" type="email" class="input" placeholder="you@example.com" autocomplete="email"
            required [ngModel]="email()" (ngModelChange)="email.set($event)" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" class="input" placeholder="Enter your password"
            autocomplete="current-password" required [ngModel]="password()" (ngModelChange)="password.set($event)" />
        </div>

        <div class="row">
          <label class="check"><input type="checkbox" name="remember" [ngModel]="remember()" (ngModelChange)="remember.set($event)" /> Remember me</label>
          <button type="button" class="link text-xs" (click)="forgot.set(!forgot())">Forgot password?</button>
        </div>
        @if (forgot()) {
          <p class="hint-box">
            Email <a href="mailto:hello@skilltechpro.com">hello&#64;skilltechpro.com</a> from your account address and we’ll
            help you reset it.
          </p>
        }

        <button class="btn btn-primary btn-lg btn-block" type="submit" [disabled]="busy() || form.invalid">
          {{ busy() ? 'Signing in…' : 'Sign in' }} <app-icon name="arrow-right" [size]="16" />
        </button>

        <hr class="divider" />
        <div class="foot">
          @if (portal() === 'Student') {
            <a class="link" routerLink="/create-account" [queryParams]="nextParams()">New to Skill Tech Pro? Create an account</a>
          }
          <span class="muted">Your learning journey starts with you.</span>
        </div>
      </form>
    </div>
  `,
  styles: `
    .row {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      margin: -2px 0 22px;
    }
    .hint-box {
      margin: -8px 0 20px;
      padding: 10px 14px;
      border-radius: var(--radius-sm);
      background: var(--bg);
      font-size: 13px;
      color: var(--muted);

      a {
        color: var(--primary);
      }
    }
  `,
})
export class SignIn {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly next = inject(ActivatedRoute).snapshot.queryParamMap.get('next');

  protected readonly portals: Portal[] = ['Student', 'Admin'];
  protected readonly portal = signal<Portal>(this.next?.startsWith('/admin') ? 'Admin' : 'Student');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly remember = signal(true);
  protected readonly forgot = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected nextParams() {
    return this.next ? { next: this.next } : {};
  }

  protected submit(): void {
    this.busy.set(true);
    this.error.set(null);

    this.auth.login(this.email().trim(), this.password(), this.remember()).subscribe({
      next: (user) => {
        const isAdmin = user.role === 'Admin' || user.role === 'Instructor';
        if (isAdmin !== (this.portal() === 'Admin')) {
          this.auth.logout(false);
          this.busy.set(false);
          this.error.set(
            isAdmin
              ? 'This is an admin account. Choose “Admin” to sign in.'
              : 'This is a student account. Choose “Student” to sign in.',
          );
          return;
        }
        const target = this.next && this.next.startsWith('/') ? this.next : homeFor(user.role);
        void this.router.navigateByUrl(target);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err, 'Invalid email or password.'));
      },
    });
  }
}
