import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Auth, homeFor } from '../core/auth';
import { catalogCourses } from '../core/catalog';
import { Theme } from '../core/theme';
import { Icon } from '../shared/icon';
import { SiteFooter } from './site-footer';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, SiteFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeAll()',
  },
  template: `
    <header class="site-header" [class.scrolled]="scrolled()" [class.menu-open]="menuOpen()">
      <div class="container shell">
        <div class="bar">
          <a routerLink="/" class="brand" aria-label="Skill Tech Pro home">
            <span class="logo"><img src="logo/logo.png" alt="Skill Tech Pro" /></span>
            <span class="wordmark">skilltech pro</span>
          </a>

          <nav class="nav" aria-label="Main">
            <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>

            <div class="has-mega" (mouseenter)="openMega()" (mouseleave)="closeMega()">
              <span class="mega-trigger">
                <a routerLink="/courses" routerLinkActive="active">Courses</a>
                <button type="button" class="chev" [attr.aria-expanded]="megaOpen()" aria-controls="mega"
                  aria-label="Show courses" (click)="megaOpen.set(!megaOpen())">
                  <app-icon name="chevron-down" [size]="14" [stroke]="2.25" />
                </button>
              </span>

              <div id="mega" class="mega" [class.open]="megaOpen()" role="region" aria-label="Courses">
                <div class="mega-grid">
                  @for (c of courses(); track c.slug; let i = $index) {
                    <a class="mega-item" [routerLink]="['/courses', c.slug]" [style.--i]="i" [class]="'tone-' + c.tone">
                      <img [src]="c.image" alt="" loading="lazy" />
                      <span>
                        <strong>{{ c.title }}</strong>
                        <small>{{ c.short }}</small>
                      </span>
                    </a>
                  }
                </div>
                <a routerLink="/courses" class="mega-all">
                  <span class="spark"><app-icon name="sparkles" [size]="18" /></span>
                  <span>
                    <strong>Browse all {{ courses().length }} courses</strong>
                    <small>Compare pathways, curricula and plans.</small>
                  </span>
                  <app-icon name="arrow-right" [size]="16" />
                </a>
              </div>
            </div>

            <a routerLink="/about" routerLinkActive="active">About us</a>
          </nav>

          <div class="actions">
            <button class="icon-btn theme-btn" type="button" (click)="theme.toggle()"
              [attr.aria-label]="theme.dark() ? 'Switch to light mode' : 'Switch to dark mode'"
              [attr.title]="theme.dark() ? 'Light mode' : 'Dark mode'">
              <app-icon [name]="theme.dark() ? 'sun' : 'moon'" [size]="18" />
            </button>
            @if (auth.isLoggedIn()) {
              <a class="btn btn-primary go" [routerLink]="home()">
                {{ auth.role() === 'Student' ? 'My learning' : 'Admin panel' }}
                <app-icon name="arrow-right" [size]="15" />
              </a>
            } @else {
              <a class="signin" routerLink="/sign-in">Sign in</a>
              <a class="btn btn-primary go" routerLink="/create-account">
                Get started <app-icon name="arrow-right" [size]="15" />
              </a>
            }
          </div>

          <button class="icon-btn menu-btn" type="button" (click)="menuOpen.set(!menuOpen())"
            [attr.aria-label]="menuOpen() ? 'Close menu' : 'Open menu'" [attr.aria-expanded]="menuOpen()">
            <span class="burger" [class.x]="menuOpen()"><i></i><i></i><i></i></span>
          </button>

          <span class="progress-line" aria-hidden="true"></span>
        </div>
      </div>
    </header>

    <!-- Mobile menu -->
    <div class="sheet" [class.open]="menuOpen()" [attr.aria-hidden]="!menuOpen()" [attr.inert]="menuOpen() ? null : ''">
      <nav class="sheet-nav" aria-label="Mobile">
        <a routerLink="/" style="--i: 0">Home</a>
        <a routerLink="/courses" style="--i: 1">Courses</a>
        <a routerLink="/about" style="--i: 2">About us</a>
      </nav>
      <div class="sheet-courses">
        <span class="eyebrow">Popular courses</span>
        @for (c of courses(); track c.slug; let i = $index) {
          <a [routerLink]="['/courses', c.slug]" [class]="'tone-' + c.tone" [style.--i]="i + 3">
            <span class="tone-tile"><app-icon [name]="c.icon" [size]="18" /></span>{{ c.title }}
          </a>
        }
      </div>
      <div class="sheet-cta">
        <button class="theme-row" type="button" (click)="theme.toggle()">
          <app-icon [name]="theme.dark() ? 'sun' : 'moon'" [size]="18" />
          {{ theme.dark() ? 'Switch to light mode' : 'Switch to dark mode' }}
        </button>
        @if (auth.isLoggedIn()) {
          <a class="btn btn-primary btn-block btn-lg" [routerLink]="home()">{{ auth.role() === 'Student' ? 'My learning' : 'Admin panel' }}</a>
        } @else {
          <a class="btn btn-primary btn-block btn-lg" routerLink="/create-account">Get started</a>
          <a class="btn btn-outline btn-block btn-lg" routerLink="/sign-in">Sign in</a>
        }
      </div>
    </div>

    <main>
      <router-outlet />
    </main>

    <app-site-footer />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      --progress: 0;
    }
    main {
      flex: 1;
    }

    /* ---------- Header ---------- */
    .site-header {
      position: sticky;
      top: 0;
      z-index: 60;
      padding: 0;
      transition: padding 0.35s ease;
    }
    .site-header.scrolled {
      padding-top: 12px;
    }
    .shell {
      transition: max-width 0.35s ease;
    }
    .bar {
      position: relative;
      display: flex;
      align-items: center;
      gap: 24px;
      height: 76px;
      padding: 0 4px;
      border: 1px solid transparent;
      border-radius: 0;
      background: transparent;
      transition:
        height 0.35s ease,
        padding 0.35s ease,
        border-radius 0.35s ease,
        background 0.35s ease,
        box-shadow 0.35s ease,
        border-color 0.35s ease;
    }
    .scrolled .bar,
    .menu-open .bar {
      height: 64px;
      padding: 0 10px 0 16px;
      border-color: rgba(255, 255, 255, 0.7);
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.78);
      backdrop-filter: saturate(180%) blur(18px);
      -webkit-backdrop-filter: saturate(180%) blur(18px);
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.8) inset,
        0 12px 40px -12px rgba(16, 29, 61, 0.25);
    }

    /* Reading progress along the bottom edge of the bar */
    .progress-line {
      position: absolute;
      left: 18px;
      right: 18px;
      bottom: -1px;
      height: 2px;
      border-radius: 2px;
      background: linear-gradient(90deg, #2864f0, #8654cf, #22b8cf);
      transform: scaleX(var(--progress));
      transform-origin: left;
      opacity: 0;
      transition: opacity 0.3s ease;
    }
    .scrolled .progress-line {
      opacity: 1;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      overflow: hidden;
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);

      img {
        /* The png is a padded square: scale it about its centre and let the
           box clip the empty margin, so the mark itself fills the slot. */
        width: 100%;
        height: 100%;
        object-fit: contain;
        transform: scale(1.9);
      }
    }
    .brand:hover .logo {
      transform: rotate(-8deg) scale(1.06);
    }

    /* ---------- Nav ---------- */
    .nav {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: 40px;
      padding: 4px;
      border-radius: 999px;
      transition: background 0.35s ease;
    }
    .nav a,
    .mega-trigger {
      position: relative;
      display: inline-flex;
      align-items: center;
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
      transition: color 0.2s ease;
    }
    .nav > a,
    .mega-trigger > a {
      padding: 8px 14px;
      border-radius: 999px;
      transition:
        color 0.2s ease,
        background 0.2s ease;
    }
    .mega-trigger > a {
      padding-right: 4px;
    }
    .nav > a:hover,
    .mega-trigger:hover > a {
      color: var(--navy);
      background: rgba(16, 29, 61, 0.05);
    }
    .nav a.active {
      color: var(--primary);
      font-weight: 600;
      background: var(--primary-50);
    }
    .chev {
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      margin-left: 2px;
      border: 0;
      border-radius: 999px;
      background: none;
      color: inherit;
      cursor: pointer;
      transition: transform 0.3s ease;
    }
    .chev[aria-expanded='true'] {
      transform: rotate(180deg);
      color: var(--primary);
    }

    /* ---------- Courses mega menu ---------- */
    .has-mega {
      position: relative;
    }
    .mega {
      position: absolute;
      top: calc(100% + 14px);
      left: 50%;
      width: min(680px, 92vw);
      padding: 14px;
      border: 1px solid var(--border);
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(18px);
      box-shadow: 0 30px 80px -20px rgba(16, 29, 61, 0.35);
      opacity: 0;
      visibility: hidden;
      transform: translate(-50%, 8px) scale(0.98);
      transform-origin: top center;
      transition:
        opacity 0.22s ease,
        transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2),
        visibility 0.22s;
    }
    /* Hover bridge so the panel does not close while moving into it */
    .mega::before {
      content: '';
      position: absolute;
      top: -16px;
      left: 0;
      right: 0;
      height: 16px;
    }
    .mega.open {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, 0) scale(1);
    }
    .mega-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .mega-item {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      padding: 10px;
      border-radius: 14px;
      color: var(--navy) !important;
      opacity: 0;
      transform: translateY(6px);
      transition:
        background 0.2s ease,
        opacity 0.3s ease calc(var(--i) * 40ms),
        transform 0.3s ease calc(var(--i) * 40ms);

      img {
        width: 64px;
        height: 48px;
        flex: 0 0 auto;
        object-fit: cover;
        border-radius: 10px;
        transition: transform 0.35s ease;
      }
      span {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      strong {
        font-size: 14px;
        font-weight: 600;
      }
      small {
        overflow: hidden;
        font-size: 12px;
        color: var(--muted);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      &:hover {
        background: var(--tone-bg);
      }
      &:hover img {
        transform: scale(1.06) rotate(-1.5deg);
      }
      &:hover strong {
        color: var(--tone-fg);
      }
    }
    .mega.open .mega-item {
      opacity: 1;
      transform: none;
    }
    .mega-all {
      display: flex;
      width: 100%;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
      padding: 14px 16px;
      border-radius: 14px;
      color: #fff !important;
      background:
        radial-gradient(120% 140% at 0% 0%, rgba(134, 84, 207, 0.55), transparent 55%),
        linear-gradient(120deg, #101d3d, #1d3a8a);
      span:not(.spark) {
        display: flex;
        flex: 1;
        flex-direction: column;
      }
      strong {
        font-size: 14px;
      }
      small {
        font-size: 12px;
        color: #c5cfe4;
      }
      app-icon:last-child {
        transition: transform 0.25s ease;
      }
      &:hover app-icon:last-child {
        transform: translateX(4px);
      }
    }
    .spark {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.12);
    }

    /* ---------- Actions ---------- */
    .actions {
      display: flex;
      align-items: center;
      gap: 18px;
      margin-left: auto;
    }
    .signin {
      font-size: 14px;
      font-weight: 600;
      color: var(--navy);
      transition: color 0.2s ease;
      &:hover {
        color: var(--primary);
      }
    }
    .theme-btn {
      width: 34px;
      height: 34px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
      transition:
        color 0.2s ease,
        border-color 0.2s ease,
        background 0.2s ease,
        transform 0.2s ease;
      &:hover {
        color: var(--navy);
        border-color: var(--border-strong);
        transform: rotate(-12deg);
      }
    }
    .go {
      position: relative;
      overflow: hidden;
      gap: 8px;
      box-shadow: 0 8px 20px -8px rgba(40, 100, 240, 0.7);
      app-icon {
        transition: transform 0.25s ease;
      }
      &:hover app-icon {
        transform: translateX(3px);
      }
      /* Light sweep on hover */
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.35) 50%, transparent 70%);
        transform: translateX(-120%);
        transition: transform 0.6s ease;
      }
      &:hover::after {
        transform: translateX(120%);
      }
    }

    /* ---------- Mobile ---------- */
    .menu-btn {
      display: none;
      margin-left: auto;
    }
    .burger {
      position: relative;
      width: 20px;
      height: 14px;
      i {
        position: absolute;
        left: 0;
        width: 100%;
        height: 2px;
        border-radius: 2px;
        background: var(--navy);
        transition:
          transform 0.3s ease,
          opacity 0.2s ease,
          top 0.3s ease;
      }
      i:nth-child(1) {
        top: 0;
      }
      i:nth-child(2) {
        top: 6px;
      }
      i:nth-child(3) {
        top: 12px;
      }
      &.x i:nth-child(1) {
        top: 6px;
        transform: rotate(45deg);
      }
      &.x i:nth-child(2) {
        opacity: 0;
      }
      &.x i:nth-child(3) {
        top: 6px;
        transform: rotate(-45deg);
      }
    }
    .sheet {
      position: fixed;
      inset: 0;
      z-index: 55;
      display: flex;
      flex-direction: column;
      gap: 28px;
      padding: 104px 24px 32px;
      overflow-y: auto;
      background:
        radial-gradient(80% 50% at 100% 0%, rgba(134, 84, 207, 0.14), transparent 60%),
        radial-gradient(70% 50% at 0% 100%, rgba(40, 100, 240, 0.14), transparent 60%),
        #f7f9fe;
      opacity: 0;
      visibility: hidden;
      clip-path: circle(0% at calc(100% - 44px) 44px);
      transition:
        clip-path 0.55s cubic-bezier(0.65, 0, 0.35, 1),
        opacity 0.3s ease,
        visibility 0.55s;
    }
    .sheet.open {
      opacity: 1;
      visibility: visible;
      clip-path: circle(150% at calc(100% - 44px) 44px);
    }
    .sheet-nav,
    .sheet-courses {
      display: flex;
      flex-direction: column;
    }
    .sheet-nav a {
      padding: 6px 0;
      font-size: 34px;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--navy);
    }
    .sheet-courses {
      gap: 4px;
      .eyebrow {
        margin-bottom: 8px;
      }
      a {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 0;
        font-size: 15px;
        font-weight: 500;
        color: var(--navy);
      }
      .tone-tile {
        width: 36px;
        height: 36px;
      }
    }
    .sheet-nav a,
    .sheet-courses a {
      opacity: 0;
      transform: translateY(14px);
      transition:
        opacity 0.4s ease,
        transform 0.4s ease;
    }
    .sheet.open .sheet-nav a,
    .sheet.open .sheet-courses a {
      opacity: 1;
      transform: none;
      transition-delay: calc(150ms + var(--i) * 45ms);
    }
    .sheet-cta {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: auto;
    }
    .theme-row {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      margin-bottom: 6px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--surface);
      color: var(--navy);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      app-icon {
        color: var(--primary);
      }
    }

    /* ---------- Dark theme ---------- */
    :host-context([data-theme='dark']) .logo img {
      filter: invert(1);
    }
    :host-context([data-theme='dark']) .scrolled .bar,
    :host-context([data-theme='dark']) .menu-open .bar {
      border-color: rgba(120, 150, 210, 0.28);
      background: rgba(13, 20, 35, 0.78);
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.06) inset,
        0 12px 40px -12px rgba(0, 0, 0, 0.7);
    }
    :host-context([data-theme='dark']) .mega {
      background: rgba(13, 20, 35, 0.97);
      box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.75);
    }
    :host-context([data-theme='dark']) .nav > a:hover,
    :host-context([data-theme='dark']) .mega-trigger:hover > a {
      background: rgba(255, 255, 255, 0.06);
    }
    :host-context([data-theme='dark']) .sheet {
      background:
        radial-gradient(80% 50% at 100% 0%, rgba(134, 84, 207, 0.18), transparent 60%),
        radial-gradient(70% 50% at 0% 100%, rgba(40, 100, 240, 0.18), transparent 60%),
        #0a1120;
    }

    @media (max-width: 900px) {
      .nav,
      .actions {
        display: none;
      }
      .menu-btn {
        display: inline-grid;
      }
    }
    @media (min-width: 901px) {
      .sheet {
        display: none;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        transition-duration: 0.01ms !important;
        transition-delay: 0s !important;
      }
    }
  `,
})
export class PublicLayout {
  protected readonly auth = inject(Auth);
  protected readonly theme = inject(Theme);
  protected readonly courses = catalogCourses;
  protected readonly menuOpen = signal(false);
  protected readonly megaOpen = signal(false);
  protected readonly scrolled = signal(false);
  protected readonly home = computed(() => homeFor(this.auth.role()));

