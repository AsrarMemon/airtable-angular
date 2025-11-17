import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

interface ValidateResponse { isValid: boolean; message?: string; }
interface SetResponse { success: boolean; message?: string; }

@Injectable({ providedIn: 'root' })
export class CookieService {
  constructor(private http: HttpClient) {}

  setCookies(payload: { userId: string; cookies?: string; email?: string; password?: string; mfaCode?: string }): Observable<SetResponse> {
    return this.http.post<SetResponse>('/api/scraping/set-cookies', payload);
  }

  validateCookies(userId: string): Observable<ValidateResponse> {
    return this.http.get<ValidateResponse>(`/api/scraping/validate-cookies?userId=${encodeURIComponent(userId)}`);
  }
}
