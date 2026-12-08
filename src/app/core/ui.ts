import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { CurriculumModule, Lesson } from './models';

/** One transient message at a time, shown bottom-right. */
@Injectable({ providedIn: 'root' })
export class Toast {
  readonly message = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(message: string): void {
    this.message.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(null), 3200);
  }
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Cannot reach the server. Make sure the API is running.';
    }
    const body = error.error as { message?: string; title?: string } | null;
    return body?.message ?? body?.title ?? fallback;
  }
  return fallback;
}

/** All prices are in Pakistani Rupees, e.g. "PKR 70,000". */
export const CURRENCY = 'PKR';

export const money = (value: number, decimals = 0): string =>
  `${CURRENCY} ` +
  value.toLocaleString('en-PK', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const firstName = (fullName: string | undefined | null): string =>
  (fullName ?? '').trim().split(/\s+/)[0] ?? '';

/** Lessons carry their module in SortOrder (module * 100 + position). */
export function groupModules(lessons: Lesson[], moduleTitles: string[] = []): CurriculumModule[] {
  const sorted = [...lessons].sort((a, b) => a.sortOrder - b.sortOrder);
  const map = new Map<number, Lesson[]>();
  for (const lesson of sorted) {
    const number = lesson.sortOrder >= 100 ? Math.floor(lesson.sortOrder / 100) : 1;
    map.set(number, [...(map.get(number) ?? []), lesson]);
  }
  return [...map.entries()].map(([number, items]) => ({
    number,
    title: moduleTitles[number - 1] ?? `Module ${number}`,
    lessons: items,
  }));
}

/** First lesson the student has not completed, or the last lesson when all are done. */
export const nextLesson = (lessons: Lesson[]): Lesson | undefined => {
  const sorted = [...lessons].sort((a, b) => a.sortOrder - b.sortOrder);
  return sorted.find((l) => !l.isCompleted) ?? sorted[sorted.length - 1];
};

export function downloadText(filename: string, content: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
