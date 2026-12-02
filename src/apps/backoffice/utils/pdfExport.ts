import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Area,
  Attendance,
  Basecamp,
  Budget,
  CashLedger,
  LedgerTransactionType,
  SerpoState,
  Ticket,
} from '../../../shared/types/serpo';
import {
  formatDateShortId,
  formatNumberId,
  formatPercent,
  formatTimeWita,
  getAreaBudgetStatus,
  getAttendanceTypeLabel,
  getBudgetAbsorptionPct,
  getUserBasecampAndArea,
} from '../../../shared/utils/serpoLogic';

const PDF_LEDGER_TYPE_LABELS: Record<LedgerTransactionType, string> = {
  TOP_UP: 'Isi Saldo',
  EXPENSE: 'Pengeluaran',
  REFUND: 'Pengembalian',
  ADJUSTMENT: 'Penyesuaian',
};

const PDF_DIRECTION_LABELS: Record<'IN' | 'OUT', string> = {
  IN: 'Masuk',
  OUT: 'Keluar',
};

export interface CashLedgerPdfSummary {
  count: number;
  totalIn: number;
  totalOut: number;
  netAmount: number;
}

export interface CashLedgerPdfRow {
  waktu: string;
  basecamp: string;
  jenisArah: string;
  referensi: string;
  keterangan: string;
  nominalText: string;
  saldoSesudahText: string;
  direction: 'IN' | 'OUT';
}

