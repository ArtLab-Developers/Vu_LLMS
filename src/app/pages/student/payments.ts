import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { planFor } from '../../core/catalog';
import { Enrollment } from '../../core/models';
import { downloadText, errorMessage, money } from '../../core/ui';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-payments',
  imports: [DatePipe, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Payments</h1>
        <p>Your enrollments, plans and receipts in one place.</p>
      </div>
      <a routerLink="/courses" class="btn btn-primary"><app-icon name="plus" [size]="16" /> New enrollment</a>
    </header>

    @if (loading()) {
      <div class="loading">Loading payments…</div>
    } @else if (error(); as e) {
      <div class="form-error">{{ e }}</div>
    } @else {
      <div class="stack">
        <div class="stats">
          <div class="card stat">
            <div class="stat-top">Total paid <span class="stat-icon"><app-icon name="card" [size]="16" /></span></div>
            <div class="stat-value">{{ money(total()) }}</div>
            <div class="stat-foot">One-time payments, no subscriptions</div>
          </div>
          <div class="card stat">
            <div class="stat-top">Active plans <span class="stat-icon"><app-icon name="book" [size]="16" /></span></div>
            <div class="stat-value">{{ active() }}</div>
            <div class="stat-foot">Courses you can learn right now</div>
          </div>
          <div class="card stat">
            <div class="stat-top">Receipts <span class="stat-icon"><app-icon name="file" [size]="16" /></span></div>
            <div class="stat-value">{{ rows().length }}</div>
            <div class="stat-foot">Download any receipt below</div>
          </div>
        </div>

        <section class="card card-pad">
          <div class="card-head"><h2>Payment history</h2></div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr><th>Course</th><th>Plan</th><th>Date</th><th>Amount</th><th>Status</th><th>Enrollment ID</th><th></th></tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.id) {
                  <tr>
                    <td class="num">{{ r.courseTitle }}</td>
                    <td>{{ plan(r) }}</td>
                    <td>{{ r.enrolledAt | date: 'MMM d, y' }}</td>
                    <td class="num">{{ money(r.amountPaid) }}</td>
                    <td><span class="badge" [class]="badge(r)">{{ r.status === 'Pending' ? 'Pending approval' : 'Paid' }}</span></td>
                    <td>{{ r.reference }}</td>
                    <td><button class="btn btn-ghost btn-sm" type="button" (click)="receipt(r)"><app-icon name="download" [size]="14" /> Receipt</button></td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="empty">No payments yet. <a routerLink="/courses" class="link">Find a course</a></td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    }
  `,
})
export class Payments implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<Enrollment[]>([]);
  protected readonly total = computed(() => this.rows().filter((r) => r.status !== 'Pending').reduce((s, r) => s + r.amountPaid, 0));
  protected readonly active = computed(() => this.rows().filter((r) => r.status === 'Active').length);
  protected readonly money = money;

  ngOnInit(): void {
    this.api.get<Enrollment[]>('/student/enrollments').subscribe({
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

  protected plan(r: Enrollment): string {
    return planFor(r.planMonths).label;
  }

  protected badge(r: Enrollment): string {
    return r.status === 'Pending' ? 'badge-amber' : 'badge-green';
  }

  protected receipt(r: Enrollment): void {
    const lines = [
      'SKILL TECH PRO — ENROLLMENT RECEIPT',
      '',
      `Enrollment ID:  ${r.reference}`,
      `Date:           ${new Date(r.enrolledAt).toLocaleDateString('en-US', { dateStyle: 'long' })}`,
      `Student:        ${this.auth.user()?.fullName} <${r.studentEmail}>`,
      `Course:         ${r.courseTitle}`,
      `Plan:           ${this.plan(r)}`,
      '',
      `Course plan     ${money(r.amountPaid)}`,
      `Additional fees ${money(0)}`,
      `Total           ${money(r.amountPaid)}`,
      '',
      'One-time payment. No recurring subscription.',
      'Questions? hello@skilltechpro.com',
    ];
    downloadText(`receipt-${r.reference}.txt`, lines.join('\n'));
  }
}
