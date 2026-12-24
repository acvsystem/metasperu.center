import { Component, Input, SimpleChanges, OnInit } from '@angular/core';
import { SocketService } from '@metasperu/services/socket.service';
import { StoreService } from '@metasperu/services/store.service';

interface FilaInformeGeneral {
  Serie: string;
  Nombre: string;
  TotalSoles: number;
  TotalDolares: number;
  TotalTickets: number;
  TotalUnidades: number;
  TipoCambio: number;
}

interface MetricaTiendaSocket {
  Serie?: string;
  TotalSoles?: number;
  TotalDolares?: number;
  TotalTickets?: number;
  TotalUnidades?: number;
  TipoCambio?: number;
}

interface RespuestaTienda {
  serie: string;
  enviar_a: string;
  data: MetricaTiendaSocket[];
  error?: string;
}

interface Tienda {
  id: number;
  serie: string;
  nombre: string;
  marca: string;
  tipo_tienda: string;
  estado: string;
}

@Component({
  selector: 'mt-informe-general',
  standalone: false,
  templateUrl: './mt-informe-general.html',
  styleUrl: './mt-informe-general.scss',
})
export class MtInformeGeneral implements OnInit {
  @Input() tiendas: Tienda[] = [];
  seriesRecibidas: string[] = [];
  seriesFiltradas: string[] = [];
  fechaDesde: string = new Date().toISOString().substring(0, 10);
  fechaHasta: string = new Date().toISOString().substring(0, 10);
  loading = false;
  // Filtros
  filtroTexto = '';
  filtroMarca = '';
  filtroSerie = '';
  marcasDisponibles: string[] = [];
  dataTable: FilaInformeGeneral[] = [];
  columnsData: tableColumns[] = [
    { isSticky: false, matColumnDef: 'tienda', titleColumn: 'Tienda', propertyValue: 'Nombre', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: false },
    { isSticky: false, matColumnDef: 'venta_soles', titleColumn: 'Soles', symbol: 'S/', propertyValue: 'TotalSoles', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: true, isTotal: true },
    { isSticky: false, matColumnDef: 'ventas_dolares', titleColumn: 'Dólares', symbol: '$', propertyValue: 'TotalDolares', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: true, isTotal: true },
    { isSticky: false, matColumnDef: 'total_ticket', titleColumn: 'Tickets', symbol: '', propertyValue: 'TotalTickets', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: true, isTotal: true },
    { isSticky: false, matColumnDef: 'total_unidades', titleColumn: 'Unidades', symbol: '', propertyValue: 'TotalUnidades', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: true, isTotal: true },
    { isSticky: false, matColumnDef: 'tipo_cambio', titleColumn: 'Tipo Cambio', symbol: 'S/', propertyValue: 'TipoCambio', filterActive: false, isCboFilter: false, cboFilter: [], isPipeMoney: true },
  ];

  columnsTable = [...this.columnsData];
  displayedColumnsTable = this.columnsTable.map((col) => col.matColumnDef);

