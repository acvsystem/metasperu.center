import {
  Component,
  inject,
  EventEmitter,
  Input,
  Output,
  SimpleChanges,
  ViewChild,
  ChangeDetectorRef,
  OnInit,
  OnChanges,
  AfterViewInit
} from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';

import { MtMarcacionesEmployes } from './component/mt-marcaciones-employes/mt-marcaciones-employes';
import { MtViewPapeleta } from '@metasperu/component/mt-view-papeleta/mt-view-papeleta';

@Component({
  selector: 'mt-datatable',
  standalone: false,
  templateUrl: './mt-datatable.html',
  styleUrl: './mt-datatable.scss',
})
export class MtDatatable implements OnInit, OnChanges, AfterViewInit {
  @Input() dataIn: any[] = [];
  @Input() dataColumnsIn: columnsTable[] = [];
  @Input() extraColumns: string[] = [];
  @Input() isFeriado = false;
  @Input() isTableMobile = false;
  @Input() isConectedSocket = false;
  @Input() isPagenatorVisible = true;

  @Output() currentDataFilter = new EventEmitter<any[]>();
  @Output() rowSelected = new EventEmitter<any[]>();
  @Output() callback = new EventEmitter<any[]>();

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dataSource = new MatTableDataSource<any>([]);
  dataColumns: columnsTable[] = [];
  displayedColumns: string[] = [];
  filterValues: Record<string, any> = {};

  dialog = inject(MatDialog);

  constructor(private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dataIn'] && this.dataIn) {
      this.dataSource = new MatTableDataSource(this.dataIn);

      this.dataSource.paginator = this.paginator;
      this.dataSource.sort = this.sort;

      this.onParserFilterCbo();
      this.setupFilterPredicate();
    }

    if (changes['dataColumnsIn'] && this.dataColumnsIn) {
      this.dataColumns = [...this.dataColumnsIn];
      this.onParserFilterCbo();
    }

    if (changes['extraColumns'] && this.extraColumns) {
      this.displayedColumns = [...this.extraColumns];
    }

    this.cdr.detectChanges();
  }

  /**
   * Indica si la tabla tiene al menos una columna configurada para totalizar.
   */
  get hasTotalColumns(): boolean {
    return this.dataColumns.some(col => col.isTotal === true);
  }

  /**
   * Suma los valores de la columna marcada con isTotal.
   * Usa filteredData para que el total refleje los filtros activos.
   */
  getColumnTotal(col: columnsTable): number {
    if (!col.isTotal) {
      return 0;
    }

    return this.dataSource.filteredData.reduce((total: number, row: any) => {
      const value = this.getCellValue(row, col);

      if (value === null || value === undefined || value === '') {
        return total;
      }

      const numericValue = this.toNumber(value);
      return numericValue === null ? total : total + numericValue;
    }, 0);
  }

  /**
   * Obtiene el valor de una celda, incluyendo columnas cStock.
   */
  private getCellValue(row: any, col: columnsTable): unknown {
    if (col.extraProperty === 'cStock') {
      return row?.cStock?.[col.propertyValue];
    }

    return row?.[col.propertyValue];
  }

  /**
   * Convierte números o textos numéricos a number.
   * Acepta, por ejemplo, 125, 125.50 y "125.50".
   */
  private toNumber(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }

    if (typeof value !== 'string') {
      return null;
    }

    const normalizedValue = value.trim().replace(/,/g, '');

    if (!normalizedValue) {
      return null;
    }

    const numericValue = Number(normalizedValue);
    return Number.isFinite(numericValue) ? numericValue : null;
  }

  openDialog(data: any): void {
    this.dialog.open(MtMarcacionesEmployes, {
      panelClass: 'modal-mediano',
      data: {
        dataDialog: data,
        isFeriado: this.isFeriado
      }
    });
  }

  openDialogBallot(codeBallot: string): void {
    this.dialog.open(MtViewPapeleta, {
      panelClass: 'modal-grande',
      data: { codeBallot }
    });
  }

  /**
   * Configura el predicado que utiliza la tabla para aplicar filtros.
   */
  private setupFilterPredicate(): void {
    this.dataSource.filterPredicate = (data: any, filter: string): boolean => {
      const searchTerms = JSON.parse(filter);

      return Object.keys(searchTerms).every(columnKey => {
        const searchTerm = searchTerms[columnKey];

        if (!searchTerm || (Array.isArray(searchTerm) && searchTerm.length === 0)) {
          return true;
        }

        const cellValue = data[columnKey]?.toString().toLowerCase() || '';

        if (Array.isArray(searchTerm)) {
          return searchTerm.some(
            value => value.toString().toLowerCase() === cellValue
          );
        }

        return cellValue.includes(searchTerm.toString().toLowerCase());
      });
    };
  }

  /**
   * Actualiza los filtros desde los selects.
   */
  onChangeSelect(data: any[], columnDef: string): void {
    const keys = data?.map(item => item.key) || [];
    this.applyFilterTable(null, columnDef, keys);
  }

  /**
   * Aplica el filtro de texto o de selección múltiple.
   */
  applyFilterTable(
    event: any,
    columnDef: string,
    cboValue?: any[]
  ): void {
    const column = this.dataColumns.find(
      item => item.matColumnDef === columnDef
    );

    if (!column) {
      return;
    }

    const rawValue = cboValue !== undefined
      ? cboValue
      : (event?.target as HTMLInputElement)?.value ?? '';

    column.filterActive = Array.isArray(rawValue)
      ? rawValue.length > 0
      : !!rawValue;

    this.filterValues[column.propertyValue] = Array.isArray(rawValue)
      ? rawValue
      : rawValue.toString().trim().toLowerCase();

    // Restablece y vuelve a aplicar el filtro.
    this.dataSource.filter = '';
    this.dataSource.filter = JSON.stringify(this.filterValues);

    this.currentDataFilter.emit(this.dataSource.filteredData);
    this.cdr.detectChanges();
  }

  /**
   * Construye opciones únicas para las columnas con filtro tipo combo.
   */
  onParserFilterCbo(): void {
    if (!this.dataColumns || !this.dataIn) {
      return;
    }

    this.dataColumns.forEach(column => {
      if (column.isCboFilter) {
        const uniqueValues = [
          ...new Set(
            this.dataIn.map(item => item[column.propertyValue])
          )
        ];

        column.cboFilter = uniqueValues
          .filter(value => value != null)
          .sort()
          .map(value => ({
            key: value.toString().toLowerCase(),
            value: value.toString().toLowerCase()
          }));
      }
    });
  }

  onDeleteRow(row: any): void {
    const data = this.dataSource.data.filter(
      item => item.cCodigoBarra !== row.cCodigoBarra
    );

    this.dataSource.data = data;
  }

  onSelectedRow(row: any): void {
    this.rowSelected.emit(row);
  }

  onCallback(row: any, event: string): void {
    row['accion'] = event;
    this.callback.emit(row);
  }
}

export interface columnsTable {
  isSticky: boolean;
  matColumnDef: string;
  titleColumn: string;
  propertyValue: string;
  symbol?: string;
  extraProperty?: string;
  filterActive: boolean;
  isCboFilter: boolean;
  cboFilter: cbo[];
  isOnline?: boolean;
  isPipeMoney?: boolean;
  isTotal?: boolean;
}

export interface cbo {
  key: any;
  value: any;
}