import { Component, Input, OnInit, OnDestroy } from '@angular/core';
import { Subject, takeUntil, finalize } from 'rxjs';
import { SocketService } from '@metasperu/services/socket.service';
import { StoreService } from '@metasperu/services/store.service';
import { ExportExcelService } from '@metasperu/services/exportExcel.service';
export type NotificationType = 'success' | 'warning' | 'danger';

interface Tienda {
  id: number;
  serie: string;
  nombre: string;
  marca: string;
  tipo_tienda: string;
  estado: string;
}

interface RespuestaGWP {
  serie?: string;
  enviar_a?: string;
  data?: any[];
  error?: string;
}

export interface tableColumns {
  isSticky: boolean;
  matColumnDef: string;
  titleColumn: string;
  extraProperty?: string;
  symbol?: string;
  propertyValue: string;
  filterActive: boolean;
  isCboFilter: boolean;
  cboFilter: Array<any>;
}

function getFechaHoyLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'mt-informe-gwp',
  standalone: false,
  templateUrl: './mt-informe-gwp.html',
  styleUrl: './mt-informe-gwp.scss',
})
export class MtInformeGwp implements OnInit, OnDestroy {
  @Input() tiendas: Tienda[] = [];
  typeNotification: NotificationType = 'success';
  fechaDesde: string = getFechaHoyLocal();
  fechaHasta: string = getFechaHoyLocal();
  loading = false;
  isNotification = false;
  errorMsg: string = '';
  filtroSerie = '';
  dataTable: any[] = [];
  tiendaVS: any[] = [];
  titleLoader = 'Cargando Reportes GWP...';
  columnsData: tableColumns[] = [
    { isSticky: false, matColumnDef: 'fecha', titleColumn: 'Fecha', propertyValue: 'Fecha', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'hora', titleColumn: 'Hora', symbol: '', propertyValue: 'Hora', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'cliente', titleColumn: 'Cliente', symbol: '', propertyValue: 'NombreCliente', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'doc_cliente', titleColumn: 'Doc.Cliente', symbol: '', propertyValue: 'NIF20', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'serie_icg', titleColumn: 'Serie ICG', symbol: '', propertyValue: 'NumSerieFac', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'num_doc_icg', titleColumn: 'Num.Doc.ICG', symbol: '', propertyValue: 'NumFac', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'referencia', titleColumn: 'Referencia', symbol: '', propertyValue: 'Referencia', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'descripcion', titleColumn: 'Descripción', symbol: '', propertyValue: 'Descripcion', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'unidades', titleColumn: 'Unidades', symbol: '', propertyValue: 'Unidades', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'id_promo', titleColumn: 'ID Promo', symbol: '', propertyValue: 'IdPromocion', filterActive: false, isCboFilter: false, cboFilter: [] },
    { isSticky: false, matColumnDef: 'promo', titleColumn: 'Promo', symbol: '', propertyValue: 'DescripcionGWP', filterActive: false, isCboFilter: false, cboFilter: [] }
  ];

  columnsTable = [...this.columnsData];
  displayedColumnsTable = this.columnsTable.map((col) => col.matColumnDef);

  private destroy$ = new Subject<void>();
  private loadingTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private socketService: SocketService,
    private storeService: StoreService,
    private exportExcelService: ExportExcelService
  ) { }

  ngOnInit(): void {
    this.escucharRespuestas();
    this.tiendaVS = this.tiendasSerieH.map((t) => ({ serie: t.serie }));
  }

  ngOnDestroy(): void {
    this.clearLoadingTimeout();
    this.destroy$.next();
    this.destroy$.complete();
  }

  get tiendasSerieH(): Tienda[] {
    return (this.tiendas ?? []).filter((t) =>
      t.serie?.trim().toUpperCase().startsWith('H')
    );
  }

  // ===================== SOCKET =====================
  escucharRespuestas(): void {
    this.socketService.onInformeGWP((respuesta: RespuestaGWP) => {
      if (!respuesta) return;

      if (respuesta.error) {
        console.error(`Error GWP en tienda ${respuesta.serie ?? ''}:`, respuesta.error);
        this.errorMsg = respuesta.error;
        this.loading = false;
        this.clearLoadingTimeout();
        return;
      }

      const filas = Array.isArray(respuesta.data) ? respuesta.data : [];

      if (this.filtroSerie) {
        // Si consultaste una serie específica, reemplaza la tabla
        this.dataTable = filas;
      } else if (respuesta.serie) {
        // Si llegan respuestas por tienda en consulta general, reemplaza filas de esa serie y agrega las nuevas
        const sinSerieAnterior = this.dataTable.filter((item) => item.Serie !== respuesta.serie);
        this.dataTable = [...sinSerieAnterior, ...filas];
      } else {
        this.dataTable = filas;
      }

      this.errorMsg = '';
      this.loading = false;
      this.clearLoadingTimeout();
    });
  }

  // ===================== TIENDAS =====================
  getNombreTienda(serie: string): string {
    const tienda = this.tiendas.find((t) => t.serie === serie);
    return tienda ? tienda.nombre : serie;
  }

  getMarcaTienda(serie: string): string {
    const tienda = this.tiendas.find((t) => t.serie === serie);
    return tienda ? tienda.marca : '';
  }

  // ===================== HTTP =====================
  solicitarReporte(): void {

    this.loading = true;
    this.errorMsg = '';

    if (!this.filtroSerie.length) {
      this.typeNotification = 'warning';
      this.errorMsg = 'Debe seleccionar una tienda para generar el reporte.';
      this.loading = false;
      return;
    }

    this.dataTable = [];
    this.clearLoadingTimeout();

    const queryParams = {
      socket_id: this.socketService.socketID,
      fecha_desde: this.fechaDesde,
      fecha_hasta: this.fechaHasta,
      serie: this.filtroSerie
    };

    this.storeService
      .getInformeGWP(queryParams)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          // Si el HTTP falla o completa sin socket, no dejes el timeout colgado si ya hubo error
        })
      )
      .subscribe({
        next: (res) => {
          console.log('Solicitud GWP enviada correctamente:', res);
        },
        error: (err) => {
          console.error('Error al solicitar el informe GWP:', err);
          this.errorMsg = 'No se pudo enviar la solicitud del informe.';
          this.loading = false;
          this.clearLoadingTimeout();
        },
      });

    // Seguro para liberar el estado de carga si alguna tienda no responde
    this.loadingTimeout = setTimeout(() => {
      this.loading = false;
    }, 25000);
  }

  private clearLoadingTimeout(): void {
    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
      this.loadingTimeout = null;
    }
  }

  cerrarNotificacion() {
    // Aquí es donde realmente desaparece del DOM
    this.errorMsg = '';
  }


  async exportarExcel(): Promise<void> {
    const filasActuales = this.dataTable; // o this.dataSource.filteredData

    await this.exportExcelService.exportarTablaExcel({
      tituloReporte: `Informe GWP (${this.fechaDesde} al ${this.fechaHasta})`,
      nombreArchivo: 'informe_gwp',
      columnas: this.columnsTable,
      filas: filasActuales,
      incluirTotalNum: false, // Pon true si quieres sumar columnas numéricas al final
    });
  }
}