  constructor(
    private socketService: SocketService,
    private storeService: StoreService
  ) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tiendas'] && changes['tiendas'].currentValue) {
      this.dataTable = this.tiendas.map((tienda) => ({
        Serie: tienda.serie,
        Nombre: tienda.nombre,
        TotalSoles: 0,
        TotalDolares: 0,
        TotalTickets: 0,
        TotalUnidades: 0,
        TipoCambio: 0,
      }));
      console.log('Tiendas recibidas:', this.dataTable);
    }
  }

  ngOnInit(): void {
    this.escucharRespuestas();
  }

  // ===================== HTTP =====================
  solicitarReporte(): void {
    this.loading = true;
    this.reiniciarMetricas();

    const queryParams = {
      socket_id: this.socketService.socketID,
      fecha_desde: this.fechaDesde,
      fecha_hasta: this.fechaHasta,
    };

    this.storeService.getInformeGeneral(queryParams).subscribe({
      next: (res) => {
        console.log('Solicitud enviada correctamente:', res);
      },
      error: (err) => {
        console.error('Error al solicitar el informe:', err);
        this.loading = false;
      },
    });

    setTimeout(() => {
      this.loading = false;
    }, 25000);
  }

  // ===================== SOCKET =====================
  escucharRespuestas(): void {
    this.socketService.onInformeGeneral((respuesta: RespuestaTienda) => {
      if (!respuesta) return;

      if (respuesta.error) {
        console.error(`Error en tienda ${respuesta.serie}:`, respuesta.error);
        return;
      }

      if (!Array.isArray(respuesta.data) || respuesta.data.length === 0) {
        return;
      }


      if (!this.seriesRecibidas.includes(respuesta.serie)) {
        this.seriesRecibidas = [...this.seriesRecibidas, respuesta.serie].sort();
      }

      console.log(this.tiendas);
      if (this.seriesRecibidas.length >= this.tiendas.length) {
        this.loading = false;
      }

      this.seriesFiltradas = this.seriesRecibidas.filter(serie => {
        const texto = (this.filtroTexto || '').toLowerCase().trim();
        const nombre = this.getNombreTienda(serie).toLowerCase();
        const marca = this.getMarcaTienda(serie).toLowerCase();
        const serieFiltro = (this.filtroSerie || '').trim();
        const marcaFiltro = (this.filtroMarca || '').toLowerCase().trim();

        if (texto && !nombre.includes(texto) && !serie.toLowerCase().includes(texto)) {
          return false;
        }
        if (marcaFiltro && marca !== marcaFiltro) {
          return false;
        }
        if (serieFiltro && serie !== serieFiltro) {
          return false;
        }
        return true;
      });

      const mapaActualizaciones = new Map<string, MetricaTiendaSocket>();
      for (const item of respuesta.data) {
        const clave = (item.Serie ?? respuesta.serie ?? '').trim().toUpperCase();
        if (clave) {
          mapaActualizaciones.set(clave, item);
        }
      }

      this.dataTable = this.dataTable.map((fila) => {
        const update = mapaActualizaciones.get(fila.Serie.trim().toUpperCase());
        if (!update) {
          return fila;
        }

        return {
          ...fila,
          TotalSoles: update.TotalSoles ?? fila.TotalSoles,
          TotalDolares: update.TotalDolares ?? fila.TotalDolares,
          TotalTickets: update.TotalTickets ?? fila.TotalTickets,
          TotalUnidades: update.TotalUnidades ?? fila.TotalUnidades,
          TipoCambio: update.TipoCambio ?? fila.TipoCambio,
        };
      });

      console.log(`Respuesta recibida de tienda ${respuesta.serie}:`, respuesta);
    });
  }

  private reiniciarMetricas(): void {
    this.dataTable = this.dataTable.map((fila) => ({
      ...fila,
      TotalSoles: 0,
      TotalDolares: 0,
      TotalTickets: 0,
      TotalUnidades: 0,
      TipoCambio: 0,
    }));
  }

  // ===================== TIENDAS =====================
  extraerMarcas(): void {
    const marcas = this.tiendas.map(t => t.marca).filter(Boolean);
    this.marcasDisponibles = [...new Set(marcas)].sort();
  }

  getNombreTienda(serie: string): string {
    const tienda = this.tiendas.find(t => t.serie === serie);
    return tienda ? tienda.nombre : serie;
  }

  getMarcaTienda(serie: string): string {
    const tienda = this.tiendas.find(t => t.serie === serie);
    return tienda ? tienda.marca : '';
  }

  // ===== PENDIENTES =====
  mostrarPopupPendientes = false;

  get tiendasPendientes(): Tienda[] {
    return this.tiendas.filter(t => !this.seriesRecibidas.includes(t.serie));
  }

  abrirPendientes(): void {
    if (this.tiendasPendientes.length > 0) {
      this.mostrarPopupPendientes = true;
    }
  }

  cerrarPendientes(): void {
    this.mostrarPopupPendientes = false;
  }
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
  isPipeMoney?: boolean;
  isTotal?: boolean;
}