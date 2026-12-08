import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { planLabel } from '../../core/catalog';
import { AdminOverview } from '../../core/models';
import { errorMessage, money } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { statusBadge } from './admin-ui';

const W = 600;
const H = 200;

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, Icon, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class AdminOverviewPage implements OnInit {
  private readonly api = inject(Api);

  protected readonly data = signal<AdminOverview | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly money = money;
  protected readonly planLabel = planLabel;
  protected readonly statusBadge = statusBadge;
  protected readonly W = W;
  protected readonly H = H;

  protected readonly stats = computed(() => {
    const d = this.data();
    if (!d) return [];
    return [
      { label: 'Total students', icon: 'users', value: d.totalStudents.toLocaleString('en-US'), change: d.studentsChange, unit: '%' },
      { label: 'Active enrollments', icon: 'book', value: d.activeEnrollments.toLocaleString('en-US'), change: d.enrollmentsChange, unit: '%' },
      { label: 'Revenue this month', icon: 'card', value: money(d.revenueThisMonth), change: d.revenueChange, unit: '%' },
      { label: 'Course completion', icon: 'chart', value: `${d.courseCompletion}%`, change: d.completionChange, unit: ' pts' },
    ];
  });

  /** Chart geometry: one point per month, scaled to the busiest month. */
  protected readonly chart = computed(() => {
    const months = this.data()?.months ?? [];
    if (!months.length) return null;
    const max = Math.max(4, ...months.map((m) => Math.max(m.enrollments, m.completions)));
    const step = months.length > 1 ? W / (months.length - 1) : W;
    const y = (v: number) => H - (v / max) * (H - 16) - 4;
    const points = (key: 'enrollments' | 'completions') =>
      months.map((m, i) => `${(i * step).toFixed(1)},${y(m[key]).toFixed(1)}`);
    const enroll = points('enrollments');
    return {
      enrollLine: 'M' + enroll.join(' L'),
      enrollArea: `M0,${H} L${enroll.join(' L')} L${W},${H} Z`,
      completeLine: 'M' + points('completions').join(' L'),
      grid: [0.25, 0.5, 0.75, 1].map((f) => y(max * f)),
      labels: months.map((m) => m.label),
      dots: months.map((m, i) => ({ x: i * step, y: y(m.enrollments), value: m.enrollments, label: m.label })),
    };
  });

  protected readonly popularMax = computed(() =>
    Math.max(1, ...(this.data()?.popularCourses ?? []).map((c) => c.students)),
  );

  ngOnInit(): void {
    this.api.get<AdminOverview>('/admin/overview').subscribe({
      next: (d) => this.data.set(d),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
