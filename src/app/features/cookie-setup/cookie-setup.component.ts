import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ScrapingService } from '../../core/services/scraping.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-cookie-setup',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatToolbarModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './cookie-setup.component.html',
  styleUrls: ['./cookie-setup.component.scss']
})
export class CookieSetupComponent {
  cookieEmail = '';
  cookiePassword = '';
  mfaCode = '';
  settingCookies = false;
  mfaRequired = false;
  storedUserId = '';
  cookieValidationStatus: any = null;

  constructor(private scrapingService: ScrapingService, private snackBar: MatSnackBar, private router: Router) {
    try {
      const uid = localStorage.getItem('airtableUserId');
      if (uid) this.storedUserId = uid;
      const email = localStorage.getItem('airtableEmail');
      if (email) this.cookieEmail = email;
    } catch (_) {}
  }

  goBack() {
    this.router.navigate(['/dashboard']);
  }

  loginAndStoreCookies() {
    if (!this.cookieEmail || !this.cookiePassword) {
      this.snackBar.open('Email and password are required', 'Close', { duration: 3000 });
      return;
    }

    // If MFA is required but not provided, show error
    // if (this.mfaRequired && !this.mfaCode) {
    //   this.snackBar.open('Please enter the MFA code', 'Close', { duration: 3000 });
    //   return;
    // }

    this.settingCookies = true;
    const data: any = { email: this.cookieEmail, password: this.cookiePassword };
    if (this.mfaCode) data.mfaCode = this.mfaCode;

    this.scrapingService.login(data).subscribe({
      next: (response) => {
        if (response?.status === 'MFA_REQUIRED') {
          this.settingCookies = false;
          this.mfaRequired = true;
          this.cookieValidationStatus = { isValid: false, message: 'MFA required' };
          this.snackBar.open('MFA required — enter code and try again', 'Close', { duration: 5000 });
          return;
        }

        if (response?.status === 'SUCCESS') {
          this.settingCookies = false;
          this.mfaRequired = false; // Reset MFA flag on success
          this.mfaCode = ''; // Clear MFA code
          this.cookieValidationStatus = { isValid: true, message: 'Cookies stored' };
          this.storedUserId = response.userId || '';
          try {
            localStorage.setItem('airtableUserId', this.storedUserId);
            localStorage.setItem('airtableEmail', response.email || this.cookieEmail);
          } catch (_) {}
          this.snackBar.open('Login successful and cookies stored', 'Close', { duration: 3000 });
          return;
        }

        this.settingCookies = false;
        this.snackBar.open(response?.message || 'Login response received', 'Close', { duration: 3000 });
      },
      error: (err) => {
        console.log(err)
        debugger
        this.settingCookies = false;
        const msg = this.extractErrorMessage(err);
        this.cookieValidationStatus = { isValid: false, message: msg };
        this.snackBar.open(msg || 'Failed to login and save cookies', 'Close', { duration: 5000 });
      }
    });
  }

  private extractErrorMessage(err: any): string {
    if (!err) return 'Login failed';
    // If backend returned a plain string in `error`
    if (typeof err === 'string') return err;
    if (typeof err.error === 'string') return err.error;
     if (err.error && err.error.error && typeof err.error.error === 'string') return err.error.error;
    // Common case: { error: { message: '...' } }
    if (err.error && typeof err.error === 'object' && err.error.message) return err.error.message;
    // Fallback to top-level message
    if (err.message) return err.message;
    try {
      return JSON.stringify(err);
    } catch (_) {
      return 'Login failed';
    }
  }

  validateCookies() {
    if (!this.storedUserId) {
      this.snackBar.open('No stored user id. Please login first.', 'Close', { duration: 3000 });
      return;
    }

    this.scrapingService.validateCookies(this.storedUserId).subscribe({
      next: (res) => {
        this.cookieValidationStatus = res;
        const message = res.isValid ? 'Cookies valid' : 'Cookies invalid or expired';
        this.snackBar.open(message, 'Close', { duration: 3000 });
      },
      error: () => {
        this.snackBar.open('Error validating cookies', 'Close', { duration: 3000 });
      }
    });
  }
}
