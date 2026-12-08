import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

@Component({
  selector: 'app-legal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="container narrow">
        <span class="eyebrow">Legal</span>
        @if (doc() === 'privacy') {
          <h1>Privacy policy</h1>
          <p class="lead">
            We collect only what we need to run your account and courses: your name, email address, enrollments and
            learning progress. We never sell your data. Contact
            <a href="mailto:hello@skilltechpro.com">hello&#64;skilltechpro.com</a> to access or delete your information.
          </p>
        } @else {
          <h1>Terms of service</h1>
          <p class="lead">
            Course access lasts for the plan you choose (3 months, 6 months or 1 year) and is for your personal use.
            Payments are one-time with no recurring subscription. Questions? Write to
            <a href="mailto:hello@skilltechpro.com">hello&#64;skilltechpro.com</a>.
          </p>
        }
      </div>
    </section>
  `,
  styles: `
    .narrow {
      max-width: 760px;
    }
    h1 {
      margin: 16px 0 20px;
      font-size: 40px;
      font-weight: 700;
    }
    a {
      color: var(--primary);
    }
  `,
})
export class Legal {
  protected readonly doc = toSignal(inject(ActivatedRoute).data.pipe(map((d) => d['doc'] as string)));
}