export function formatPdfRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = formatNumberId(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function computeCashLedgerExportSummary(
  ledgers: CashLedger[]
): CashLedgerPdfSummary {
  let totalIn = 0;
  let totalOut = 0;
  for (const l of ledgers) {
    if (l.direction === 'IN') {
      totalIn += l.amount;
    } else {
      totalOut += l.amount;
    }
  }
  return {
    count: ledgers.length,
    totalIn,
    totalOut,
    netAmount: totalIn - totalOut,
  };
}

export function buildCashLedgerPdfRows(
  ledgers: CashLedger[],
  basecamps: Basecamp[]
): CashLedgerPdfRow[] {
  const bcMap = new Map(basecamps.map((b) => [b.id, b.name]));
  return ledgers.map((l) => {
    const bcName = bcMap.get(l.basecamp_id) ?? `Basecamp #${l.basecamp_id}`;
    const sign = l.direction === 'IN' ? '+' : '-';
    return {
      waktu: `${formatDateShortId(l.created_at)} · ${formatTimeWita(l.created_at)}`,
      basecamp: bcName,
      jenisArah: `${PDF_LEDGER_TYPE_LABELS[l.transaction_type]} (${PDF_DIRECTION_LABELS[l.direction]})`,
      referensi: l.reference_no,
      keterangan: l.description,
      nominalText: `${sign}${formatNumberId(l.amount)}`,
      saldoSesudahText: formatPdfRupiah(l.balance_after),
      direction: l.direction,
    };
  });
}

export interface DownloadCashLedgerPdfOptions {
  ledgers: CashLedger[];
  basecamps: Basecamp[];
  basecampLabel: string;
  typeLabel: string;
  asOfLabel?: string;
  filename?: string;
}

export function downloadCashLedgerPdf({
  ledgers,
  basecamps,
  basecampLabel,
  typeLabel,
  asOfLabel = '8 Nov 2026, 09.41 WITA',
  filename = 'sim-serpo-buku-kas.pdf',
}: DownloadCashLedgerPdfOptions): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  // Brand top bar
  doc.setFillColor(10, 75, 143); // #0A4B8F
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN MUTASI BUKU KAS OPERASIONAL', marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('VISDAT TEKNIK UTAMA  |  SIM SERPO BACKOFFICE', marginX, 17.5);
  doc.text(`Per ${asOfLabel}`, pageWidth - marginX, 17.5, { align: 'right' });

  // Filter metadata line
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    `Basecamp: ${basecampLabel}   |   Jenis Mutasi: ${typeLabel}   |   Total Mutasi: ${ledgers.length}`,
    marginX,
    31
  );

  // Summary KPI cards
  const summary = computeCashLedgerExportSummary(ledgers);
  const cardY = 35;
  const cardW = (pageWidth - marginX * 2 - 8) / 3;
  const cardH = 15;

  const summaryCards = [
    {
      label: 'Total Kas Masuk',
      value: `+${formatPdfRupiah(summary.totalIn)}`,
      color: [4, 120, 87] as [number, number, number],
    },
    {
      label: 'Total Kas Keluar',
      value: `-${formatPdfRupiah(summary.totalOut)}`,
      color: [230, 30, 37] as [number, number, number],
    },
    {
      label: 'Selisih Mutasi Bersih',
      value: formatPdfRupiah(summary.netAmount),
      color: [15, 23, 42] as [number, number, number],
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 4, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.value, x + 4, cardY + 11.5);
  });

  const rows = buildCashLedgerPdfRows(ledgers, basecamps);

  autoTable(doc, {
    startY: cardY + cardH + 5,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [
      [
        'Waktu',
        'Basecamp',
        'Jenis / Arah',
        'Referensi',
        'Keterangan',
        'Nominal (Rp)',
        'Saldo Sesudah',
      ],
    ],
    body: rows.map((r) => [
      r.waktu,
      r.basecamp,
      r.jenisArah,
      r.referensi,
      r.keterangan,
      r.nominalText,
      r.saldoSesudahText,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [10, 75, 143],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 32, fontStyle: 'bold' },
      2: { cellWidth: 40 },
      3: { cellWidth: 32 },
      4: { cellWidth: 'auto' },
      5: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 34, halign: 'right' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 5) {
        const row = rows[data.row.index];
        if (row?.direction === 'IN') {
          data.cell.styles.textColor = [4, 120, 87];
        } else {
          data.cell.styles.textColor = [230, 30, 37];
        }
      }
    },
    didDrawPage() {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `SIM Serpo Backoffice · Dokumen dicetak otomatis`,
        marginX,
        pageHeight - 8
      );
      doc.text(
        `Halaman ${currentPage} dari ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  doc.save(filename);
}

export interface AreaBudgetPdfSummary {
  areaCount: number;
  totalAllocated: number;
  totalRealized: number;
  totalRemaining: number;
  overallPct: number;
  alertCount: number;
}

export interface AreaBudgetPdfRow {
  areaName: string;
  areaCode: string;
  period: string;
  allocatedText: string;
  realizedText: string;
  remainingText: string;
  absorptionText: string;
  thresholdText: string;
  statusLabel: string;
  isAlert: boolean;
}

export function computeAreaBudgetPdfSummary(budgets: Budget[]): AreaBudgetPdfSummary {
  let totalAllocated = 0;
  let totalRealized = 0;
  let alertCount = 0;

  for (const b of budgets) {
    totalAllocated += b.allocated_amount;
    totalRealized += b.realized_amount;
    if (getAreaBudgetStatus(b) === 'ALERT') {
      alertCount += 1;
    }
  }

  return {
    areaCount: budgets.length,
    totalAllocated,
    totalRealized,
    totalRemaining: totalAllocated - totalRealized,
    overallPct: getBudgetAbsorptionPct(totalRealized, totalAllocated),
    alertCount,
  };
}

export function buildAreaBudgetPdfRows(budgets: Budget[], areas: Area[]): AreaBudgetPdfRow[] {
  const areaMap = new Map(areas.map((a) => [a.id, a]));
  return budgets.map((b) => {
    const area = areaMap.get(b.area_id);
    const pct = getBudgetAbsorptionPct(b.realized_amount, b.allocated_amount);
    const isAlert = getAreaBudgetStatus(b) === 'ALERT';
    const remaining = b.allocated_amount - b.realized_amount;
    return {
      areaName: area?.name ?? `Area #${b.area_id}`,
      areaCode: area?.code ?? '-',
      period: b.period_label,
      allocatedText: formatPdfRupiah(b.allocated_amount),
      realizedText: formatPdfRupiah(b.realized_amount),
      remainingText: formatPdfRupiah(remaining),
      absorptionText: formatPercent(pct),
      thresholdText: formatPercent(b.alert_threshold, 0),
      statusLabel: isAlert ? 'Waspada' : 'Normal',
      isAlert,
    };
  });
}

