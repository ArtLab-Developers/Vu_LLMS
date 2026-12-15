import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, map, of } from 'rxjs';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { Enrollment, StudentOverview } from '../core/models';
import { Toast } from '../core/ui';
import { Theme } from '../core/theme';
import { Icon } from '../shared/icon';

type Portal = 'admin' | 'student';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  exact?: boolean;
}

interface Notice {
  title: string;
  detail: string;
  link: string;
}

const NAV: Record<Portal, NavItem[]> = {
  admin: [
    { label: 'Overview', icon: 'grid', link: '/admin', exact: true },
    { label: 'Courses', icon: 'book', link: '/admin/courses' },
    { label: 'Students', icon: 'users', link: '/admin/students' },
    { label: 'Enrollments', icon: 'card', link: '/admin/enrollments' },
    { label: 'Reports', icon: 'chart', link: '/admin/reports' },
    { label: 'Settings', icon: 'settings', link: '/admin/settings' },
  ],
  student: [
    { label: 'Overview', icon: 'grid', link: '/student', exact: true },
    { label: 'My learning', icon: 'book', link: '/student/learning' },
    { label: 'Certificates', icon: 'award', link: '/student/certificates' },
    { label: 'Payments', icon: 'card', link: '/student/payments' },
    { label: 'Settings', icon: 'settings', link: '/student/settings' },
  ],
};

@Component({
  selector: 'app-portal-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portal-shell.html',
  styleUrl: './portal-shell.scss',
})
export class PortalShell {
  protected readonly auth = inject(Auth);
  protected readonly toast = inject(Toast);
  protected readonly theme = inject(Theme);
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected readonly portal = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => (d['portal'] as Portal) ?? 'student')),
    { initialValue: 'student' as Portal },
  );
  protected readonly nav = computed(() => NAV[this.portal()]);
  protected readonly panelTitle = computed(() =>
    this.portal() === 'admin' ? 'Admin panel' : 'Student panel',
  );

  protected readonly sidebarOpen = signal(false);
  protected readonly menu = signal<'none' | 'account' | 'bell'>('none');
  protected readonly query = signal('');
  protected readonly notices = signal<Notice[]>([]);

  constructor() {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.sidebarOpen.set(false);
        this.menu.set('none');
      });
    this.loadNotices();
  }

  protected toggle(menu: 'account' | 'bell'): void {
    this.menu.set(this.menu() === menu ? 'none' : menu);
  }

  protected search(): void {
    const q = this.query().trim();
    const target = this.portal() === 'admin' ? '/admin/students' : '/student/learning';
    void this.router.navigate([target], { queryParams: q ? { q } : {} });
  }

  protected signOut(): void {
    this.auth.logout();
    this.toast.show('You have been signed out.');
  }

  private loadNotices(): void {
    if (this.portal() === 'admin') {
      this.api
        .get<Enrollment[]>('/admin/enrollments')
        .pipe(catchError(() => of([] as Enrollment[])))
        .subscribe((rows) => {
          const pending = rows.filter((r) => r.status === 'Pending');
          this.notices.set(
            pending.slice(0, 5).map((r) => ({
              title: `${r.studentName} is waiting for approval`,
              detail: `${r.courseTitle} · ${r.planMonths === 12 ? '1 year' : r.planMonths + ' months'}`,
              link: '/admin/enrollments',
            })),
          );
        });
    } else {
      this.api
        .get<StudentOverview>('/student/overview')
        .pipe(catchError(() => of(null)))
        .subscribe((o) => {
          const due = (o?.upcoming ?? []).filter((a) => !a.hasSubmitted);
          this.notices.set(
            due.slice(0, 5).map((a) => ({
              title: a.title,
              detail: `${a.courseTitle} · Due ${new Date(a.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
              link: '/student/learning',
            })),
          );
        });
    }
  }
}
