import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { CatalogStore } from '../../core/catalog';
import { Toast, errorMessage } from '../../core/ui';
import { AccountSettings } from '../../shared/account-settings';

interface PlanRow {
  months: number;
  label: string;
  note: string;
  price: number;
  isActive: boolean;
}

@Component({
  selector: 'app-admin-settings',
  imports: [AccountSettings, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Settings</h1>
        <p>Manage learning plans, your admin profile and password.</p>
      </div>
    </header>

    <div class="layout">
      <section class="card card-pad">
        <div class="card-head">
          <h2>Learning plans</h2>
        </div>
        <p class="muted text-sm intro">Prices apply to new enrollments. Existing enrollments keep the amount that was paid.</p>

        @if (error(); as e) {
          <div class="form-error">{{ e }}</div>
        } @else if (!rows().length) {
          <div class="loading">Loading plans…</div>
        } @else {
          <div class="plans">
            @for (p of rows(); track p.months) {
              <form class="plan" (ngSubmit)="save(p)">
                <div class="field">
                  <label [for]="'l' + p.months">Label</label>
                  <input [id]="'l' + p.months" name="label" class="input" [disabled]="!canEdit" [(ngModel)]="p.label" />
                </div>
                <div class="field">
                  <label [for]="'n' + p.months">Note</label>
                  <input [id]="'n' + p.months" name="note" class="input" [disabled]="!canEdit" [(ngModel)]="p.note" />
                </div>
                <div class="field price">
                  <label [for]="'p' + p.months">Price (PKR)</label>
                  <input [id]="'p' + p.months" name="price" type="number" min="0" step="500" class="input" [disabled]="!canEdit" [(ngModel)]="p.price" />
                </div>
                <label class="check">
                  <input type="checkbox" name="active" [disabled]="!canEdit" [(ngModel)]="p.isActive" /> Offered
                </label>
                @if (canEdit) {
                  <button class="btn btn-outline btn-sm" type="submit" [disabled]="saving() === p.months">
                    {{ saving() === p.months ? 'Saving…' : 'Save' }}
                  </button>
                }
              </form>
            }
          </div>
        }
      </section>

      <div class="narrow">
        <app-account-settings [preferences]="false" />
      </div>
    </div>
  `,
  styles: `
    .layout {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .narrow {
      max-width: 560px;
    }
    .intro {
      margin: -6px 0 18px;
    }
    .plans {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .plan {
      display: grid;
      grid-template-columns: 1fr 1.4fr 140px auto auto;
      align-items: end;
      gap: 12px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);

      &:last-child {
        border-bottom: 0;
        padding-bottom: 0;
      }

      .field {
        margin: 0;
      }

      .check {
        padding-bottom: 10px;
      }
    }
    @media (max-width: 860px) {
      .plan {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class AdminSettings implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);
  private readonly catalog = inject(CatalogStore);

  /** Only admins may change prices; instructors can view them. */
  protected readonly canEdit = inject(Auth).role() === 'Admin';
  protected readonly rows = signal<PlanRow[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal<number | null>(null);

  ngOnInit(): void {
    this.api.get<PlanRow[]>('/admin/plans').subscribe({
      next: (rows) => this.rows.set(rows.map((r) => ({ ...r }))),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  protected save(p: PlanRow): void {
    this.saving.set(p.months);
    this.api
      .put<PlanRow>(`/admin/plans/${p.months}`, { label: p.label, note: p.note, price: Number(p.price), isActive: p.isActive })
      .subscribe({
        next: () => {
          this.saving.set(null);
          this.toast.show(`${p.label} plan saved.`);
          void this.catalog.load();
        },
        error: (err) => {
          this.saving.set(null);
          this.toast.show(errorMessage(err));
        },
      });
  }
}
