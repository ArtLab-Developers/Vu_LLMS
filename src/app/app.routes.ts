import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth.guard';
import { AuthLayout } from './layout/auth-layout';
import { PortalShell } from './layout/portal-shell';
import { PublicLayout } from './layout/public-layout';

export const routes: Routes = [
  // Public website
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', title: 'Skill Tech Pro · Build skills. Create your future.', loadComponent: () => import('./pages/public/home').then((m) => m.Home) },
      { path: 'courses', title: 'Courses · Skill Tech Pro', loadComponent: () => import('./pages/public/courses').then((m) => m.Courses) },
      { path: 'courses/:slug', loadComponent: () => import('./pages/public/course-page').then((m) => m.CoursePage) },
      { path: 'about', title: 'About us · Skill Tech Pro', loadComponent: () => import('./pages/public/about').then((m) => m.About) },
      { path: 'privacy', title: 'Privacy policy · Skill Tech Pro', data: { doc: 'privacy' }, loadComponent: () => import('./pages/public/legal').then((m) => m.Legal) },
      { path: 'terms', title: 'Terms of service · Skill Tech Pro', data: { doc: 'terms' }, loadComponent: () => import('./pages/public/legal').then((m) => m.Legal) },
    ],
  },

  // Sign in, account creation and checkout
  {
    path: '',
    component: AuthLayout,
    children: [
      { path: 'sign-in', title: 'Sign in · Skill Tech Pro', canActivate: [guestGuard], loadComponent: () => import('./pages/public/sign-in').then((m) => m.SignIn) },
      { path: 'create-account', title: 'Create account · Skill Tech Pro', canActivate: [guestGuard], loadComponent: () => import('./pages/public/create-account').then((m) => m.CreateAccount) },
      { path: 'enroll/:slug', title: 'Enrollment · Skill Tech Pro', canActivate: [roleGuard('Student')], loadComponent: () => import('./pages/public/enroll').then((m) => m.Enroll) },
      { path: 'enroll/:slug/success', title: 'You’re enrolled · Skill Tech Pro', canActivate: [roleGuard('Student')], loadComponent: () => import('./pages/public/enroll-success').then((m) => m.EnrollSuccess) },
    ],
  },

  // Student panel
  {
    path: 'student',
    component: PortalShell,
    canActivate: [authGuard, roleGuard('Student')],
    data: { portal: 'student' },
    children: [
      { path: '', title: 'Overview · Student panel', loadComponent: () => import('./pages/student/overview').then((m) => m.StudentOverviewPage) },
      { path: 'learning', title: 'My learning · Student panel', loadComponent: () => import('./pages/student/learning').then((m) => m.MyLearning) },
      { path: 'learn/:courseId', loadComponent: () => import('./pages/student/lesson-player').then((m) => m.LessonPlayer) },
      { path: 'learn/:courseId/:lessonId', loadComponent: () => import('./pages/student/lesson-player').then((m) => m.LessonPlayer) },
      { path: 'certificates', title: 'Certificates · Student panel', data: { tab: 'certificates' }, loadComponent: () => import('./pages/student/achievements').then((m) => m.Achievements) },
      { path: 'settings', title: 'Settings · Student panel', data: { tab: 'settings' }, loadComponent: () => import('./pages/student/achievements').then((m) => m.Achievements) },
      { path: 'payments', title: 'Payments · Student panel', loadComponent: () => import('./pages/student/payments').then((m) => m.Payments) },
    ],
  },

  // Admin panel
  {
    path: 'admin',
    component: PortalShell,
    canActivate: [authGuard, roleGuard('Admin', 'Instructor')],
    data: { portal: 'admin' },
    children: [
      { path: '', title: 'Overview · Admin panel', loadComponent: () => import('./pages/admin/overview').then((m) => m.AdminOverviewPage) },
      { path: 'courses', title: 'Course management · Admin panel', loadComponent: () => import('./pages/admin/courses').then((m) => m.CourseManagement) },
      { path: 'students', title: 'Students & enrollments · Admin panel', loadComponent: () => import('./pages/admin/students').then((m) => m.Students) },
      { path: 'enrollments', title: 'Enrollments · Admin panel', loadComponent: () => import('./pages/admin/enrollments').then((m) => m.Enrollments) },
      { path: 'reports', title: 'Reports · Admin panel', loadComponent: () => import('./pages/admin/reports').then((m) => m.Reports) },
      { path: 'settings', title: 'Settings · Admin panel', loadComponent: () => import('./pages/admin/settings').then((m) => m.AdminSettings) },
    ],
  },

  // Old URLs from the previous portal
  { path: 'login', redirectTo: 'sign-in' },
  { path: 'dashboard', redirectTo: 'student' },
  { path: '**', redirectTo: '' },
];