export interface DownloadAreaBudgetPdfOptions {
  budgets: Budget[];
  areas: Area[];
  areaFilterLabel?: string;
  asOfLabel?: string;
  filename?: string;
}

export function downloadAreaBudgetPdf({
  budgets,
  areas,
  areaFilterLabel = 'Semua Area',
  asOfLabel = '8 Nov 2026, 09.41 WITA',
  filename = 'sim-serpo-anggaran-area.pdf',
}: DownloadAreaBudgetPdfOptions): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  // Brand top bar
  doc.setFillColor(10, 75, 143); // #0A4B8F
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN REALISASI ANGGARAN AREA', marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('VISDAT TEKNIK UTAMA  |  SIM SERPO BACKOFFICE', marginX, 17.5);
  doc.text(`Per ${asOfLabel}`, pageWidth - marginX, 17.5, { align: 'right' });

  const summary = computeAreaBudgetPdfSummary(budgets);

  // Metadata row
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    `Cakupan Area: ${areaFilterLabel}   |   Jumlah Area: ${summary.areaCount}   |   Serapan Keseluruhan: ${formatPercent(summary.overallPct)}   |   Status Melebihi Ambang: ${summary.alertCount}`,
    marginX,
    31
  );

  // Summary KPI cards
  const cardY = 35;
  const cardW = (pageWidth - marginX * 2 - 8) / 3;
  const cardH = 15;

  const summaryCards = [
    {
      label: 'Total Alokasi Anggaran',
      value: formatPdfRupiah(summary.totalAllocated),
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Total Realisasi',
      value: formatPdfRupiah(summary.totalRealized),
      color: [10, 75, 143] as [number, number, number],
    },
    {
      label: 'Sisa Anggaran Tersedia',
      value: formatPdfRupiah(summary.totalRemaining),
      color: summary.totalRemaining >= 0
        ? ([4, 120, 87] as [number, number, number])
        : ([230, 30, 37] as [number, number, number]),
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 4, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.value, x + 4, cardY + 11.5);
  });

  const rows = buildAreaBudgetPdfRows(budgets, areas);

  autoTable(doc, {
    startY: cardY + cardH + 5,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [
      [
        'Kode',
        'Area Wilayah',
        'Periode',
        'Alokasi (Rp)',
        'Realisasi (Rp)',
        'Sisa Anggaran',
        'Serapan',
        'Ambang',
        'Status',
      ],
    ],
    body: rows.map((r) => [
      r.areaCode,
      r.areaName,
      r.period,
      r.allocatedText,
      r.realizedText,
      r.remainingText,
      r.absorptionText,
      r.thresholdText,
      r.statusLabel,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [10, 75, 143],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 'auto', fontStyle: 'bold' },
      2: { cellWidth: 32 },
      3: { cellWidth: 34, halign: 'right' },
      4: { cellWidth: 34, halign: 'right' },
      5: { cellWidth: 34, halign: 'right' },
      6: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 20, halign: 'right' },
      8: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 8) {
        const row = rows[data.row.index];
        if (row?.isAlert) {
          data.cell.styles.textColor = [230, 30, 37];
        } else {
          data.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
    didDrawPage() {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `SIM Serpo Backoffice · Dokumen dicetak otomatis`,
        marginX,
        pageHeight - 8
      );
      doc.text(
        `Halaman ${currentPage} dari ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  doc.save(filename);
}

export interface TicketRecapPdfSummary {
  totalBasecamps: number;
  totalTickets: number;
  totalOpen: number;
  totalResolved: number;
  totalBreached: number;
  overallSlaPct: number;
}

export interface TicketRecapPdfRow {
  basecampName: string;
  areaName: string;
  totalCount: number;
  openCount: number;
  resolvedCount: number;
  breachedCount: number;
  slaPctText: string;
}

export function computeTicketRecapPdfSummary(
  tickets: Ticket[],
  basecamps: Basecamp[]
): TicketRecapPdfSummary {
  const totalOpen = tickets.filter(
    (t) => t.status !== 'RESOLVED' && t.status !== 'CANCELLED'
  ).length;
  const totalResolved = tickets.filter((t) => t.status === 'RESOLVED').length;
  const totalBreached = tickets.filter((t) => t.sla_breached).length;
  const compliant = tickets.length - totalBreached;
  const overallSlaPct =
    tickets.length === 0 ? 100 : Math.round((compliant / tickets.length) * 1000) / 10;

  return {
    totalBasecamps: basecamps.length,
    totalTickets: tickets.length,
    totalOpen,
    totalResolved,
    totalBreached,
    overallSlaPct,
  };
}

export function buildTicketRecapPdfRows(
  tickets: Ticket[],
  basecamps: Basecamp[],
  areas: Area[]
): TicketRecapPdfRow[] {
  const areaMap = new Map(areas.map((a) => [a.id, a.name]));
  return basecamps.map((b) => {
    const bcTickets = tickets.filter((t) => t.basecamp_id === b.id);
    const openCount = bcTickets.filter(
      (t) => t.status !== 'RESOLVED' && t.status !== 'CANCELLED'
    ).length;
    const resolvedCount = bcTickets.filter((t) => t.status === 'RESOLVED').length;
    const breachedCount = bcTickets.filter((t) => t.sla_breached).length;
    const compliantCount = bcTickets.length - breachedCount;
    const slaPct =
      bcTickets.length === 0 ? 100 : Math.round((compliantCount / bcTickets.length) * 1000) / 10;

    return {
      basecampName: b.name,
      areaName: areaMap.get(b.area_id) ?? `Area #${b.area_id}`,
      totalCount: bcTickets.length,
      openCount,
      resolvedCount,
      breachedCount,
      slaPctText: formatPercent(slaPct),
    };
  });
}

