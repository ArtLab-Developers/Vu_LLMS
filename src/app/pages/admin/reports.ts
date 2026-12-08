import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Api } from '../../core/api';
import { plans } from '../../core/catalog';
import { Enrollment } from '../../core/models';
import { errorMessage, money } from '../../core/ui';

interface Bar {
  label: string;
  value: number;
  display: string;
}

@Component({
  selector: 'app-reports',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Reports</h1>
        <p>Revenue, plan mix and completion across every course.</p>
      </div>
    </header>

    @if (loading()) {
      <div class="loading">Building reports…</div>
    } @else if (error(); as e) {
      <div class="form-error">{{ e }}</div>
    } @else {
      <div class="stack">
        <div class="stats">
          <div class="card stat"><div class="stat-top">Total revenue</div><div class="stat-value">{{ money(totalRevenue()) }}</div></div>
          <div class="card stat"><div class="stat-top">Average order</div><div class="stat-value">{{ money(averageOrder()) }}</div></div>
          <div class="card stat"><div class="stat-top">Average progress</div><div class="stat-value">{{ averageProgress() | number: '1.0-1' }}%</div></div>
          <div class="card stat"><div class="stat-top">Certificates earned</div><div class="stat-value">{{ certificates() }}</div></div>
        </div>

        <div class="grid">
          @for (report of reports(); track report.title) {
            <section class="card card-pad">
              <div class="card-head"><h2>{{ report.title }}</h2></div>
              <ul class="bars">
                @for (b of report.bars; track b.label) {
                  <li>
                    <div class="bar-row"><span>{{ b.label }}</span><b>{{ b.display }}</b></div>
                    <div class="progress"><span [style.width.%]="(b.value / report.max) * 100"></span></div>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 20px;
    }
    .bars {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .bar-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 13px;
      color: var(--muted);

      b {
        color: var(--navy);
      }
    }
  `,
})
export class Reports implements OnInit {
  private readonly api = inject(Api);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<Enrollment[]>([]);
  protected readonly money = money;

  private readonly paid = computed(() => this.rows().filter((r) => r.status !== 'Pending'));
  protected readonly totalRevenue = computed(() => this.paid().reduce((n, r) => n + r.amountPaid, 0));
  protected readonly averageOrder = computed(() => (this.paid().length ? this.totalRevenue() / this.paid().length : 0));
  protected readonly averageProgress = computed(() =>
    this.paid().length ? this.paid().reduce((n, r) => n + r.progress, 0) / this.paid().length : 0,
  );
  protected readonly certificates = computed(() => this.rows().filter((r) => r.progress >= 100).length);

  protected readonly reports = computed(() => {
    const courses = [...new Set(this.rows().map((r) => r.courseTitle))];
    const byCourse = (fn: (list: Enrollment[]) => number, fmt: (v: number) => string): Bar[] =>
      courses
        .map((c) => {
          const value = fn(this.paid().filter((r) => r.courseTitle === c));
          return { label: c, value, display: fmt(value) };
        })
        .sort((a, b) => b.value - a.value);

    const sections = [
      { title: 'Revenue by course', bars: byCourse((l) => l.reduce((n, r) => n + r.amountPaid, 0), (v) => money(v)) },
      {
        title: 'Plan mix',
        bars: plans().map((p) => {
          const value = this.paid().filter((r) => r.planMonths === p.months).length;
          return { label: `${p.label} · ${money(p.price)}`, value, display: `${value} students` };
        }),
      },
      {
        title: 'Average progress by course',
        bars: byCourse((l) => (l.length ? l.reduce((n, r) => n + r.progress, 0) / l.length : 0), (v) => `${v.toFixed(0)}%`),
      },
    ];
    return sections.map((s) => ({ ...s, max: Math.max(1, ...s.bars.map((b) => b.value)) }));
  });

  ngOnInit(): void {
    this.api.get<Enrollment[]>('/admin/enrollments').subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
