import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { planLabel } from '../../core/catalog';
import { Enrollment, EnrollmentStatus, MessageResponse } from '../../core/models';
import { Toast, downloadText, errorMessage, money } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { pageCount, statusBadge, toCsv } from './admin-ui';

const PAGE = 10;

@Component({
  selector: 'app-enrollments',
  imports: [FormsModule, DatePipe, DecimalPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Enrollments</h1>
        <p>Every purchase, plan and approval across Skill Tech Pro.</p>
      </div>
      <div class="actions">
        <button class="btn btn-outline" type="button" (click)="export()" [disabled]="loading()"><app-icon name="download" [size]="16" /> Export CSV</button>
      </div>
    </header>

    @if (loading()) {
      <div class="loading">Loading enrollments…</div>
    } @else if (error(); as e) {
      <div class="form-error">{{ e }}</div>
    } @else {
      <div class="stack">
        <div class="stats">
          <div class="card stat"><div class="stat-top">All enrollments</div><div class="stat-value">{{ rows().length }}</div></div>
          <div class="card stat"><div class="stat-top">Active</div><div class="stat-value">{{ count('Active') }}</div></div>
          <div class="card stat"><div class="stat-top">Pending approval</div><div class="stat-value">{{ count('Pending') }}</div></div>
          <div class="card stat"><div class="stat-top">Total revenue</div><div class="stat-value">{{ money(revenue()) }}</div></div>
        </div>

        <section class="card card-pad">
          <div class="toolbar">
            <nav class="tabs plain">
              @for (s of statuses; track s) {
                <button type="button" [class.active]="status() === s" (click)="status.set(s); page.set(1)">{{ s || 'All' }}</button>
              }
            </nav>
            <label class="search-box grow">
              <app-icon name="search" [size]="16" />
              <input class="input" placeholder="Search student, course or ID…" aria-label="Search enrollments"
                [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" />
            </label>
          </div>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr><th>Enrollment ID</th><th>Student</th><th>Course</th><th>Plan</th><th>Amount</th><th>Date</th><th>Progress</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                @for (e of visible(); track e.id) {
                  <tr>
                    <td class="num">{{ e.reference }}</td>
                    <td><div class="who"><strong>{{ e.studentName }}</strong><span>{{ e.studentEmail }}</span></div></td>
                    <td>{{ e.courseTitle }}</td>
                    <td>{{ planLabel(e.planMonths) }}</td>
                    <td class="num">{{ money(e.amountPaid) }}</td>
                    <td>{{ e.enrolledAt | date: 'MMM d, y' }}</td>
                    <td>{{ e.progress | number: '1.0-0' }}%</td>
                    <td><span class="badge" [class]="statusBadge(e.status)">{{ e.status }}</span></td>
                    <td>
                      @if (e.status === 'Pending') {
                        <button class="btn btn-primary btn-sm" type="button" [disabled]="busy() === e.id" (click)="setStatus(e, 'Active')">Approve</button>
                      } @else if (e.status === 'Active' && e.progress >= 100) {
                        <button class="btn btn-outline btn-sm" type="button" [disabled]="busy() === e.id" (click)="setStatus(e, 'Completed')">Mark completed</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="empty">No enrollments match these filters.</td></tr>
                }
              </tbody>
            </table>
          </div>

          <div class="table-foot">
            <span>Showing {{ visible().length }} of {{ filtered().length }} enrollments</span>
            <div class="pager">
              <button class="btn btn-outline btn-sm" type="button" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Previous</button>
              <span>Page {{ page() }} of {{ pages() }}</span>
              <button class="btn btn-outline btn-sm" type="button" [disabled]="page() >= pages()" (click)="page.set(page() + 1)">Next</button>
            </div>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .toolbar {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .grow {
      flex: 1;
      min-width: 220px;

      .input {
        border-color: transparent;
        background: var(--bg);
      }
    }
  `,
})
export class Enrollments implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);

  protected readonly statuses: ('' | EnrollmentStatus)[] = ['', 'Active', 'Pending', 'Completed'];
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<Enrollment[]>([]);
  protected readonly status = signal<'' | EnrollmentStatus>('');
  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly busy = signal<number | null>(null);
  protected readonly money = money;
  protected readonly planLabel = planLabel;
  protected readonly statusBadge = statusBadge;

  protected readonly revenue = computed(() => this.rows().filter((r) => r.status !== 'Pending').reduce((n, r) => n + r.amountPaid, 0));
  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.rows().filter(
      (r) =>
        (!this.status() || r.status === this.status()) &&
        (!q || [r.studentName, r.studentEmail, r.courseTitle, r.reference].some((t) => t.toLowerCase().includes(q))),
    );
  });
  protected readonly pages = computed(() => pageCount(this.filtered().length, PAGE));
  protected readonly visible = computed(() => {
    const p = Math.min(this.page(), this.pages());
    return this.filtered().slice((p - 1) * PAGE, p * PAGE);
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

  protected count(status: EnrollmentStatus): number {
    return this.rows().filter((r) => r.status === status).length;
  }

  protected setStatus(e: Enrollment, status: EnrollmentStatus): void {
    this.busy.set(e.id);
    this.api.put<MessageResponse>(`/admin/enrollments/${e.id}/status`, { status }).subscribe({
      next: (res) => {
        this.rows.update((list) => list.map((r) => (r.id === e.id ? { ...r, status } : r)));
        this.busy.set(null);
        this.toast.show(res.message);
      },
      error: (err) => {
        this.busy.set(null);
        this.toast.show(errorMessage(err));
      },
    });
  }

  protected export(): void {
    const header = ['Enrollment ID', 'Student', 'Email', 'Course', 'Plan', 'Amount (PKR)', 'Date', 'Progress (%)', 'Status'];
    const data = this.filtered().map((r) => [
      r.reference, r.studentName, r.studentEmail, r.courseTitle, planLabel(r.planMonths), r.amountPaid,
      r.enrolledAt.slice(0, 10), Math.round(r.progress), r.status,
    ]);
    downloadText(`enrollments-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([header, ...data]), 'text/csv');
  }
}
