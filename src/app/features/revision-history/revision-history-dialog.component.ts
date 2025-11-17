import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-revision-history-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatListModule, MatCardModule],
  templateUrl: './revision-history-dialog.component.html',
  styleUrls: ['./revision-history-dialog.component.scss']
})
export class RevisionHistoryDialogComponent {
  // Define a minimal type for a revision change used in the template
  // This helps Angular's template type checker understand the shape of `change`.
  // Keep it permissive (optional fields) to match stored revision-history shapes.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  type?: unknown;

  constructor(
    public dialogRef: MatDialogRef<RevisionHistoryDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data?: {
      recordId?: string;
      airtableRecordId?: string;
      lastScraped?: string | Date;
      changes?: Array<{
        user?: string;
        authoredBy?: string;
        timestamp?: string | Date | number;
        createdDate?: string | Date | number;
        field?: string;
        name?: string;
        issueId?: string;
        changeType?: string;
        oldValue?: any;
        newValue?: any;
      }>;
    }
  ) {}

  close() {
    this.dialogRef.close();
  }

  getInitials(name: string): string {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 1).toUpperCase();
  }

  getTimeAgo(timestamp: string | Date | number | undefined): string {
    if (!timestamp) return 'recently';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins === 1) return '1m ago';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours === 1) return '1h ago';
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return '1d ago';
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  }
}
