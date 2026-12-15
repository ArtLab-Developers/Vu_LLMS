import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catalogCourses, durationsSentence, plans } from '../../core/catalog';
import { CourseCard } from '../../shared/course-card';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-home',
  imports: [RouterLink, CourseCard, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="eyebrow eyebrow-chip">Your next chapter starts here</span>
          <h1 class="display">Build skills.<br />Create your future.</h1>
          <p class="lead">
            Learn in-demand digital skills through practical courses. Turn your curiosity into confidence,
            one project at a time.
          </p>
          <div class="cta-row">
            <a routerLink="/courses" class="btn btn-primary btn-lg">Explore courses <app-icon name="arrow-right" [size]="16" /></a>
            <a routerLink="/" fragment="how-it-works" class="btn btn-outline btn-lg">How it works</a>
          </div>
          <p class="ticks">
            <span><app-icon name="check" [size]="13" /> Beginner friendly</span>
            <span><app-icon name="check" [size]="13" /> Flexible learning</span>
          </p>
        </div>

        <figure class="hero-media">
          <img src="images/hero.jpg" alt="A student learning web development on a laptop" />
          <figcaption>
            <app-icon name="arrow-up-right" [size]="20" />
            <span><strong>Small steps. Big possibilities.</strong>Build a portfolio, not just a course history.</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <section class="stats-strip">
      <div class="container strip">
        <div><b>{{ pad(courseCount()) }}</b><span>Career-focused courses</span></div>
        <div><b>{{ pad(planCount()) }}</b><span>Flexible learning durations</span></div>
        <div><b>100%</b><span>Practical, project-led learning</span></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Find your next skill</span>
          <h2>Made for your next move.</h2>
          <p>From your first design to your first deployed app, start where you are.</p>
        </div>
        <div class="course-grid">
          @for (course of featured(); track course.slug) {
            <app-course-card [course]="course" />
          }
        </div>
        <a routerLink="/courses" class="btn btn-outline btn-lg more">Explore all {{ courseCount() }} courses <app-icon name="arrow-right" [size]="16" /></a>
      </div>
    </section>

    <section class="section white" id="how-it-works">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">A clear path forward</span>
          <h2>From curious to capable.</h2>
          <p>A simple learning experience that keeps you moving.</p>
        </div>
        <div class="steps">
          @for (step of steps; track step.n) {
            <div class="step">
              <span class="n">{{ step.n }}</span>
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section navy">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Learning that goes further</span>
          <h2>Practical by design.<br />Built around you.</h2>
        </div>
        <div class="features">
          @for (f of features; track f.title) {
            <div>
              <h3><app-icon name="check" [size]="18" [stroke]="2.5" /> {{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section white">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Good to know</span>
          <h2>Your questions, answered.</h2>
        </div>
        <div class="faq">
          @for (q of faq; track q.q) {
            <div class="faq-item">
              <h3>{{ q.q }}</h3>
              <p>{{ q.a }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section blue">
      <div class="container">
        <div class="section-head cta">
          <h2>Your next skill starts with one step.</h2>
          <p>Explore a course. Choose your pace. Build something great.</p>
        </div>
        <a routerLink="/courses" class="btn btn-primary btn-lg">Find my course <app-icon name="arrow-right" [size]="16" /></a>
      </div>
    </section>
  `,
  styles: `
    .hero {
      padding: 72px 0 88px;
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 56px;
      align-items: center;
    }
    .hero-copy {
      .display {
        margin: 26px 0 24px;
      }
    }
    .cta-row {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 30px;
    }
    .ticks {
      display: flex;
      gap: 18px;
      margin-top: 22px;
      font-size: 13px;
      color: var(--muted);

      span {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
    }
    .hero-media {
      margin: 0;
      border-radius: var(--radius);
      overflow: hidden;
      background: var(--surface);
      border: 1px solid var(--border);
      box-shadow: var(--shadow);

      img {
        width: 100%;
        aspect-ratio: 16 / 10;
        object-fit: cover;
      }

      figcaption {
        display: flex;
        gap: 14px;
        padding: 18px 22px;
        color: var(--primary);

        span {
          display: flex;
          flex-direction: column;
          gap: 2px;
          font-size: 12px;
          color: var(--muted);
        }

        strong {
          font-size: 15px;
          color: var(--navy);
        }
      }
    }
    .stats-strip {
      background: var(--surface);
      border-block: 1px solid var(--border);
    }
    .strip {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      padding-block: 30px;

      div {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      b {
        font-size: 34px;
        font-weight: 700;
        color: var(--primary);
        letter-spacing: -0.02em;
      }

      span {
        font-size: 14px;
        color: var(--muted);
        max-width: 150px;
      }
    }
    .more {
      margin-top: 32px;
    }
    .steps {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
    }
    .step {
      padding: 28px 24px;
      border-radius: var(--radius);
      background: var(--bg);

      .n {
        font-size: 24px;
        font-weight: 600;
        color: var(--primary);
      }

      h3 {
        margin: 22px 0 10px;
        font-size: 20px;
        font-weight: 600;
      }

      p {
        color: var(--muted);
      }
    }
    .features {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 32px;

      h3 {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 18px;
        font-weight: 600;
        margin-bottom: 10px;
      }
    }
    .faq {
      max-width: 860px;
    }
    .faq-item {
      padding: 20px 0;
      border-bottom: 1px solid var(--border);

      &:first-child {
        padding-top: 0;
      }

      h3 {
        font-size: 17px;
        font-weight: 600;
        margin-bottom: 8px;
      }

      p {
        color: var(--muted);
      }
    }
    .cta {
      margin-bottom: 28px;
    }
    @media (max-width: 960px) {
      .hero-grid {
        grid-template-columns: 1fr;
        gap: 40px;
      }
    }
    @media (max-width: 700px) {
      .hero {
        padding: 40px 0 56px;
      }
      .strip,
      .steps,
      .features {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Home {
  protected readonly featured = computed(() => catalogCourses().slice(0, 3));
  protected readonly courseCount = computed(() => catalogCourses().length);
  protected readonly planCount = computed(() => plans().length);
  protected readonly pad = (n: number) => String(n).padStart(2, '0');

  protected readonly steps = [
    { n: '01', title: 'Find your fit', text: 'Explore a course that matches your goals.' },
    { n: '02', title: 'Choose your pace', text: `Pick ${durationsSentence()}.` },
    { n: '03', title: 'Learn by doing', text: 'Practice, build projects and track your progress.' },
  ];

  protected readonly features = [
    { title: 'Real-world projects', text: 'Create work you can proudly add to your portfolio.' },
    { title: 'A pace that fits', text: 'Choose a duration that works with your life.' },
    { title: 'Visible progress', text: 'Stay motivated with milestones and a clear learning path.' },
  ];

  protected readonly faq = [
    { q: 'Do I need experience?', a: 'No. Our beginner-friendly pathways start with the foundations.' },
    { q: 'How long are the courses?', a: `Choose a ${durationsSentence()} learning plan for any course.` },
    { q: 'Will I build projects?', a: 'Yes. Every course includes hands-on practice and a final project.' },
  ];
}
