import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catalogCourses, categories } from '../../core/catalog';
import { CourseCard } from '../../shared/course-card';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-courses',
  imports: [FormsModule, CourseCard, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="intro">
      <div class="container">
        <span class="eyebrow">Learn something that matters</span>
        <h1>Skills for the world you want to build.</h1>
        <p class="lead">Explore {{ total() }} practical pathways. Choose your course, then learn at your pace.</p>
        <div class="filters">
          <label class="search-box grow">
            <app-icon name="search" [size]="15" />
            <input class="input" placeholder="Search courses" aria-label="Search courses"
              [ngModel]="query()" (ngModelChange)="query.set($event)" />
          </label>
          <select class="select cat" aria-label="Category" [ngModel]="category()" (ngModelChange)="category.set($event)">
            <option value="">All categories</option>
            @for (c of categories(); track c) {
              <option [value]="c">{{ c }}</option>
            }
          </select>
        </div>
      </div>
    </section>

    <section class="section white">
      <div class="container">
        <div class="list-head">
          <h2>All courses</h2>
          <span class="muted">{{ results().length }} {{ results().length === 1 ? 'course' : 'courses' }}</span>
        </div>
        <div class="course-grid">
          @for (course of results(); track course.slug) {
            <app-course-card [course]="course" />
          } @empty {
            <div class="card empty">
              No courses match “{{ query() }}”.
              <button class="link" type="button" (click)="query.set(''); category.set('')">Clear filters</button>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section blue">
      <div class="container">
        <div class="section-head">
          <h2 class="h-sm">Not sure where to start?</h2>
          <p>Tell us what you want to create. We’ll help you find the right learning path.</p>
        </div>
        <a class="btn btn-outline btn-lg" href="mailto:hello@skilltechpro.com">Contact us <app-icon name="arrow-right" [size]="16" /></a>
      </div>
    </section>
  `,
  styles: `
    .intro {
      padding: 64px 0 56px;

      h1 {
        margin: 20px 0 18px;
        font-size: 44px;
        font-weight: 700;
        line-height: 1.15;
      }
    }
    .filters {
      display: flex;
      gap: 12px;
      margin-top: 32px;
      max-width: 760px;
    }
    .grow {
      flex: 1;
    }
    .cat {
      width: 200px;
      font-weight: 600;
    }
    .list-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 28px;

      h2 {
        font-size: 26px;
        font-weight: 600;
      }
    }
    .empty {
      grid-column: 1 / -1;
    }
    .h-sm {
      font-size: 32px !important;
    }
    @media (max-width: 640px) {
      .intro h1 {
        font-size: 32px;
      }
      .filters {
        flex-direction: column;
      }
      .cat {
        width: 100%;
      }
    }
  `,
})
export class Courses {
  protected readonly categories = categories;
  protected readonly total = computed(() => catalogCourses().length);
  protected readonly query = signal('');
  protected readonly category = signal('');

  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    return catalogCourses().filter(
      (c) =>
        (!this.category() || c.category === this.category()) &&
        (!q || [c.title, c.short, c.category, c.intro].some((t) => t.toLowerCase().includes(q))),
    );
  });
}
