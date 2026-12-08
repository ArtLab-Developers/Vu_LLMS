import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-about',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section intro">
      <div class="container">
        <span class="eyebrow">About Skill Tech Pro</span>
        <h1 class="display">A practical education.<br />A world of possibilities.</h1>
        <p class="lead">We help curious people turn digital ambition into real-world ability.</p>
      </div>
    </section>

    <section class="section white">
      <div class="container story">
        <div>
          <h2>Skills that open doors.</h2>
          <p class="strong big">Technology moves fast. Learning should help you move forward with it.</p>
          <p class="lead">
            Skill Tech Pro is a digital learning platform focused on practical, accessible education. Our courses
            connect clear foundations with meaningful projects, so you can apply what you learn from day one.
          </p>
        </div>
        <img src="images/hero.jpg" alt="A learner building a website at her desk" />
      </div>
    </section>

    <section class="section">
      <div class="container pillars">
        <div class="card pillar">
          <span class="eyebrow">Our mission</span>
          <h3>Make digital skills accessible.</h3>
          <p>Give learners a clear, flexible path to practical skills they can use with confidence.</p>
        </div>
        <div class="card pillar">
          <span class="eyebrow">Our vision</span>
          <h3>Opportunity through learning.</h3>
          <p>A future where anyone with curiosity can build the skills to create, contribute and grow.</p>
        </div>
      </div>
    </section>

    <section class="section white">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Our approach</span>
          <h2>Learning with purpose.</h2>
          <p>Everything we build starts with the learner.</p>
        </div>
        <div class="approach">
          @for (a of approach; track a.title) {
            <div class="item">
              <h3><app-icon name="check" [size]="18" [stroke]="2.5" /> {{ a.title }}</h3>
              <p>{{ a.text }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="section blue">
      <div class="container">
        <div class="section-head"><h2>Let’s build your next chapter.</h2></div>
        <a routerLink="/courses" class="btn btn-primary btn-lg">Explore courses <app-icon name="arrow-right" [size]="16" /></a>
      </div>
    </section>
  `,
  styles: `
    .intro {
      padding-bottom: 72px;

      .display {
        margin: 22px 0 22px;
      }
    }
    .story {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 56px;
      align-items: center;

      h2 {
        font-size: 40px;
        font-weight: 700;
        margin-bottom: 20px;
      }

      .big {
        font-size: 19px;
        margin-bottom: 16px;
      }

      img {
        width: 100%;
        aspect-ratio: 4 / 3;
        object-fit: cover;
        border-radius: var(--radius);
      }
    }
    .pillars {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
    .pillar {
      padding: 32px 28px;

      h3 {
        margin: 16px 0 12px;
        font-size: 28px;
        font-weight: 700;
      }

      p {
        color: var(--muted);
        font-size: 15px;
      }
    }
    .approach {
      max-width: 860px;
    }
    .item {
      padding: 20px 0;
      border-bottom: 1px solid var(--border);

      h3 {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 20px;
        font-weight: 600;
        margin-bottom: 8px;
      }

      p {
        color: var(--muted);
        padding-left: 28px;
      }
    }
    @media (max-width: 860px) {
      .story,
      .pillars {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class About {
  protected readonly approach = [
    { title: 'Practical, not passive', text: 'Learn by building real projects and solving meaningful problems.' },
    { title: 'Flexible by default', text: 'Choose a duration that matches your goals and your schedule.' },
    { title: 'Progress you can see', text: 'Keep your learning organized with lessons, milestones and certificates.' },
  ];
}
