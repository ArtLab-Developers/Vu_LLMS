import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth, homeFor } from './auth';
import { Role } from './models';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
};

export const roleGuard =
  (...allowedRoles: Role[]): CanActivateFn =>
  (_route, state) => {
    const auth = inject(Auth);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
    }

    const role = auth.role();
    if (role && allowedRoles.includes(role)) {
      return true;
    }

    return router.createUrlTree([homeFor(role)]);
  };

/** Signed-in users skip the sign-in / create-account pages. */
export const guestGuard: CanActivateFn = (route) => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (!auth.isLoggedIn()) {
    return true;
  }
  const next = route.queryParamMap.get('next');
  return router.parseUrl(next && next.startsWith('/') ? next : homeFor(auth.role()));
};
