import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth, homeFor } from '../core/auth';
import { catalogCourses, plans } from '../core/catalog';
import { money } from '../core/ui';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer>
      <div class="glow g1" aria-hidden="true"></div>
      <div class="glow g2" aria-hidden="true"></div>
      <div class="grid-bg" aria-hidden="true"></div>

      <div class="container inner">
        <!-- Call to action -->
        <section class="cta">
          <div class="cta-copy">
            <span class="pill"><app-icon name="sparkles" [size]="14" /> Your next chapter starts here</span>
            <h2>Ready to build something <span class="grad">real</span>?</h2>
            <p>
              {{ courses().length }} practical courses, flexible plans
              @if (fromPrice(); as price) { from {{ price }} }
              and projects you can be proud of.
            </p>
          </div>
          <div class="cta-actions">
            @if (auth.isLoggedIn()) {
              <a class="btn btn-lg btn-light" [routerLink]="home()">
                {{ auth.role() === 'Student' ? 'Continue learning' : 'Open admin panel' }} <app-icon name="arrow-right" [size]="16" />
              </a>
            } @else {
              <a class="btn btn-lg btn-light" routerLink="/create-account">Start learning <app-icon name="arrow-right" [size]="16" /></a>
            }
            <a class="btn btn-lg btn-ghost-light" routerLink="/courses">Explore courses</a>
          </div>
        </section>

        <!-- Links -->
        <div class="cols">
          <div class="brand">
            <a routerLink="/" class="logo-row" aria-label="Skill Tech Pro home">
              <span class="logo"><img src="logo/logo.png" alt="Skill Tech Pro" /></span>
              <span class="wordmark light">skilltech pro</span>
            </a>
            <p>Practical skills. Real possibilities. Learn at your pace and build a portfolio that opens doors.</p>
            <a class="mail" href="mailto:hello@skilltechpro.com"><app-icon name="mail" [size]="16" /> hello&#64;skilltechpro.com</a>
            <div class="social">
              <a href="https://www.linkedin.com" target="_blank" rel="noopener" aria-label="LinkedIn"><app-icon name="linkedin" [size]="18" /></a>
              <a href="https://www.instagram.com" target="_blank" rel="noopener" aria-label="Instagram"><app-icon name="instagram" [size]="18" /></a>
              <a href="https://www.youtube.com" target="_blank" rel="noopener" aria-label="YouTube"><app-icon name="youtube" [size]="18" /></a>
            </div>
          </div>

          <div class="col">
            <h4>Courses</h4>
            @for (c of courses(); track c.slug) {
              <a [routerLink]="['/courses', c.slug]">{{ c.title }}</a>
            }
          </div>

          <div class="col">
            <h4>Explore</h4>
            <a routerLink="/">Home</a>
            <a routerLink="/courses">All courses</a>
            <a routerLink="/about">About us</a>
            @if (!auth.isLoggedIn()) {
              <a routerLink="/sign-in">Sign in</a>
            }
          </div>

          <div class="col">
            <h4>Support</h4>
            <a href="mailto:hello@skilltechpro.com">Contact us</a>
            <a routerLink="/privacy">Privacy policy</a>
            <a routerLink="/terms">Terms of service</a>
          </div>
        </div>

        <div class="bottom">
          <span>© {{ year }} Skill Tech Pro. All rights reserved.</span>
          <button type="button" class="top" (click)="toTop()">
            Back to top <span class="top-icon"><app-icon name="arrow-up-right" [size]="14" /></span>
          </button>
        </div>
      </div>

      <div class="giant" aria-hidden="true">skilltech pro</div>
    </footer>
  `,
  styles: `
    footer {
      position: relative;
      overflow: hidden;
      padding: 0 0 0;
      color: #b8c3dc;
      font-size: 14px;
      background: #0b1430;
      isolation: isolate;
    }

    /* Ambient light */
    .glow {
      position: absolute;
      z-index: -1;
      border-radius: 50%;
      filter: blur(90px);
      opacity: 0.55;
      animation: drift 18s ease-in-out infinite alternate;
    }
    .g1 {
      top: -160px;
      left: -120px;
      width: 520px;
      height: 520px;
      background: #2864f0;
    }
    .g2 {
      right: -160px;
      bottom: 40px;
      width: 460px;
      height: 460px;
      background: #8654cf;
      animation-delay: -6s;
    }
    @keyframes drift {
      to {
        transform: translate(60px, 40px) scale(1.12);
      }
    }
    .grid-bg {
      position: absolute;
      inset: 0;
      z-index: -1;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
      background-size: 48px 48px;
      mask-image: radial-gradient(ellipse 80% 60% at 50% 20%, #000 30%, transparent 75%);
      -webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 20%, #000 30%, transparent 75%);
    }

    .inner {
      position: relative;
      padding-top: 72px;
    }

    /* ---------- CTA ---------- */
    .cta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 32px;
      flex-wrap: wrap;
      padding: 40px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 24px;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02));
      backdrop-filter: blur(10px);
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08) inset;
    }
    .cta-copy {
      max-width: 560px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: #dbe6ff;
      background: rgba(255, 255, 255, 0.06);
    }
    h2 {
      margin: 16px 0 10px;
      font-size: clamp(28px, 3.6vw, 40px);
      line-height: 1.1;
      letter-spacing: 0.02em;
      color: #fff;
    }
    .grad {
      background: linear-gradient(90deg, #7aa2ff, #c4a3ff, #6ee7f9);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .cta-copy p {
      margin: 0;
      font-size: 15px;
      line-height: 1.6;
      color: #b8c3dc;
    }
    .cta-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .btn-light {
      gap: 8px;
      color: #101d3d;
      background: #fff;
      box-shadow: 0 10px 30px -10px rgba(122, 162, 255, 0.8);
      app-icon {
        transition: transform 0.25s ease;
      }
      &:hover {
        background: #eef3ff;
      }
      &:hover app-icon {
        transform: translateX(4px);
      }
    }
    .btn-ghost-light {
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: transparent;
      &:hover {
        background: rgba(255, 255, 255, 0.08);
      }
    }

    /* ---------- Columns ---------- */
    .cols {
      display: grid;
      grid-template-columns: 1.6fr 1fr 1fr 1fr;
      gap: 40px;
      padding: 64px 0 48px;
    }
    .brand {
      display: flex;
      flex-direction: column;
      gap: 16px;
      p {
        max-width: 320px;
        margin: 0;
        line-height: 1.6;
      }
    }
    .logo-row {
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

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        transform: scale(1.9);
        /* The footer stays dark in both themes, so the mark is always white. */
        filter: invert(1);
      }
    }
    .mail {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      width: fit-content;
      color: #fff;
    }
    .social {
      display: flex;
      gap: 10px;
      a {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 12px;
        color: #dbe6ff;
        background: rgba(255, 255, 255, 0.04);
        transition:
          transform 0.25s ease,
          background 0.25s ease,
          border-color 0.25s ease;
        &:hover {
          transform: translateY(-3px);
          color: #fff;
          border-color: transparent;
          background: linear-gradient(135deg, #2864f0, #8654cf);
        }
      }
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 12px;
      a {
        position: relative;
        width: fit-content;
        transition: color 0.2s ease;
        &::after {
          content: '';
          position: absolute;
          left: 0;
          bottom: -3px;
          width: 100%;
          height: 1px;
          background: currentColor;
          transform: scaleX(0);
          transform-origin: right;
          transition: transform 0.3s ease;
        }
        &:hover {
          color: #fff;
        }
        &:hover::after {
          transform: scaleX(1);
          transform-origin: left;
        }
      }
    }
    h4 {
      margin: 0 0 4px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #fff;
    }

    /* ---------- Bottom ---------- */
    .bottom {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding: 22px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 13px;
    }
    .top {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 0;
      border: 0;
      font: inherit;
      color: #dbe6ff;
      background: none;
      cursor: pointer;
      &:hover {
        color: #fff;
      }
    }
    .top-icon {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      transform: rotate(-45deg);
      transition:
        transform 0.3s ease,
        background 0.3s ease;
    }
    .top:hover .top-icon {
      background: var(--primary);
      transform: rotate(-45deg) translate(2px, -2px);
    }

    /* Oversized wordmark fading into the page edge */
    .giant {
      margin: -10px 0 -0.22em;
      font-size: clamp(64px, 17vw, 260px);
      font-weight: 800;
      line-height: 1;
      letter-spacing: -0.06em;
      text-align: center;
      white-space: nowrap;
      user-select: none;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0));
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    @media (max-width: 900px) {
      .cols {
        grid-template-columns: 1fr 1fr;
      }
      .brand {
        grid-column: 1 / -1;
      }
    }
    @media (max-width: 560px) {
      .cta {
        padding: 28px 22px;
      }
      .cta-actions,
      .cta-actions .btn {
        width: 100%;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .glow {
        animation: none;
      }
    }
  `,
})
export class SiteFooter {
  private readonly doc = inject(DOCUMENT);
  protected readonly auth = inject(Auth);
  protected readonly courses = catalogCourses;
  protected readonly year = new Date().getFullYear();
  protected readonly home = computed(() => homeFor(this.auth.role()));

  /** Cheapest active plan, e.g. "PKR 42,000". */
  protected readonly fromPrice = computed(() => {
    const prices = plans().map((p) => p.price);
    return prices.length ? money(Math.min(...prices)) : null;
  });

  protected toTop(): void {
    const reduce = this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.doc.defaultView?.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
}