  private megaTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const doc = inject(DOCUMENT);
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const win = doc.defaultView;

    // Scroll state and reading progress; progress goes straight to a CSS
    // variable so scrolling does not re-render the header.
    const onScroll = () => {
      const y = win?.scrollY ?? 0;
      const max = doc.documentElement.scrollHeight - (win?.innerHeight ?? 0);
      host.style.setProperty('--progress', String(max > 0 ? Math.min(1, y / max) : 0));
      this.scrolled.set(y > 12);
    };
    win?.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Lock page scroll behind the full-screen mobile menu.
    effect(() => {
      doc.body.style.overflow = this.menuOpen() ? 'hidden' : '';
    });

    inject(DestroyRef).onDestroy(() => {
      win?.removeEventListener('scroll', onScroll);
      clearTimeout(this.megaTimer);
      doc.body.style.overflow = '';
    });

    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.closeAll();
        onScroll();
      });
  }

  protected openMega(): void {
    clearTimeout(this.megaTimer);
    this.megaOpen.set(true);
  }

  protected closeMega(): void {
    clearTimeout(this.megaTimer);
    this.megaTimer = setTimeout(() => this.megaOpen.set(false), 120);
  }

  protected closeAll(): void {
    this.megaOpen.set(false);
    this.menuOpen.set(false);
  }
}
