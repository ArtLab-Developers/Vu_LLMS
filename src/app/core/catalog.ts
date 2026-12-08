import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';

/**
 * Course catalog and learning plans, loaded from the database through
 * GET /api/catalog when the app starts (see app.config.ts) and refreshed after
 * an admin edits a course or a plan. Nothing here is hard-coded.
 */
export interface CatalogModule {
  title: string;
  lessons: string[];
}

export type CourseTone = 'blue' | 'purple' | 'green' | 'teal' | 'navy';
export type CourseIcon = 'code' | 'book';

export interface CatalogCourse {
  id: number;
  slug: string;
  title: string;
  category: string;
  /** Category label shown on badges. */
  tag: string;
  /** One-line description shown on course cards. */
  short: string;
  headline: string;
  intro: string;
  /** "What you'll learn" bullets. */
  learn: string[];
  modules: CatalogModule[];
  journeyNote: string;
  image: string;
  icon: CourseIcon;
  tone: CourseTone;
  /** Banner text on the student "My learning" card. */
  banner: string;
  bannerLabel: string;
  lessonCount: number;
}

export interface Plan {
  months: number;
  label: string;
  note: string;
  price: number;
}

interface CatalogResponse {
  courses: {
    id: number;
    slug: string;
    title: string;
    category: string;
    description: string;
    headline: string;
    intro: string;
    outcomes: string[];
    modules: CatalogModule[];
    journeyNote: string;
    imageUrl: string | null;
    icon: string;
    tone: string;
    banner: string;
    bannerLabel: string;
    lessonCount: number;
  }[];
  plans: Plan[];
}

const FALLBACK_IMAGE = 'images/hero.jpg';
const TONES: CourseTone[] = ['blue', 'purple', 'green', 'teal', 'navy'];

const state = signal<{ courses: CatalogCourse[]; plans: Plan[]; loaded: boolean }>({
  courses: [],
  plans: [],
  loaded: false,
});

/** Published courses, in catalog order. */
export const catalogCourses = computed(() => state().courses);
/** Active learning plans, shortest first. */
export const plans = computed(() => state().plans);
export const categories = computed(() => [...new Set(state().courses.map((c) => c.category))]);
export const catalogLoaded = computed(() => state().loaded);

@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly api = inject(Api);

  /** Loads the catalog; never throws, so the app still starts if the API is down. */
  async load(): Promise<void> {
    try {
      const data = await firstValueFrom(this.api.get<CatalogResponse>('/catalog'));
      state.set({
        loaded: true,
        plans: data.plans,
        courses: data.courses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          category: c.category,
          tag: c.category,
          short: c.description,
          headline: c.headline,
          intro: c.intro,
          learn: c.outcomes,
          modules: c.modules,
          journeyNote: c.journeyNote,
          image: c.imageUrl || FALLBACK_IMAGE,
          icon: c.icon === 'code' ? 'code' : 'book',
          tone: TONES.includes(c.tone as CourseTone) ? (c.tone as CourseTone) : 'blue',
          banner: c.banner,
          bannerLabel: c.bannerLabel,
          lessonCount: c.lessonCount,
        })),
      });
    } catch {
      state.update((s) => ({ ...s, loaded: true }));
    }
  }
}

/** e.g. "3, 6 or 12 months" from the active plans. */
export const durationsText = computed(() => {
  const months = plans().map((p) => p.months);
  if (!months.length) return 'Flexible durations';
  if (months.length === 1) return planLabel(months[0]);
  return `${months.slice(0, -1).join(', ')} or ${months[months.length - 1]} months`;
});

/** "3 months, 6 months or 1 year" for sentences. */
export const durationsSentence = computed(() => {
  const labels = plans().map((p) => planLabel(p.months));
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}` : (labels[0] ?? 'your own pace');
});

export const planLabel = (months: number): string => (months === 12 ? '1 year' : `${months} months`);

export const planFor = (months: number): Plan =>
  plans().find((p) => p.months === months) ?? { months, label: planLabel(months), note: '', price: 0 };

export const courseBySlug = (slug: string | null | undefined) => catalogCourses().find((c) => c.slug === slug);

export const courseByTitle = (title: string | null | undefined) =>
  catalogCourses().find((c) => c.title.toLowerCase() === (title ?? '').trim().toLowerCase());

/** Visual identity for any course; unpublished courses fall back to defaults. */
export const toneFor = (title: string): CourseTone => courseByTitle(title)?.tone ?? 'blue';

export const iconFor = (title: string): CourseIcon => courseByTitle(title)?.icon ?? 'book';

export const imageFor = (title: string): string | null => courseByTitle(title)?.image ?? null;
