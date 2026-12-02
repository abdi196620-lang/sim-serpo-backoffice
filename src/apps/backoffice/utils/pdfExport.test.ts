import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SERPO_STATE } from '../../../shared/data/seedData';
import {
  buildAreaBudgetPdfRows,
  buildAttendancePdfRows,
  buildCashLedgerPdfRows,
  buildTicketRecapPdfRows,
  computeAreaBudgetPdfSummary,
  computeAttendancePdfSummary,
  computeCashLedgerExportSummary,
  computeTicketRecapPdfSummary,
  formatPdfRupiah,
} from './pdfExport';

test('computeCashLedgerExportSummary calculates total IN, total OUT, and net balance cleanly', () => {
  const summary = computeCashLedgerExportSummary(INITIAL_SERPO_STATE.cashLedgers);
  assert.equal(summary.count, INITIAL_SERPO_STATE.cashLedgers.length);
  assert.ok(summary.totalIn > 0);
  assert.ok(summary.totalOut > 0);
  assert.equal(summary.netAmount, summary.totalIn - summary.totalOut);
});

test('buildCashLedgerPdfRows maps ledger entries with ASCII signs and basecamp names', () => {
  const rows = buildCashLedgerPdfRows(
    INITIAL_SERPO_STATE.cashLedgers.slice(0, 5),
    INITIAL_SERPO_STATE.basecamps
  );
  assert.equal(rows.length, 5);
  for (const row of rows) {
    assert.ok(row.basecamp.length > 0);
    assert.ok(row.referensi.length > 0);
    assert.match(row.nominalText, /^[+-]/);
    assert.ok(!row.nominalText.includes('\u2212'));
    assert.ok(!row.saldoSesudahText.includes('\u2212'));
  }
  assert.equal(formatPdfRupiah(-200_000), '-Rp 200.000');
  assert.equal(formatPdfRupiah(1_250_000), 'Rp 1.250.000');
});

test('computeAreaBudgetPdfSummary and buildAreaBudgetPdfRows compute totals, remaining, and status labels', () => {
  const summary = computeAreaBudgetPdfSummary(INITIAL_SERPO_STATE.budgets);
  assert.equal(summary.areaCount, INITIAL_SERPO_STATE.budgets.length);
  assert.equal(summary.totalRemaining, summary.totalAllocated - summary.totalRealized);
  assert.ok(summary.overallPct > 0 && summary.overallPct <= 100);

  const rows = buildAreaBudgetPdfRows(INITIAL_SERPO_STATE.budgets, INITIAL_SERPO_STATE.areas);
  assert.equal(rows.length, INITIAL_SERPO_STATE.budgets.length);
  assert.equal(rows[0].areaName, 'Sulawesi Barat');
  assert.equal(rows[0].statusLabel, 'Normal');
  assert.ok(rows.every((r) => !r.remainingText.includes('\u2212')));
});

test('computeTicketRecapPdfSummary and buildTicketRecapPdfRows summarize ticket counts and SLA per basecamp', () => {
  const summary = computeTicketRecapPdfSummary(
    INITIAL_SERPO_STATE.tickets,
    INITIAL_SERPO_STATE.basecamps
  );
  assert.equal(summary.totalBasecamps, INITIAL_SERPO_STATE.basecamps.length);
  assert.equal(summary.totalTickets, INITIAL_SERPO_STATE.tickets.length);
  assert.ok(summary.overallSlaPct >= 0 && summary.overallSlaPct <= 100);

  const rows = buildTicketRecapPdfRows(
    INITIAL_SERPO_STATE.tickets,
    INITIAL_SERPO_STATE.basecamps,
    INITIAL_SERPO_STATE.areas
  );
  assert.equal(rows.length, INITIAL_SERPO_STATE.basecamps.length);
  assert.ok(rows.every((r) => r.basecampName.length > 0 && r.areaName.length > 0));
  assert.ok(rows.some((r) => r.totalCount > 0));
});

test('computeAttendancePdfSummary and buildAttendancePdfRows format ASCII-safe rows cleanly', () => {
  const summary = computeAttendancePdfSummary(INITIAL_SERPO_STATE.attendances);
  assert.equal(summary.totalCount, INITIAL_SERPO_STATE.attendances.length);
  assert.equal(
    summary.verifiedCount + summary.flaggedCount,
    INITIAL_SERPO_STATE.attendances.length
  );

  const rows = buildAttendancePdfRows(INITIAL_SERPO_STATE, INITIAL_SERPO_STATE.attendances);
  assert.equal(rows.length, INITIAL_SERPO_STATE.attendances.length);
  for (const row of rows) {
    assert.ok(row.technicianName.length > 0);
    assert.ok(row.basecampName.length > 0);
    assert.ok(!row.checkInTime.includes('\u2014'));
    assert.ok(!row.checkOutTime.includes('\u2014'));
  }
});
