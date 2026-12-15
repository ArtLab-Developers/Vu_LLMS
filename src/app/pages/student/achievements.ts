import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { courseByTitle } from '../../core/catalog';
import { Enrollment, StudentOverview } from '../../core/models';
import { Toast, downloadText, errorMessage } from '../../core/ui';
import { AccountSettings } from '../../shared/account-settings';
import { Icon } from '../../shared/icon';

interface Certificate {
  enrollment: Enrollment;
  id: string;
  issued: string;
  subtitle: string;
}

@Component({
  selector: 'app-achievements',
  imports: [RouterLink, DatePipe, DecimalPipe, Icon, AccountSettings],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './achievements.html',
  styleUrl: './achievements.scss',
})
export class Achievements implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);
  protected readonly auth = inject(Auth);

  protected readonly tab = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => (d['tab'] as 'certificates' | 'settings') ?? 'certificates')),
    { initialValue: 'certificates' as const },
  );

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly memberSince = signal<string | null>(null);

  protected readonly certificates = computed<Certificate[]>(() =>
    this.enrollments()
      .filter((e) => e.progress >= 100)
      .map((e) => {
        const issued = e.completedAt ?? e.enrolledAt;
        const initials = e.courseTitle
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        const lessons = courseByTitle(e.courseTitle)?.modules.reduce((n, m) => n + m.lessons.length, 0);
        return {
          enrollment: e,
          id: `STP-${initials}-${new Date(issued).getFullYear()}-${String(e.id).padStart(4, '0')}`,
          issued,
          subtitle: `${courseByTitle(e.courseTitle)?.tag ?? 'Professional'} skills${lessons ? ` · ${lessons} lessons` : ''}`,
        };
      }),
  );

  protected readonly nextUp = computed(() =>
    this.enrollments()
      .filter((e) => e.progress < 100 && e.status !== 'Pending')
      .sort((a, b) => b.progress - a.progress)[0],
  );

  ngOnInit(): void {
    forkJoin({
      enrollments: this.api.get<Enrollment[]>('/student/enrollments'),
      overview: this.api.get<StudentOverview>('/student/overview'),
    }).subscribe({
      next: ({ enrollments, overview }) => {
        this.enrollments.set(enrollments);
        this.memberSince.set(overview.memberSince);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected download(cert: Certificate): void {
    const name = this.escape(this.auth.user()?.fullName ?? '');
    const course = this.escape(cert.enrollment.courseTitle);
    const issued = new Date(cert.issued).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850">
  <rect width="1200" height="850" fill="#f5f8ff"/>
  <rect x="40" y="40" width="1120" height="770" rx="24" fill="#fff" stroke="#dbe6ff" stroke-width="3"/>
  <circle cx="600" cy="175" r="38" fill="none" stroke="#2864f0" stroke-width="5"/>
  <path d="M582 205 572 265 600 250 628 265 618 205" fill="none" stroke="#2864f0" stroke-width="5" stroke-linejoin="round"/>
  <g font-family="Manrope, Segoe UI, Arial, sans-serif" text-anchor="middle">
    <text x="600" y="320" font-size="22" font-weight="700" fill="#2864f0" letter-spacing="3">SKILL TECH PRO</text>
    <text x="600" y="365" font-size="18" fill="#667085" letter-spacing="2">CERTIFICATE OF COMPLETION</text>
    <text x="600" y="460" font-size="58" font-weight="700" fill="#101d3d">${name}</text>
    <text x="600" y="515" font-size="20" fill="#667085">has successfully completed</text>
    <text x="600" y="585" font-size="44" font-weight="700" fill="#101d3d">${course}</text>
    <text x="600" y="630" font-size="18" fill="#667085">${this.escape(cert.subtitle)}</text>
    <line x1="120" y1="700" x2="1080" y2="700" stroke="#e4e9f2" stroke-width="2"/>
    <text x="120" y="745" font-size="16" fill="#667085" text-anchor="start">ISSUED ${issued.toUpperCase()}</text>
    <text x="1080" y="745" font-size="16" fill="#667085" text-anchor="end">ID: ${cert.id}</text>
  </g>
</svg>`;
    downloadText(`${cert.id}.svg`, svg, 'image/svg+xml');
  }

  protected async share(cert: Certificate): Promise<void> {
    const text = `I just completed ${cert.enrollment.courseTitle} at Skill Tech Pro! Certificate ${cert.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My Skill Tech Pro certificate', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      this.toast.show('Achievement copied. Paste it anywhere to share.');
    } catch {
      // The user closed the share sheet.
    }
  }

  private escape(value: string): string {
    return value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
  }
}
