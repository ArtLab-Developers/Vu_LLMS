import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Icon } from '../shared/icon';

/** Focused layout for sign-in, account creation and checkout. */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <div class="container bar">
        <a routerLink="/" class="wordmark brand">
          <span class="logo"><img src="logo/logo.png" alt="Skill Tech Pro" /></span>
          <span>skilltech pro</span>
        </a>
        <a routerLink="/courses" class="back"><app-icon name="arrow-left" [size]="14" /> Back to courses</a>
      </div>
    </header>
    <main>
      <router-outlet />
    </main>
    <footer>
      <div class="container bar small">
        <span>© {{ year }} Skill Tech Pro</span>
        <span class="legal">
          <a routerLink="/privacy">Privacy policy</a> <span aria-hidden="true">•</span>
          <a routerLink="/terms">Terms of service</a>
        </span>
      </div>
    </footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    header,
    footer {
      background: var(--surface);
    }
    header {
      border-bottom: 1px solid var(--border);
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 76px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        transform: scale(1.9);
      }
    }
    :host-context([data-theme='dark']) .logo img {
      filter: invert(1);
    }
    .small {
      height: auto;
      padding: 28px 20px;
      font-size: 13px;
      color: var(--muted);
      flex-wrap: wrap;
    }
    .legal {
      display: flex;
      gap: 10px;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: var(--muted);

      &:hover {
        color: var(--navy);
      }
    }
    main {
      flex: 1;
      padding: 40px 0 64px;
    }
  `,
})
export class AuthLayout {
  protected readonly year = new Date().getFullYear();
}
