import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { Api } from '../../core/api';
import { courseByTitle } from '../../core/catalog';
import { Course, CourseDetail, CurriculumModule, Lesson } from '../../core/models';
import { groupModules, nextLesson } from '../../core/ui';

/** An enrolled course with its curriculum and where the student is up to. */
export interface LearningCourse {
  course: Course;
  detail: CourseDetail;
  modules: CurriculumModule[];
  next: Lesson | undefined;
  nextModule: CurriculumModule | undefined;
  completed: number;
  total: number;
  tone: string;
  icon: string;
  label: string;
  banner: string;
  image: string | null;
  lastCompletedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class StudentData {
  private readonly api = inject(Api);

  /** All enrolled courses with lesson-level detail. */
  learning(): Observable<LearningCourse[]> {
    return this.api.get<Course[]>('/my/courses').pipe(
      switchMap((courses) =>
        courses.length
          ? forkJoin(courses.map((c) => this.api.get<CourseDetail>(`/courses/${c.id}`).pipe(map((d) => this.build(c, d)))))
          : of([] as LearningCourse[]),
      ),
    );
  }

  build(course: Course, detail: CourseDetail): LearningCourse {
    const catalog = courseByTitle(course.title);
    const modules = groupModules(detail.lessons, catalog?.modules.map((m) => m.title));
    const next = nextLesson(detail.lessons);
    const completed = detail.lessons.filter((l) => l.isCompleted).length;
    return {
      course,
      detail,
      modules,
      next,
      nextModule: modules.find((m) => m.lessons.some((l) => l.id === next?.id)),
      completed,
      total: detail.lessons.length,
      tone: `tone-${catalog?.tone ?? 'blue'}`,
      icon: catalog?.icon ?? 'book',
      label: catalog?.bannerLabel ?? course.category,
      banner: catalog?.banner ?? course.description,
      image: catalog?.image ?? null,
    };
  }
}
