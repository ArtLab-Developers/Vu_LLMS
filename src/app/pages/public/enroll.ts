import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { courseBySlug, planFor, plans } from '../../core/catalog';
import { Course, Enrollment } from '../../core/models';
import { errorMessage, money } from '../../core/ui';
import { Icon } from '../../shared/icon';

/**
 * Checkout for one course. Card fields are validated in the browser only and
 * are never sent to the API: the server records the plan and its price.
 */
@Component({
  selector: 'app-enroll',
  imports: [FormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './enroll.html',
  styleUrl: './enroll.scss',
})
export class Enroll implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly auth = inject(Auth);

  readonly slug = input.required<string>();
  readonly plan = input<string>();

  protected readonly course = computed(() => courseBySlug(this.slug()));
  protected readonly plans = plans;
  protected readonly selected = signal(plans().find((p) => p.months === 6)?.months ?? plans()[0]?.months ?? 6);
  protected readonly chosen = computed(() => planFor(this.selected()));
  protected readonly money = money;

  protected readonly apiCourse = signal<Course | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly touched = signal(false);

  protected readonly cardName = signal('');
  protected readonly cardNumber = signal('');
  protected readonly expiry = signal('');
  protected readonly cvc = signal('');
  protected readonly agree = signal(false);

  protected readonly cardErrors = computed(() => {
    const errors: Record<string, string> = {};
    const digits = this.cardNumber().replace(/\D/g, '');
    if (!this.cardName().trim()) errors['name'] = 'Enter the name shown on your card.';
    if (digits.length < 13 || digits.length > 19) errors['number'] = 'Enter a valid card number.';
    const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(this.expiry().trim());
    const now = new Date();
    if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1]) <= now) errors['expiry'] = 'Use a future date as MM / YY.';
    if (!/^\d{3,4}$/.test(this.cvc().trim())) errors['cvc'] = 'Enter the 3 or 4 digit code.';
    return errors;
  });

  ngOnInit(): void {
    const requested = Number(this.plan());
    if (plans().some((p) => p.months === requested)) {
      this.selected.set(requested);
    }

    const course = this.course();
    if (!course) {
      void this.router.navigate(['/courses']);
      return;
    }

    this.api.get<Course[]>('/courses').subscribe({
      next: (list) => {
        this.apiCourse.set(list.find((c) => c.title.toLowerCase() === course.title.toLowerCase()) ?? null);
        this.loading.set(false);
        if (!this.apiCourse()) {
          this.error.set('This course is not open for enrollment yet.');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected formatCard(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, 19);
    this.cardNumber.set(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
  }

  protected formatExpiry(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    this.expiry.set(digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits);
  }

  protected confirm(): void {
    this.touched.set(true);
    this.error.set(null);
    const course = this.apiCourse();
    if (!course || Object.keys(this.cardErrors()).length) {
      return;
    }
    if (!this.agree()) {
      this.error.set('Please agree to the enrollment Terms of service.');
      return;
    }

    this.busy.set(true);
    this.api.post<Enrollment>(`/courses/${course.id}/enroll`, { planMonths: this.selected() }).subscribe({
      next: (enrollment) =>
        void this.router.navigate(['/enroll', this.slug(), 'success'], { state: { enrollment } }),
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
