import { Injectable } from '@angular/core';
import * as ExcelJS from 'exceljs';

export interface ColumnaExportExcel {
  titleColumn: string;
  propertyValue: string;
  symbol?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ExportExcelService {
  async exportarTablaExcel(options: {
    tituloReporte: string;
    nombreArchivo: string;
    columnas: ColumnaExportExcel[];
    filas: Record<string, any>[];
    incluirTotalNum?: boolean;
  }): Promise<void> {
    const {
      tituloReporte,
      nombreArchivo,
      columnas,
      filas,
      incluirTotalNum = false,
    } = options;

    if (!filas || filas.length === 0) {
      return;
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Metas Perú';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Reporte', {
      views: [{ state: 'frozen', ySplit: 4 }],
    });

    const totalCols = columnas.length;

    // 1. Título principal del reporte
    worksheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = worksheet.getCell(1, 1);
    titleCell.value = tituloReporte.toUpperCase();
    titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1D42BA' },
    };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    worksheet.getRow(1).height = 28;

    // 2. Subtítulo con fecha/hora de generación
    worksheet.mergeCells(2, 1, 2, totalCols);
    const subCell = worksheet.getCell(2, 1);
    subCell.value = `Generado el: ${new Date().toLocaleString('es-PE')}  |  Registros: ${filas.length}`;
    subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
    subCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' },
    };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    worksheet.getRow(2).height = 20;

    worksheet.getRow(3).height = 8;

    // 3. Cabecera de tabla (Fila 4)
    const headerRowIndex = 4;
    const headerRow = worksheet.getRow(headerRowIndex);
    headerRow.height = 24;

    columnas.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.titleColumn;
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF15318C' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    });

    // 4. Filas de datos
    const startDataRow = headerRowIndex + 1;

    filas.forEach((fila, rowIdx) => {
      const currentRow = worksheet.getRow(startDataRow + rowIdx);
      currentRow.height = 20;
      const isEven = rowIdx % 2 === 1;

      columnas.forEach((col, colIdx) => {
        const cell = currentRow.getCell(colIdx + 1);
        let valor = fila[col.propertyValue];

        if (valor === null || valor === undefined) {
          valor = '';
        }

        cell.value = valor;
        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF1E293B' } };

        if (isEven) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          };
        }

        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        if (typeof valor === 'number') {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = Number.isInteger(valor) ? '#,##0' : '#,##0.00';
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        }
      });
    });

    // 5. Fila opcional de totales numéricos
    if (incluirTotalNum) {
      const totalRowIdx = startDataRow + filas.length;
      const totalRow = worksheet.getRow(totalRowIdx);
      totalRow.height = 22;

      columnas.forEach((col, colIdx) => {
        const cell = totalRow.getCell(colIdx + 1);
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' },
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF94A3B8' } },
          bottom: { style: 'double', color: { argb: 'FF0F172A' } },
          left: { style: 'thin', color: { argb: 'FF94A3B8' } },
          right: { style: 'thin', color: { argb: 'FF94A3B8' } },
        };

        if (colIdx === 0) {
          cell.value = 'TOTAL';
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        } else {
          const suma = filas.reduce((acc, item) => {
            const val = Number(item[col.propertyValue]);
            return acc + (Number.isFinite(val) ? val : 0);
          }, 0);

          const tieneNumeros = filas.some((item) => typeof item[col.propertyValue] === 'number');
          if (tieneNumeros) {
            cell.value = suma;
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
            cell.numFmt = '#,##0.00';
          } else {
            cell.value = '';
          }
        }
      });
    }

    // 6. Ajuste automático de ancho de columnas
    worksheet.columns.forEach((column, idx) => {
      const headerText = columnas[idx]?.titleColumn ?? '';
      let maxLen = headerText.length + 4;

      column.eachCell?.({ includeEmpty: false }, (cell, rowNumber) => {
        if (rowNumber >= startDataRow) {
          const text = String(cell.value ?? '');
          if (text.length + 3 > maxLen) {
            maxLen = Math.min(text.length + 3, 45);
          }
        }
      });

      column.width = Math.max(maxLen, 12);
    });

    // 7. Descargar archivo
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const fechaTag = new Date().toISOString().slice(0, 10);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${nombreArchivo}_${fechaTag}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}