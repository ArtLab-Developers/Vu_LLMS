import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogCourse, durationsText } from '../core/catalog';
import { Icon } from './icon';

@Component({
  selector: 'app-course-card',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="card course" [routerLink]="['/courses', course().slug]">
      <div class="media"><img [src]="course().image" [alt]="course().title + ' course artwork'" loading="lazy" /></div>
      <span class="badge">{{ course().tag }}</span>
      <h3>{{ course().title }}</h3>
      <p class="desc">{{ course().short }}</p>
      <p class="meta">
        <app-icon name="clock" [size]="13" /> {{ durations() }} <span class="sep">•</span> Beginner friendly
      </p>
      <div class="foot">
        <span>Project-based learning</span>
        <span class="link">View details <app-icon name="arrow-right" [size]="14" /></span>
      </div>
    </a>
  `,
  styles: `
    .course {
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 14px 14px 18px;
      transition:
        box-shadow 0.2s,
        transform 0.2s;

      &:hover {
        box-shadow: var(--shadow);
        transform: translateY(-2px);
      }
    }
    .media {
      aspect-ratio: 16 / 9;
      margin-bottom: 18px;
      border-radius: var(--radius);
      overflow: hidden;
      background: var(--bg);

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
    .badge {
      align-self: flex-start;
    }
    h3 {
      margin: 16px 0 12px;
      font-size: 19px;
      font-weight: 600;
    }
    .desc {
      flex: 1;
      color: var(--muted);
      font-size: 14px;
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 22px 0 16px;
      font-size: 12px;
      color: var(--muted);
    }
    .sep {
      margin: 0 6px;
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);

      .link {
        font-size: 13px;
      }
    }
  `,
})
export class CourseCard {
  readonly course = input.required<CatalogCourse>();
  protected readonly durations = durationsText;
}
