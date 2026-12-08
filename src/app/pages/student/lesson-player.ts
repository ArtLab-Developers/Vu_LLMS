import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl, Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { courseByTitle } from '../../core/catalog';
import { CourseDetail, Lesson, MessageResponse } from '../../core/models';
import { Toast, downloadText, errorMessage, groupModules } from '../../core/ui';
import { Icon } from '../../shared/icon';

type Tab = 'overview' | 'resources' | 'notes';

@Component({
  selector: 'app-lesson-player',
  imports: [RouterLink, FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lesson-player.html',
  styleUrl: './lesson-player.scss',
})
export class LessonPlayer {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly title = inject(Title);

  readonly courseId = input.required<string>();
  readonly lessonId = input<string>();

  protected readonly detail = signal<CourseDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly tab = signal<Tab>('overview');
  protected readonly expanded = signal<number | null>(null);
  protected readonly notes = signal('');

  protected readonly catalog = computed(() => courseByTitle(this.detail()?.title));
  protected readonly ordered = computed(() =>
    [...(this.detail()?.lessons ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
  );
  protected readonly modules = computed(() =>
    groupModules(this.ordered(), this.catalog()?.modules.map((m) => m.title)),
  );
  /** Lessons unlock in order: everything up to the first incomplete lesson. */
  protected readonly unlockedUntil = computed(() => {
    const index = this.ordered().findIndex((l) => !l.isCompleted);
    return index === -1 ? this.ordered().length - 1 : index;
  });
  protected readonly lesson = computed<Lesson | undefined>(() => {
    const lessons = this.ordered();
    const requested = lessons.findIndex((l) => l.id === Number(this.lessonId()));
    const index = requested >= 0 && requested <= this.unlockedUntil() ? requested : this.unlockedUntil();
    return lessons[index];
  });
  protected readonly index = computed(() => this.ordered().findIndex((l) => l.id === this.lesson()?.id));
  protected readonly module = computed(() =>
    this.modules().find((m) => m.lessons.some((l) => l.id === this.lesson()?.id)),
  );
  protected readonly completedCount = computed(() => this.ordered().filter((l) => l.isCompleted).length);
  protected readonly percent = computed(() =>
    this.ordered().length ? Math.round((this.completedCount() / this.ordered().length) * 100) : 0,
  );

  protected readonly paragraphs = computed(() =>
    (this.lesson()?.content ?? '').split('\n').filter((l) => l.trim() && !l.trim().startsWith('- ')),
  );
  protected readonly objectives = computed(() =>
    (this.lesson()?.content ?? '')
      .split('\n')
      .filter((l) => l.trim().startsWith('- '))
      .map((l) => l.trim().slice(2)),
  );

  protected readonly video = computed<SafeResourceUrl | null>(() => {
    const url = this.lesson()?.videoUrl;
    if (!url) return null;
    const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(url);
    return this.sanitizer.bypassSecurityTrustResourceUrl(yt ? `https://www.youtube.com/embed/${yt[1]}` : url);
  });

  constructor() {
    effect(() => {
      const id = this.courseId();
      untracked(() => this.load(id));
    });

    effect(() => {
      const lesson = this.lesson();
      const module = this.module();
      if (!lesson) return;
      untracked(() => {
        this.title.setTitle(`${lesson.title} · ${this.detail()?.title ?? 'Lesson'}`);
        this.expanded.set(module?.number ?? null);
        this.notes.set(localStorage.getItem(this.notesKey(lesson.id)) ?? '');
        this.tab.set('overview');
      });
    });
  }

  private load(id: string): void {
    this.api.get<CourseDetail>(`/courses/${id}`).subscribe({
      next: (detail) => {
        if (!detail.isEnrolled) {
          this.error.set('You’re not enrolled in this course yet.');
          return;
        }
        this.detail.set(detail);
      },
      error: (err) => this.error.set(errorMessage(err, 'We couldn’t load this course.')),
    });
  }

  protected isLocked(lesson: Lesson): boolean {
    return this.ordered().findIndex((l) => l.id === lesson.id) > this.unlockedUntil();
  }

  protected moduleDone(number: number): boolean {
    const m = this.modules().find((x) => x.number === number);
    return !!m && m.lessons.every((l) => l.isCompleted);
  }

  protected go(lesson: Lesson | undefined): void {
    if (lesson && !this.isLocked(lesson)) {
      void this.router.navigate(['/student/learn', this.courseId(), lesson.id]);
    }
  }

  protected previous(): void {
    this.go(this.ordered()[this.index() - 1]);
  }

  protected completeAndContinue(): void {
    const lesson = this.lesson();
    if (!lesson) return;

    if (lesson.isCompleted) {
      this.advance();
      return;
    }

    this.busy.set(true);
    this.api.post<MessageResponse>(`/lessons/${lesson.id}/complete`, {}).subscribe({
      next: () => {
        this.detail.update((d) =>
          d ? { ...d, lessons: d.lessons.map((l) => (l.id === lesson.id ? { ...l, isCompleted: true } : l)) } : d,
        );
        this.busy.set(false);
        const allDone = this.ordered().every((l) => l.isCompleted);
        this.toast.show(allDone ? 'Course complete! Your certificate is ready.' : 'Lesson complete. On to the next one!');
        this.advance();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(errorMessage(err));
      },
    });
  }

  private advance(): void {
    const next = this.ordered()[this.index() + 1];
    if (next) {
      this.go(next);
    } else {
      void this.router.navigate(['/student/certificates']);
    }
  }

  protected saveNotes(value: string): void {
    this.notes.set(value);
    const lesson = this.lesson();
    if (lesson) localStorage.setItem(this.notesKey(lesson.id), value);
  }

  protected downloadResources(): void {
    const lesson = this.lesson();
    const course = this.detail();
    if (!lesson || !course) return;
    const lines = [
      `${course.title} — ${lesson.title}`,
      `Module ${this.module()?.number}: ${this.module()?.title}`,
      `Estimated time: ${lesson.durationMinutes} minutes`,
      '',
      ...this.paragraphs(),
      '',
      'Objectives:',
      ...this.objectives().map((o) => `• ${o}`),
      '',
      'My notes:',
      this.notes() || '(none yet)',
    ];
    downloadText(`${lesson.title.replace(/[^\w]+/g, '-').toLowerCase()}-notes.txt`, lines.join('\n'));
  }

  private notesKey(id: number): string {
    return `stp_notes_${id}`;
  }
}
