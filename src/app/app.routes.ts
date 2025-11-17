import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard]
  },
  {
    path: 'cookies-setup',
    loadComponent: () => import('./features/cookie-setup/cookie-setup.component').then(m => m.CookieSetupComponent)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