export interface DownloadTicketRecapPdfOptions {
  tickets: Ticket[];
  basecamps: Basecamp[];
  areas: Area[];
  periodLabel?: string;
  asOfLabel?: string;
  filename?: string;
}

export function downloadTicketRecapPdf({
  tickets,
  basecamps,
  areas,
  periodLabel = 'November 2026',
  asOfLabel = '8 Nov 2026, 09.41 WITA',
  filename = 'sim-serpo-rekap-tiket.pdf',
}: DownloadTicketRecapPdfOptions): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  // Brand top bar
  doc.setFillColor(10, 75, 143); // #0A4B8F
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN REKAPITULASI TIKET OPERASIONAL', marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('VISDAT TEKNIK UTAMA  |  SIM SERPO BACKOFFICE', marginX, 17.5);
  doc.text(`Per ${asOfLabel}`, pageWidth - marginX, 17.5, { align: 'right' });

  const summary = computeTicketRecapPdfSummary(tickets, basecamps);

  // Metadata line
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    `Periode: ${periodLabel}   |   Jumlah Basecamp: ${summary.totalBasecamps}   |   Total Tiket: ${summary.totalTickets}   |   Melewati SLA: ${summary.totalBreached}`,
    marginX,
    31
  );

  // Summary KPI cards
  const cardY = 35;
  const cardW = (pageWidth - marginX * 2 - 8) / 3;
  const cardH = 15;

  const summaryCards = [
    {
      label: 'Tiket Terbuka',
      value: `${summary.totalOpen} tiket`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Tiket Selesai',
      value: `${summary.totalResolved} tiket`,
      color: [4, 120, 87] as [number, number, number],
    },
    {
      label: 'Kepatuhan SLA Keseluruhan',
      value: `${formatPercent(summary.overallSlaPct)} (${summary.totalBreached} lewat SLA)`,
      color:
        summary.totalBreached > 0
          ? ([230, 30, 37] as [number, number, number])
          : ([4, 120, 87] as [number, number, number]),
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 4, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.value, x + 4, cardY + 11.5);
  });

  const rows = buildTicketRecapPdfRows(tickets, basecamps, areas);

  autoTable(doc, {
    startY: cardY + cardH + 5,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [
      [
        'Basecamp',
        'Area Wilayah',
        'Total Tiket',
        'Terbuka',
        'Selesai',
        'Melewati SLA',
        'Kepatuhan SLA',
      ],
    ],
    body: rows.map((r) => [
      r.basecampName,
      r.areaName,
      String(r.totalCount),
      String(r.openCount),
      String(r.resolvedCount),
      String(r.breachedCount),
      r.slaPctText,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [10, 75, 143],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 28, halign: 'right' },
      3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 5) {
        const row = rows[data.row.index];
        if (row && row.breachedCount > 0) {
          data.cell.styles.textColor = [230, 30, 37];
        } else {
          data.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
    didDrawPage() {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `SIM Serpo Backoffice · Dokumen dicetak otomatis`,
        marginX,
        pageHeight - 8
      );
      doc.text(
        `Halaman ${currentPage} dari ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  doc.save(filename);
}

export interface AttendancePdfSummary {
  totalCount: number;
  verifiedCount: number;
  flaggedCount: number;
  offlineCount: number;
}

export interface AttendancePdfRow {
  technicianName: string;
  basecampName: string;
  workDate: string;
  typeLabel: string;
  checkInTime: string;
  checkOutTime: string;
  sourceLabel: string;
  accuracyText: string;
  mockLabel: string;
  verificationLabel: string;
  isFlagged: boolean;
  isMock: boolean;
}

export function computeAttendancePdfSummary(
  attendances: Attendance[]
): AttendancePdfSummary {
  return {
    totalCount: attendances.length,
    verifiedCount: attendances.filter((a) => a.verification_status === 'VERIFIED').length,
    flaggedCount: attendances.filter((a) => a.verification_status === 'FLAGGED').length,
    offlineCount: attendances.filter((a) => a.source === 'OFFLINE').length,
  };
}

export function buildAttendancePdfRows(
  state: SerpoState,
  attendances: Attendance[]
): AttendancePdfRow[] {
  const userMap = new Map(state.users.map((u) => [u.id, u.full_name]));
  return attendances.map((a) => {
    const { basecamp } = getUserBasecampAndArea(state, a.user_id);
    const loc = state.attendanceLocations.find(
      (l) => l.attendance_location_id === a.attendance_location_id
    );
    const isFlagged = a.verification_status === 'FLAGGED';
    return {
      technicianName: userMap.get(a.user_id) ?? `Teknisi #${a.user_id}`,
      basecampName: basecamp?.name ?? loc?.name ?? '-',
      workDate: a.work_date,
      typeLabel: getAttendanceTypeLabel(a.attendance_type),
      checkInTime: a.check_in_time ? `${formatTimeWita(a.check_in_time)} WITA` : '-',
      checkOutTime: a.check_out_time ? `${formatTimeWita(a.check_out_time)} WITA` : 'Aktif',
      sourceLabel: a.source === 'OFFLINE' ? 'Offline' : 'Online',
      accuracyText: `${a.check_in_accuracy} m`,
      mockLabel: a.check_in_is_mock ? 'Ya' : 'Tidak',
      verificationLabel: isFlagged ? 'Perlu Tinjauan' : 'Terverifikasi',
      isFlagged,
      isMock: a.check_in_is_mock,
    };
  });
}

export interface DownloadAttendancePdfOptions {
  state: SerpoState;
  attendances: Attendance[];
  scopeLabel?: string;
  basecampLabel?: string;
  verifLabel?: string;
  sourceLabel?: string;
  asOfLabel?: string;
  filename?: string;
}

export function downloadAttendancePdf({
  state,
  attendances,
  scopeLabel = 'Semua Teknisi',
  basecampLabel = 'Semua Basecamp',
  verifLabel = 'Semua',
  sourceLabel = 'Semua',
  asOfLabel = '8 Nov 2026, 09.41 WITA',
  filename = 'sim-serpo-absensi.pdf',
}: DownloadAttendancePdfOptions): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  // Brand top bar
  doc.setFillColor(10, 75, 143); // #0A4B8F
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN RIWAYAT ABSENSI TEKNISI', marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('VISDAT TEKNIK UTAMA  |  SIM SERPO', marginX, 17.5);
  doc.text(`Per ${asOfLabel}`, pageWidth - marginX, 17.5, { align: 'right' });

  const summary = computeAttendancePdfSummary(attendances);

  // Filter metadata row
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    `Cakupan: ${scopeLabel}   |   Basecamp: ${basecampLabel}   |   Verifikasi: ${verifLabel}   |   Sumber: ${sourceLabel}`,
    marginX,
    31
  );

  // Summary KPI cards
  const cardY = 35;
  const cardW = (pageWidth - marginX * 2 - 8) / 3;
  const cardH = 15;

  const summaryCards = [
    {
      label: 'Total Catatan Absensi',
      value: `${summary.totalCount} catatan`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Terverifikasi',
      value: `${summary.verifiedCount} catatan`,
      color: [4, 120, 87] as [number, number, number],
    },
    {
      label: 'Perlu Tinjauan / Offline',
      value: `${summary.flaggedCount} tinjauan · ${summary.offlineCount} offline`,
      color:
        summary.flaggedCount > 0
          ? ([230, 30, 37] as [number, number, number])
          : ([15, 23, 42] as [number, number, number]),
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 4, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.value, x + 4, cardY + 11.5);
  });

  const rows = buildAttendancePdfRows(state, attendances);

  autoTable(doc, {
    startY: cardY + cardH + 5,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [
      [
        'Teknisi',
        'Basecamp',
        'Tanggal',
        'Jenis',
        'Absen Masuk',
        'Absen Pulang',
        'Sumber',
        'Akurasi',
        'Lokasi Palsu',
        'Verifikasi',
      ],
    ],
    body: rows.map((r) => [
      r.technicianName,
      r.basecampName,
      r.workDate,
      r.typeLabel,
      r.checkInTime,
      r.checkOutTime,
      r.sourceLabel,
      r.accuracyText,
      r.mockLabel,
      r.verificationLabel,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.6,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [10, 75, 143],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 30 },
      2: { cellWidth: 23 },
      3: { cellWidth: 24 },
      4: { cellWidth: 26 },
      5: { cellWidth: 26 },
      6: { cellWidth: 19, halign: 'center' },
      7: { cellWidth: 20, halign: 'right' },
      8: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      9: { cellWidth: 'auto', halign: 'center', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body') {
        const row = rows[data.row.index];
        if (!row) return;
        if (data.column.index === 8) {
          data.cell.styles.textColor = row.isMock ? [230, 30, 37] : [71, 85, 105];
        }
        if (data.column.index === 9) {
          data.cell.styles.textColor = row.isFlagged ? [230, 30, 37] : [4, 120, 87];
        }
      }
    },
    didDrawPage() {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `SIM Serpo · Dokumen dicetak otomatis`,
        marginX,
        pageHeight - 8
      );
      doc.text(
        `Halaman ${currentPage} dari ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  doc.save(filename);
}


