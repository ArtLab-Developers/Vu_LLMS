import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { StudentOverview } from '../../core/models';
import { errorMessage, firstName } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { LearningCourse, StudentData } from './student-data';
import { weeklyGoalHours } from './preferences';

@Component({
  selector: 'app-student-overview',
  imports: [RouterLink, Icon, DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class StudentOverviewPage implements OnInit {
  private readonly api = inject(Api);
  private readonly data = inject(StudentData);
  protected readonly auth = inject(Auth);

  protected readonly name = computed(() => firstName(this.auth.user()?.fullName));
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly courses = signal<LearningCourse[]>([]);
  protected readonly overview = signal<StudentOverview | null>(null);

  protected readonly inProgress = computed(() => this.courses().filter((c) => c.completed < c.total));
  protected readonly resume = computed(() => this.inProgress()[0]);
  protected readonly goal = weeklyGoalHours();
  protected readonly upcoming = computed(() => (this.overview()?.upcoming ?? []).filter((a) => !a.hasSubmitted).slice(0, 3));

  /** Bars for the last 7 days, oldest first, labelled by weekday initial. */
  protected readonly week = computed(() => {
    const minutes = this.overview()?.weeklyMinutes ?? [0, 0, 0, 0, 0, 0, 0];
    const max = Math.max(...minutes, 30);
    const today = new Date();
    return minutes.map((m, i) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - i));
      return {
        label: day.toLocaleDateString('en-US', { weekday: 'narrow' }),
        height: Math.max(8, Math.round((m / max) * 100)),
        minutes: m,
        isToday: i === 6,
        isPeak: m > 0 && m === Math.max(...minutes),
      };
    });
  });

  protected readonly weekHours = computed(() => this.overview()?.hoursThisWeek ?? 0);
  protected readonly goalPercent = computed(() => Math.min(100, (this.weekHours() / this.goal) * 100));

  ngOnInit(): void {
    forkJoin({ courses: this.data.learning(), overview: this.api.get<StudentOverview>('/student/overview') }).subscribe({
      next: ({ courses, overview }) => {
        this.courses.set(courses);
        this.overview.set(overview);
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
}
