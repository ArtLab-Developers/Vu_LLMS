import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Enrollment, MessageResponse, User } from '../../core/models';
import { Toast, downloadText, errorMessage } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { pageCount, statusBadge, toCsv } from './admin-ui';

type Tab = 'all' | 'pending' | 'completed';

interface Row {
  key: string;
  studentId: number;
  name: string;
  email: string;
  courses: string[];
  progress: number;
  status: string;
  joined: string | null;
  enrollmentId?: number;
}

const PAGE = 8;

@Component({
  selector: 'app-students',
  imports: [FormsModule, DatePipe, DecimalPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './students.html',
  styleUrl: './students.scss',
})
export class Students implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);
  protected readonly auth = inject(Auth);

  /** Search text from the top bar. */
  readonly q = input<string>();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly users = signal<User[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly tab = signal<Tab>('all');
  protected readonly query = signal('');
  protected readonly course = signal('');
  protected readonly status = signal('');
  protected readonly page = signal(1);
  protected readonly approving = signal<number | null>(null);
  protected readonly statusBadge = statusBadge;

  protected readonly adding = signal(false);
  protected readonly newName = signal('');
  protected readonly newEmail = signal('');
  protected readonly newPassword = signal('');
  protected readonly addError = signal<string | null>(null);
  protected readonly addBusy = signal(false);

  protected readonly courseNames = computed(() => [...new Set(this.enrollments().map((e) => e.courseTitle))].sort());
  protected readonly pending = computed(() => this.enrollments().filter((e) => e.status === 'Pending'));

  /** One row per student, built from users plus their enrollments. */
  protected readonly studentRows = computed<Row[]>(() => {
    const byStudent = new Map<number, Enrollment[]>();
    for (const e of this.enrollments()) {
      byStudent.set(e.studentId, [...(byStudent.get(e.studentId) ?? []), e]);
    }
    const people = this.users().length
      ? this.users().filter((u) => u.role === 'Student').map((u) => ({ id: u.id, name: u.fullName, email: u.email }))
      : [...byStudent.values()].map((list) => ({ id: list[0].studentId, name: list[0].studentName, email: list[0].studentEmail }));

    return people.map((p) => {
      const list = (byStudent.get(p.id) ?? []).sort((a, b) => a.enrolledAt.localeCompare(b.enrolledAt));
      const status = !list.length
        ? 'No courses'
        : list.some((e) => e.status === 'Pending')
          ? 'Pending'
          : list.every((e) => e.status === 'Completed' || e.progress >= 100)
            ? 'Completed'
            : 'Active';
      return {
        key: `s${p.id}`,
        studentId: p.id,
        name: p.name,
        email: p.email,
        courses: list.map((e) => e.courseTitle),
        progress: list.length ? list.reduce((n, e) => n + e.progress, 0) / list.length : 0,
        status,
        joined: list[0]?.enrolledAt ?? null,
      };
    });
  });

  protected readonly rows = computed<Row[]>(() => {
    const tab = this.tab();
    let rows: Row[];
    if (tab === 'all') {
      rows = this.studentRows();
    } else {
      rows = this.enrollments()
        .filter((e) => (tab === 'pending' ? e.status === 'Pending' : e.status === 'Completed' || e.progress >= 100))
        .map((e) => ({
          key: `e${e.id}`,
          studentId: e.studentId,
          name: e.studentName,
          email: e.studentEmail,
          courses: [e.courseTitle],
          progress: e.progress,
          status: e.status === 'Pending' ? 'Pending' : e.progress >= 100 ? 'Completed' : e.status,
          joined: e.enrolledAt,
          enrollmentId: e.id,
        }));
    }
    const q = this.query().trim().toLowerCase();
    return rows
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      .filter((r) => !this.course() || r.courses.includes(this.course()))
      .filter((r) => !this.status() || r.status === this.status())
      .sort((a, b) => (b.joined ?? '').localeCompare(a.joined ?? ''));
  });

  protected readonly pages = computed(() => pageCount(this.rows().length, PAGE));
  protected readonly pageNumbers = computed(() => Array.from({ length: this.pages() }, (_, i) => i + 1));
  protected readonly visible = computed(() => {
    const p = Math.min(this.page(), this.pages());
    return this.rows().slice((p - 1) * PAGE, p * PAGE);
  });
  protected readonly range = computed(() => {
    const p = Math.min(this.page(), this.pages());
    const start = this.rows().length ? (p - 1) * PAGE + 1 : 0;
    return `${start}–${(p - 1) * PAGE + this.visible().length}`;
  });

  protected readonly learningThisMonth = computed(() => {
    const ids = new Set(this.enrollments().filter((e) => e.status === 'Active').map((e) => e.studentId));
    return ids.size;
  });

  constructor() {
    effect(() => {
      this.query.set(this.q() ?? '');
      this.page.set(1);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    forkJoin({
      users: this.auth.role() === 'Admin' ? this.api.get<User[]>('/users').pipe(catchError(() => of([] as User[]))) : of([] as User[]),
      enrollments: this.api.get<Enrollment[]>('/admin/enrollments'),
    }).subscribe({
      next: ({ users, enrollments }) => {
        this.users.set(users);
        this.enrollments.set(enrollments);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    this.page.set(1);
    this.status.set('');
  }

  protected approve(row: Row): void {
    if (!row.enrollmentId) return;
    this.approving.set(row.enrollmentId);
    this.api.put<MessageResponse>(`/admin/enrollments/${row.enrollmentId}/status`, { status: 'Active' }).subscribe({
      next: () => {
        this.enrollments.update((list) => list.map((e) => (e.id === row.enrollmentId ? { ...e, status: 'Active' } : e)));
        this.approving.set(null);
        this.toast.show(`${row.name} can now start ${row.courses[0]}.`);
      },
      error: (err) => {
        this.approving.set(null);
        this.toast.show(errorMessage(err));
      },
    });
  }

  protected export(): void {
    const header = ['Name', 'Email', 'Courses', 'Progress (%)', 'Status', 'Joined'];
    const data = this.studentRows().map((r) => [
      r.name,
      r.email,
      r.courses.join('; '),
      Math.round(r.progress),
      r.status,
      r.joined ? new Date(r.joined).toISOString().slice(0, 10) : '',
    ]);
    downloadText(`students-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([header, ...data]), 'text/csv');
  }

  protected openAdd(): void {
    this.newName.set('');
    this.newEmail.set('');
    this.newPassword.set('');
    this.addError.set(null);
    this.adding.set(true);
  }

  protected addStudent(): void {
    if (!this.newName().trim() || !/^\S+@\S+\.\S+$/.test(this.newEmail().trim())) {
      this.addError.set('Enter a name and a valid email address.');
      return;
    }
    if (this.newPassword().length < 8 || !/\d/.test(this.newPassword())) {
      this.addError.set('Temporary password: at least 8 characters, including a number.');
      return;
    }
    this.addBusy.set(true);
    this.api
      .post<User>('/users', { fullName: this.newName().trim(), email: this.newEmail().trim(), password: this.newPassword(), role: 'Student' })
      .subscribe({
        next: (user) => {
          this.users.update((list) => [...list, user]);
          this.addBusy.set(false);
          this.adding.set(false);
          this.toast.show(`${user.fullName} has been added.`);
        },
        error: (err) => {
          this.addBusy.set(false);
          this.addError.set(errorMessage(err));
        },
      });
  }
}
