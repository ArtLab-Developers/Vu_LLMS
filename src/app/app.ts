import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './core/ui';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    @if (toast.message(); as message) {
      <div class="toast" role="status"><app-icon name="check-circle" [size]="18" /> {{ message }}</div>
    }
  `,
})
export class App {
  protected readonly toast = inject(Toast);
}
