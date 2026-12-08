import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Api } from '../../core/api';
import { catalogCourses, planLabel } from '../../core/catalog';
import { Enrollment, MessageResponse, StudentOverview, UpcomingAssignment } from '../../core/models';
import { Toast, errorMessage } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { LearningCourse, StudentData } from './student-data';

type Filter = 'all' | 'progress' | 'completed';

@Component({
  selector: 'app-my-learning',
  imports: [RouterLink, FormsModule, Icon, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './learning.html',
  styleUrl: './learning.scss',
})
export class MyLearning implements OnInit {
  private readonly api = inject(Api);
  private readonly data = inject(StudentData);
  private readonly toast = inject(Toast);

  /** Search text from the top bar. */
  readonly q = input<string>();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly courses = signal<LearningCourse[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly assignments = signal<UpcomingAssignment[]>([]);
  protected readonly filter = signal<Filter>('all');

  protected readonly openAssignment = signal<UpcomingAssignment | null>(null);
  protected readonly answer = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  protected readonly counts = computed(() => {
    const all = this.courses();
    return {
      all: all.length,
      progress: all.filter((c) => c.completed < c.total).length,
      completed: all.filter((c) => c.total > 0 && c.completed === c.total).length,
    };
  });

  protected readonly visible = computed(() => {
    const q = (this.q() ?? '').trim().toLowerCase();
    return this.courses().filter((c) => {
      const done = c.total > 0 && c.completed === c.total;
      const matchesTab =
        this.filter() === 'all' || (this.filter() === 'completed' ? done : !done);
      return matchesTab && (!q || c.course.title.toLowerCase().includes(q));
    });
  });

  protected readonly suggestions = computed(() => {
    const mine = new Set(this.courses().map((c) => c.course.title.toLowerCase()));
    return catalogCourses().filter((c) => !mine.has(c.title.toLowerCase())).map((c) => c.title);
  });

  ngOnInit(): void {
    forkJoin({
      courses: this.data.learning(),
      enrollments: this.api.get<Enrollment[]>('/student/enrollments'),
      overview: this.api.get<StudentOverview>('/student/overview'),
    }).subscribe({
      next: ({ courses, enrollments, overview }) => {
        this.courses.set(courses);
        this.enrollments.set(enrollments);
        this.assignments.set(overview.upcoming);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected percent(c: LearningCourse): number {
    return c.total ? Math.round((c.completed / c.total) * 100) : 0;
  }

  protected isDone(c: LearningCourse): boolean {
    return c.total > 0 && c.completed === c.total;
  }

  protected pathLabel(c: LearningCourse): string {
    const e = this.enrollments().find((x) => x.courseId === c.course.id);
    return `${planLabel(e?.planMonths ?? 6).replace('months', 'month').replace(' ', '-')} learning path`;
  }

  protected statusOf(a: UpcomingAssignment): { label: string; css: string } {
    if (a.score !== null) return { label: `Graded · ${a.score}`, css: 'badge-green' };
    if (a.hasSubmitted) return { label: 'Submitted', css: '' };
    return { label: 'Not started', css: 'badge-amber' };
  }

  protected open(a: UpcomingAssignment): void {
    this.openAssignment.set(a);
    this.answer.set('');
    this.submitError.set(null);
  }

  protected submit(): void {
    const a = this.openAssignment();
    if (!a || !this.answer().trim()) {
      this.submitError.set('Add a short description or a link to your work.');
      return;
    }
    this.submitting.set(true);
    this.api.post<MessageResponse>(`/assignments/${a.id}/submit`, { content: this.answer().trim() }).subscribe({
      next: () => {
        this.assignments.update((list) => list.map((x) => (x.id === a.id ? { ...x, hasSubmitted: true } : x)));
        this.submitting.set(false);
        this.openAssignment.set(null);
        this.toast.show('Assignment submitted. Nice work!');
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(errorMessage(err));
      },
    });
  }
}
