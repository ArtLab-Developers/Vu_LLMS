import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { courseBySlug, planFor, plans } from '../../core/catalog';
import { Course } from '../../core/models';
import { Toast, money } from '../../core/ui';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-course-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-page.html',
  styleUrl: './course-page.scss',
})
export class CoursePage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  protected readonly auth = inject(Auth);

  readonly slug = input.required<string>();

  protected readonly course = computed(() => courseBySlug(this.slug()));
  protected readonly plans = plans;
  protected readonly selected = signal<number>(plans().find((p) => p.months === 6)?.months ?? plans()[0]?.months ?? 6);
  protected readonly plan = computed(() => planFor(this.selected()));
  protected readonly openModule = signal<number | null>(0);
  protected readonly enrolledCourseId = signal<number | null>(null);
  protected readonly money = money;

  protected readonly features = [
    'Guided video lessons and practice exercises',
    'Hands-on projects for your portfolio',
    'Downloadable learning resources',
    'Progress tracking in your Student Panel',
    'Certificate when you complete the course',
  ];

  constructor() {
    const title = inject(Title);
    effect(() => {
      const course = this.course();
      if (!course) {
        void this.router.navigate(['/courses']);
        return;
      }
      title.setTitle(`${course.title} · Skill Tech Pro`);
      this.openModule.set(0);
      this.checkEnrollment(course.title);
    });
  }

  protected toggleModule(index: number): void {
    this.openModule.set(this.openModule() === index ? null : index);
  }

  protected scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected enroll(): void {
    const course = this.course();
    if (!course) {
      return;
    }
    const target = `/enroll/${course.slug}?plan=${this.selected()}`;

    if (!this.auth.isLoggedIn()) {
      void this.router.navigate(['/create-account'], { queryParams: { next: target } });
      return;
    }
    if (this.auth.role() !== 'Student') {
      this.toast.show('Enrollment is available for student accounts.');
      return;
    }
    void this.router.navigateByUrl(target);
  }

  private checkEnrollment(title: string): void {
    this.enrolledCourseId.set(null);
    if (this.auth.role() !== 'Student') {
      return;
    }
    this.api.get<Course[]>('/my/courses').subscribe({
      next: (mine) => {
        const match = mine.find((c) => c.title.toLowerCase() === title.toLowerCase());
        this.enrolledCourseId.set(match?.id ?? null);
      },
      error: () => this.enrolledCourseId.set(null),
    });
  }
}
