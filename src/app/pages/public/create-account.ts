import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Toast, errorMessage, firstName } from '../../core/ui';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-create-account',
  imports: [FormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container">
      <form class="card auth-card" (ngSubmit)="submit()" novalidate>
        <h1>Start your next chapter.</h1>
        <p class="sub">Create your free Student account.</p>

        @if (error(); as e) {
          <div class="form-error" role="alert">{{ e }}</div>
        }

        <div class="field">
          <label for="name">Full name</label>
          <input id="name" name="name" class="input" placeholder="Enter your full name" autocomplete="name"
            [ngModel]="name()" (ngModelChange)="name.set($event)" />
        </div>
        <div class="field">
          <label for="email">Email address</label>
          <input id="email" name="email" type="email" class="input" placeholder="you@example.com" autocomplete="email"
            [ngModel]="email()" (ngModelChange)="email.set($event)" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" class="input" placeholder="Create a strong password"
            autocomplete="new-password" [ngModel]="password()" (ngModelChange)="password.set($event)" />
          <span class="hint" [class.error]="touched() && !passwordOk()">Use at least 8 characters, including a number.</span>
        </div>
        <div class="field">
          <label for="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" class="input" placeholder="Re-enter your password"
            autocomplete="new-password" [ngModel]="confirm()" (ngModelChange)="confirm.set($event)" />
          @if (touched() && confirm() !== password()) {
            <span class="error">Passwords don’t match.</span>
          }
        </div>

        <label class="check terms">
          <input type="checkbox" name="agree" [ngModel]="agree()" (ngModelChange)="agree.set($event)" />
          <span>I agree to the <a routerLink="/terms">Terms of service</a> and <a routerLink="/privacy">Privacy policy</a>.</span>
        </label>

        <button class="btn btn-primary btn-lg btn-block" type="submit" [disabled]="busy()">
          {{ busy() ? 'Creating account…' : 'Create account' }} <app-icon name="arrow-right" [size]="16" />
        </button>

        <hr class="divider" />
        <div class="foot">
          <a class="link" routerLink="/sign-in" [queryParams]="next ? { next } : {}">Already have an account? Sign in</a>
          <span class="muted">Your learning journey starts with you.</span>
        </div>
      </form>
    </div>
  `,
  styles: `
    .terms {
      margin: 0 0 22px;
      font-size: 12px;

      a {
        color: var(--navy);
        text-decoration: underline;
      }
    }
  `,
})
export class CreateAccount {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  protected readonly next = inject(ActivatedRoute).snapshot.queryParamMap.get('next');

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly agree = signal(false);
  protected readonly touched = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly passwordOk = computed(
    () => this.password().length >= 8 && /\d/.test(this.password()),
  );

  protected submit(): void {
    this.touched.set(true);
    this.error.set(null);

    if (!this.name().trim() || !/^\S+@\S+\.\S+$/.test(this.email().trim())) {
      this.error.set('Enter your full name and a valid email address.');
      return;
    }
    if (!this.passwordOk() || this.password() !== this.confirm()) {
      this.error.set('Check your password: at least 8 characters with a number, entered twice.');
      return;
    }
    if (!this.agree()) {
      this.error.set('Please agree to the Terms of service and Privacy policy.');
      return;
    }

    this.busy.set(true);
    this.auth.register(this.name().trim(), this.email().trim(), this.password()).subscribe({
      next: (user) => {
        this.toast.show(`Welcome, ${firstName(user.fullName)}! Your account is ready.`);
        void this.router.navigateByUrl(this.next && this.next.startsWith('/') ? this.next : '/student');
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
