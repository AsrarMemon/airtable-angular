import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { RevisionHistoryDialogComponent } from '../revision-history/revision-history-dialog.component';
import { FormsModule } from '@angular/forms';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ModuleRegistry } from 'ag-grid-community';
import { AllCommunityModule } from 'ag-grid-community';
import { AuthService } from '../../core/services/auth.service';
import { AirtableService } from '../../core/services/airtable.service';
import { ScrapingService } from '../../core/services/scraping.service';
import { AirtableBase, AirtableTable, AirtableRecord } from '../../core/models/airtable.model';

// Register AG Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
  MatDialogModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    AgGridAngular,
    RevisionHistoryDialogComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  // component state
  loading = false;
  loadingBases = false;
  loadingMore = false;
  syncing = false;
  scraping = false;
  scrapingProgress: any = null;
  // cookie panel moved to its own route/component

  bases: AirtableBase[] = [];
  tables: AirtableTable[] = [];
  records: any[] = [];
  gridData: any[] = [];
  columnDefs: ColDef[] = [];
  defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 100
  };
  offset?: string;
  hasMore = false;

  selectedBase?: AirtableBase | null = null;
  selectedTable?: AirtableTable | null = null;

  // cookie/login state
  storedUserId = '';
  storedEmail = '';
  cookieEmail = '';
  cookiePassword = '';
  mfaCode = '';
  mfaRequired = false;
  settingCookies = false;
  cookieValidationStatus: any = null;

  organizations: any[] = [];
  selectedEnterpriseId?: string = undefined;

  constructor(
    private router: Router,
    private authService: AuthService,
    private airtableService: AirtableService,
    private scrapingService: ScrapingService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    // restore stored user id/email
    try {
      const uid = localStorage.getItem('airtableUserId');
      if (uid) this.storedUserId = uid;
      const email = localStorage.getItem('airtableEmail');
      if (email) this.storedEmail = email;
    } catch (_) {}

    // load bases to populate select
    this.loadingBases = true;
    this.airtableService.getBases().subscribe({
      next: (res) => {
        this.bases = Array.isArray(res) ? res : (res.bases || []);
        this.loadingBases = false;
      },
      error: () => {
        this.loadingBases = false;
      }
    });

    if (this.storedUserId) {
      this.loadEnterprises();
      // Auto-validate cookies on component mount
      this.validateStoredCookies();
    }
  }

  validateStoredCookies() {
    if (!this.storedUserId) return;

    this.scrapingService.validateCookies(this.storedUserId).subscribe({
      next: (res) => {
        this.cookieValidationStatus = res;
        // if (!res.isValid) {
        //   this.snackBar.open('Your Airtable cookies have expired. Please re-login.', 'Go to Setup', {
        //     duration: 8000
        //   }).onAction().subscribe(() => {
        //     this.router.navigate(['/cookie-setup']);
        //   });
        // }
      },
      error: () => {
        // Silent fail - don't interrupt user experience
      }
    });
  }

  refreshBases() {
    this.loadingBases = true;
    this.airtableService.getBases().subscribe({
      next: (res) => {
        this.bases = Array.isArray(res) ? res : (res.bases || []);
        this.loadingBases = false;
        this.snackBar.open('Bases refreshed', 'Close', { duration: 2000 });
      },
      error: (err) => {
        console.error('Error refreshing bases', err);
        this.loadingBases = false;
        this.snackBar.open('Failed to refresh bases', 'Close', { duration: 3000 });
      }
    });
  }

  // (note: the existing methods in this file remain unchanged)
  loadTables(baseId: string) {
    this.loading = true;
    this.airtableService.getTables(baseId).subscribe({
      next: (response) => {
        this.tables = response.tables;
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading tables:', error);
        this.snackBar.open('Error loading tables', 'Close', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  onBaseChange() {
    // Called when the selected base changes in the template
    if (!this.selectedBase) {
      this.tables = [];
      this.selectedTable = null;
      return;
    }

    // Reset table/records state and load tables for the base
    this.selectedTable = null;
    this.records = [];
    this.gridData = [];
    this.columnDefs = [];
    this.offset = undefined;
    this.loadTables(this.selectedBase.id);
  }

  onTableChange() {
    console.log('=== TABLE CHANGED ===');
    console.log('Selected Base:', this.selectedBase);
    console.log('Selected Table:', this.selectedTable);
    
    if (this.selectedBase && this.selectedTable) {
      this.records = [];
      this.gridData = [];
      this.columnDefs = [];
      this.offset = undefined;
      // If the user selected the special "Users" table, call the dedicated API
      if (this.selectedTable.name && this.selectedTable.name.toLowerCase() === 'users') {
        this.loading = true;
        this.airtableService.getUsers().subscribe({
          next: (response) => {
            // response may be { users: [...] } or an array directly
            const users = Array.isArray(response) ? response : (response.users || response);
            this.records = users || [];
            this.offset = undefined;
            this.updateGrid();
            this.loading = false;
          },
          error: (error) => {
            console.error('Error loading users via API:', error);
            this.snackBar.open('Error loading users', 'Close', { duration: 3000 });
            this.loading = false;
          }
        });
        return;
      }

      this.loadRecords(this.selectedBase.id, this.selectedTable.id);
    }
  }

  loadRecords(baseId: string, tableId: string, offset?: string) {
    console.log('=== LOAD RECORDS CALLED ===');
    console.log('Base ID:', baseId);
    console.log('Table ID:', tableId);
    console.log('Offset:', offset);
    
    this.loading = !offset;
    this.loadingMore = !!offset;
    
    this.airtableService.getRecords(baseId, tableId, offset).subscribe({
      next: (response) => {
        console.log('=== RECORDS RESPONSE ===');
        console.log('Raw response:', response);
        console.log('Number of records:', response.records?.length);
        console.log('First record sample:', response.records?.[0]);
        
        this.records = offset ? [...this.records, ...response.records] : response.records;
        this.offset = response.offset;
        this.hasMore = response.hasMore;
        
        console.log('Total records after merge:', this.records.length);
        
        this.updateGrid();
        this.loading = false;
        this.loadingMore = false;

        // Auto-load all remaining records recursively
        if (this.hasMore && this.offset) {
          console.log('Auto-loading more records...');
          this.loadRecords(baseId, tableId, this.offset);
        } else {
          console.log('All records loaded. Total:', this.records.length);
        }
      },
      error: (error) => {
        console.error('=== ERROR LOADING RECORDS ===');
        console.error('Error:', error);
        this.snackBar.open('Error loading records', 'Close', { duration: 3000 });
        this.loading = false;
        this.loadingMore = false;
      }
    });
  }

  loadMore() {
    if (this.selectedBase && this.selectedTable && this.offset) {
      this.loadRecords(this.selectedBase.id, this.selectedTable.id, this.offset);
    }
  }

  onRowClicked(event: any) {
    const record = event?.data;
    if (!record || !record.id) return;
    const recordId = record.id;

    // Fetch revision history from backend (stored in Mongo) and open dialog
    this.scrapingService.getRevisionHistory(recordId).subscribe({
      next: (res) => {
        this.dialog.open(RevisionHistoryDialogComponent, {
          width: '900px',
          data: res
        });
      },
      error: (err) => {
        console.error('Error fetching revision history', err);
        this.snackBar.open('Failed to load revision history', 'Close', { duration: 3000 });
      }
    });
  }

  updateGrid() {
    console.log('=== UPDATE GRID CALLED ===');
    console.log('Records count:', this.records.length);
    
    if (this.records.length === 0) {
      console.log('No records to display - clearing grid');
      this.gridData = [];
      this.columnDefs = [];
      return;
    }

    console.log('Full records data:', JSON.stringify(this.records, null, 2));

    // Extract all unique field names
    const fieldNames = new Set<string>();
    this.records.forEach(record => {
      if (record.fields) {
        Object.keys(record.fields).forEach(key => fieldNames.add(key));
      }
    });

    console.log('Unique field names:', Array.from(fieldNames));

    // Create column definitions with custom renderers
    this.columnDefs = [
      { 
        field: 'id', 
        headerName: 'ID', 
        width: 180,
        pinned: 'left' as const
      },
      // Special handling for common fields
      ...(fieldNames.has('User Name') ? [{
        field: 'User Name',
        headerName: 'User Name',
        width: 200,
        pinned: 'left' as const
      }] : []),
      ...(fieldNames.has('Profile Photo') ? [{
        field: 'Profile Photo',
        headerName: 'Profile Photo',
        width: 120,
        cellRenderer: (params: any) => {
          if (params.value && Array.isArray(params.value) && params.value[0]?.url) {
            return `<img src="${params.value[0].url}" style="width: 40px; height: 40px; border-radius: 4px; object-fit: cover;" />`;
          }
          return '';
        }
      }] : []),
      ...(fieldNames.has('Role') ? [{
        field: 'Role',
        headerName: 'Role',
        width: 150,
        cellRenderer: (params: any) => {
          if (!params.value) return '';
          const role = params.value;
          let color = '#e3f2fd'; // default blue
          let textColor = '#1976d2';
          
          if (role === 'Owner') {
            color = '#e3f2fd';
            textColor = '#1976d2';
          } else if (role === 'Admin') {
            color = '#c8e6c9';
            textColor = '#388e3c';
          } else if (role === 'Collaborator') {
            color = '#b3e5fc';
            textColor = '#0277bd';
          } else if (role === 'Read Only') {
            color = '#fff9c4';
            textColor = '#f57f17';
          } else {
            color = '#ffe0b2';
            textColor = '#e65100';
          }
          
          return `<span style="background-color: ${color}; color: ${textColor}; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 500;">${role}</span>`;
        }
      }] : []),
      ...(fieldNames.has('Status') ? [{
        field: 'Status',
        headerName: 'Status',
        width: 130,
        cellRenderer: (params: any) => {
          if (!params.value) return '';
          const status = params.value;
          let color = '#e3f2fd';
          let textColor = '#1976d2';
          
          if (status === 'Active') {
            color = '#e3f2fd';
            textColor = '#1976d2';
          } else if (status === 'Pending') {
            color = '#c8e6c9';
            textColor = '#388e3c';
          } else if (status === 'Inactive') {
            color = '#f5f5f5';
            textColor = '#616161';
          } else if (status === 'In Progress') {
            color = '#fff9c4';
            textColor = '#f57f17';
          } else if (status === 'Blocked') {
            color = '#ffcdd2';
            textColor = '#c62828';
          } else if (status === 'In Review') {
            color = '#e1bee7';
            textColor = '#7b1fa2';
          }
          
          return `<span style="background-color: ${color}; color: ${textColor}; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 500;">${status}</span>`;
        }
      }] : []),
      // Add remaining fields
      ...Array.from(fieldNames)
        .filter(field => !['User Name', 'Profile Photo', 'Role', 'Status'].includes(field))
        .map(field => ({
          field: field,
          headerName: field,
          width: 180,
          cellRenderer: (params: any) => {
            const value = params.value;
            
            // Handle arrays
            if (Array.isArray(value)) {
              // Check if it's an image array
              if (value[0]?.url && value[0]?.thumbnails) {
                return `<img src="${value[0].thumbnails.small.url}" style="width: 30px; height: 30px; border-radius: 4px; object-fit: cover;" />`;
              }
              // Regular array
              return value.join(', ');
            }
            
            // Handle objects
            if (typeof value === 'object' && value !== null) {
              if (value.value !== undefined) {
                return value.value;
              }
              return JSON.stringify(value);
            }
            
            // Handle dates
            if (field.includes('Date') || field.includes('Login') || field.includes('Time')) {
              if (value) {
                const date = new Date(value);
                if (!isNaN(date.getTime())) {
                  return date.toLocaleDateString();
                }
              }
            }
            
            return value || '';
          }
        })),
      { 
        field: 'createdTime', 
        headerName: 'Created', 
        width: 150,
        valueFormatter: (params: any) => {
          if (params.value) {
            return new Date(params.value).toLocaleDateString();
          }
          return '';
        }
      }
    ];

    // Create grid data
    this.gridData = this.records.map(record => ({
      id: record.id,
      ...record.fields,
      createdTime: record.createdTime
    }));

    console.log('=== GRID SETUP COMPLETE ===');
    console.log('Grid data rows:', this.gridData.length);
    console.log('Grid data sample:', this.gridData[0]);
    console.log('Column definitions count:', this.columnDefs.length);
    console.log('Column definitions:', this.columnDefs);
  }

  syncData() {
    if (!this.selectedBase || !this.selectedTable) return;

    this.syncing = true;
    this.airtableService.syncData(this.selectedBase.id, this.selectedTable.id).subscribe({
      next: (response) => {
        this.snackBar.open(`Successfully synced ${response.totalRecords} records to MongoDB`, 'Close', {
          duration: 3000
        });
        this.syncing = false;
      },
      error: (error) => {
        console.error('Sync error:', error);
        this.snackBar.open('Error syncing data', 'Close', { duration: 3000 });
        this.syncing = false;
      }
    });
  }

  fetchOrgUsers(enterpriseId?: string) {
    // If enterpriseId not provided, prompt for it
    let id = enterpriseId;
    if (!id) {
      id = window.prompt('Enter enterpriseAccountId to fetch users for:') || undefined;
    }
    if (!id) {
      this.snackBar.open('Enterprise Account ID is required', 'Close', { duration: 3000 });
      return;
    }

    this.loading = true;
    this.airtableService.getOrgUsers(id).subscribe({
      next: (response) => {
        const users = Array.isArray(response) ? response : (response.users || response.users || []);
        // Normalize to records shape expected by updateGrid
        this.records = users.map((u: any) => ({ id: u.userId || u.id, fields: { Name: u.name || u.fullName || '', Email: u.email || u.primaryEmail || '' , Role: u.role || '' }, createdTime: u.createdTime || null }));
        this.updateGrid();
        this.loading = false;
        this.snackBar.open(`Fetched ${this.records.length} org users`, 'Close', { duration: 3000 });
      },
      error: (error) => {
        console.error('Error fetching org users:', error);
        this.snackBar.open('Failed to fetch organization users', 'Close', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  goToCookies() {
    // navigate to the dedicated cookie setup component
    this.router.navigate(['/cookies-setup']);
  }

  // Removed manual paste flow; using login-only

  // cookie management moved to dedicated component; methods removed from dashboard

  // Load all enterprise accounts available to this token
  loadEnterprises() {
    this.airtableService.getEnterprises().subscribe({
      next: (response) => {
        const orgs = Array.isArray(response) ? response : (response.organizations || []);
        this.organizations = orgs;
        if (this.organizations.length > 0) {
          this.selectedEnterpriseId = this.organizations[0].id || this.organizations[0].enterpriseAccountId || undefined;
          if (this.selectedEnterpriseId) {
            this.fetchOrgUsers(this.selectedEnterpriseId);
          }
        }
      },
      error: (error) => {
        console.error('Error loading enterprises:', error);
      }
    });
  }

  startBulkScraping() {
    if (!this.selectedBase || !this.selectedTable || !this.storedUserId) {
      this.snackBar.open('Please select base, table and set cookies first', 'Close', { duration: 3000 });
      return;
    }

    this.scraping = true;
    this.scrapingProgress = null;

    this.scrapingService.bulkFetchRevisionHistory({
      baseId: this.selectedBase.id,
      tableId: this.selectedTable.id,
  userId: this.storedUserId,
      limit: 200
    }).subscribe({
      next: (response) => {
        this.scrapingProgress = response.results;
        this.snackBar.open(`Scraping completed! Successful: ${response.results.successful}`, 'Close', { duration: 5000 });
        this.scraping = false;
      },
      error: (error) => {
        this.snackBar.open('Scraping failed: ' + (error.error?.message || 'Unknown error'), 'Close', { duration: 5000 });
        this.scraping = false;
      }
    });
  }

  logout() {
    this.authService.logout().subscribe({
      next: () => {
        this.router.navigate(['/']);
      },
      error: (error) => {
        console.error('Logout error:', error);
        this.router.navigate(['/']);
      }
    });
  }
}
