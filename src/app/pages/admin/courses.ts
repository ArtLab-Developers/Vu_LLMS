import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Api } from '../../core/api';
import { CatalogStore, CourseIcon, CourseTone } from '../../core/catalog';
import { Course } from '../../core/models';
import { Toast, errorMessage } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { pageCount } from './admin-ui';

interface Draft {
  id: number | null;
  title: string;
  category: string;
  description: string;
  isPublished: boolean;
  slug: string;
  headline: string;
  intro: string;
  /** One outcome per line. */
  outcomes: string;
  /** One module title per line. */
  modules: string;
  journeyNote: string;
  imageUrl: string;
  tone: CourseTone;
  icon: CourseIcon;
  banner: string;
  bannerLabel: string;
}

interface CourseContent extends Omit<Draft, 'outcomes' | 'modules' | 'imageUrl'> {
  imageUrl: string | null;
  outcomes: string[];
  modules: string[];
}

const EMPTY: Omit<Draft, 'id'> = {
  title: '', category: '', description: '', isPublished: false, slug: '', headline: '', intro: '',
  outcomes: '', modules: '', journeyNote: '', imageUrl: '', tone: 'blue', icon: 'book', banner: '', bannerLabel: '',
};

const PAGE = 6;

@Component({
  selector: 'app-course-management',
  imports: [FormsModule, DatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './courses.html',
  styleUrl: './courses.scss',
})
export class CourseManagement implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);
  private readonly catalog = inject(CatalogStore);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly courses = signal<Course[]>([]);
  protected readonly query = signal('');
  protected readonly status = signal<'' | 'published' | 'draft'>('');
  protected readonly page = signal(1);
  protected readonly showGuide = signal(false);
  protected readonly categories = computed(() => [...new Set(this.courses().map((c) => c.category))].sort());
  protected readonly tones: CourseTone[] = ['blue', 'purple', 'teal', 'green', 'navy'];
  protected readonly loadingDraft = signal(false);

  protected readonly draft = signal<Draft | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly stats = computed(() => {
    const all = this.courses();
    return [
      { label: 'Total courses', value: all.length },
      { label: 'Published courses', value: all.filter((c) => c.isPublished).length },
      { label: 'Total lessons', value: all.reduce((n, c) => n + c.lessonCount, 0) },
      { label: 'Total enrollments', value: all.reduce((n, c) => n + c.enrollmentCount, 0) },
    ];
  });

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.courses().filter(
      (c) =>
        (!q || c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)) &&
        (!this.status() || (this.status() === 'published') === c.isPublished),
    );
  });

  protected readonly pages = computed(() => pageCount(this.filtered().length, PAGE));
  protected readonly visible = computed(() => {
    const p = Math.min(this.page(), this.pages());
    return this.filtered().slice((p - 1) * PAGE, p * PAGE);
  });

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.api.get<Course[]>('/courses').subscribe({
      next: (courses) => {
        // Published courses first, then drafts.
        this.courses.set([...courses].sort((a, b) => Number(b.isPublished) - Number(a.isPublished) || a.id - b.id));
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.page.set(1);
  }

  protected create(): void {
    this.formError.set(null);
    this.draft.set({ id: null, ...EMPTY, category: this.categories()[0] ?? '' });
  }

  protected edit(c: Course): void {
    this.formError.set(null);
    this.loadingDraft.set(true);
    this.api.get<CourseContent>(`/courses/${c.id}/content`).subscribe({
      next: (d) => {
        this.loadingDraft.set(false);
        this.draft.set({
          ...d,
          imageUrl: d.imageUrl ?? '',
          outcomes: d.outcomes.join('\n'),
          modules: d.modules.join('\n'),
        });
      },
      error: (err) => {
        this.loadingDraft.set(false);
        this.toast.show(errorMessage(err));
      },
    });
  }

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected save(): void {
    const d = this.draft();
    if (!d) return;
    if (!d.title.trim() || !d.description.trim()) {
      this.formError.set('Add a title and a short description.');
      return;
    }
    this.saving.set(true);
    const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
    const body = {
      title: d.title.trim(),
      category: d.category.trim() || 'General',
      description: d.description.trim(),
      coverColor: '#2864F0',
      isPublished: d.isPublished,
      slug: d.slug.trim() || null,
      headline: d.headline.trim(),
      intro: d.intro.trim(),
      journeyNote: d.journeyNote.trim(),
      imageUrl: d.imageUrl.trim(),
      tone: d.tone,
      icon: d.icon,
      banner: d.banner.trim(),
      bannerLabel: d.bannerLabel.trim(),
      outcomes: lines(d.outcomes),
      modules: lines(d.modules),
    };
    const request: Observable<unknown> =
      d.id === null ? this.api.post<Course>('/courses', body) : this.api.put<void>(`/courses/${d.id}`, body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.draft.set(null);
        this.toast.show(d.id === null ? 'Course created.' : 'Course updated.');
        this.load();
        // The public site and portals read the catalog from the database.
        void this.catalog.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(errorMessage(err));
      },
    });
  }
}
