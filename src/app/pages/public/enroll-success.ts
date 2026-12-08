import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { courseBySlug, planFor } from '../../core/catalog';
import { Enrollment } from '../../core/models';
import { firstName, money } from '../../core/ui';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-enroll-success',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container">
      <div class="card auth-card wide">
        <span class="tick"><app-icon name="check" [size]="22" [stroke]="2.5" /></span>
        <h1>You’re enrolled.<br />Let’s build something great.</h1>

        @if (enrollment(); as e) {
          <p class="lead">
            Welcome to {{ e.courseTitle }}, {{ name() }}. Your first lesson is ready in your Student Panel.
          </p>
          <dl class="facts">
            <div><dt>Course</dt><dd>{{ e.courseTitle }}</dd></div>
            <div><dt>Duration</dt><dd>{{ plan().label }}</dd></div>
            <div><dt>Amount paid</dt><dd>{{ money(e.amountPaid) }}</dd></div>
            <div><dt>Enrollment ID</dt><dd>{{ e.reference }}</dd></div>
          </dl>
          <a class="btn btn-primary btn-lg btn-block" [routerLink]="['/student/learn', e.courseId]">
            Go to my learning <app-icon name="arrow-right" [size]="16" />
          </a>
          <a class="btn btn-outline btn-lg btn-block receipt" routerLink="/student/payments">View enrollment receipt</a>
          <p class="muted text-xs">Your receipt is saved under Payments for {{ e.studentEmail }}.</p>
        } @else if (missing()) {
          <p class="lead">We couldn’t find this enrollment. Check your courses in the Student Panel.</p>
          <a class="btn btn-primary btn-lg btn-block" routerLink="/student/learning">Go to my learning</a>
        } @else {
          <p class="lead">Loading your enrollment…</p>
        }
      </div>
    </div>
  `,
  styles: `
    .wide {
      max-width: 552px;
    }
    .tick {
      display: grid;
      place-items: center;
      width: 52px;
      height: 64px;
      margin-bottom: 28px;
      border-radius: 14px;
      background: var(--success-bg);
      color: var(--success);
    }
    h1 {
      margin-bottom: 22px;
    }
    .lead {
      font-size: 15px;
    }
    .facts {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin: 22px 0 24px;
      padding: 18px 16px;
      border-radius: var(--radius-sm);
      background: var(--bg);

      dt {
        font-size: 12px;
        color: var(--muted);
      }

      dd {
        margin: 2px 0 0;
        font-size: 14px;
        font-weight: 600;
        color: var(--navy);
      }
    }
    .receipt {
      margin: 12px 0 16px;
    }
  `,
})
export class EnrollSuccess implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);

  readonly slug = input.required<string>();

  protected readonly enrollment = signal<Enrollment | null>(
    (inject(Router).currentNavigation()?.extras.state?.['enrollment'] as Enrollment | undefined) ?? null,
  );
  protected readonly missing = signal(false);
  protected readonly plan = computed(() => planFor(this.enrollment()?.planMonths ?? 6));
  protected readonly name = computed(() => firstName(this.auth.user()?.fullName));
  protected readonly money = money;

  ngOnInit(): void {
    if (this.enrollment()) {
      return;
    }
    // Page was refreshed: look the enrollment up again.
    const title = courseBySlug(this.slug())?.title.toLowerCase();
    this.api.get<Enrollment[]>('/student/enrollments').subscribe({
      next: (rows) => {
        const match = rows.find((r) => r.courseTitle.toLowerCase() === title);
        this.enrollment.set(match ?? null);
        this.missing.set(!match);
      },
      error: () => this.missing.set(true),
    });
  }
}
