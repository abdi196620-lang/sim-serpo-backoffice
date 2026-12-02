import React, { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  ActiveSessionContext,
  AuditResolutionStatus,
  SerpoState,
  SyncAuditLog,
} from '../types/serpo';
import {
  formatDateShortId,
  formatTimeWita,
  getUserBasecampAndArea,
} from '../utils/serpoLogic';
import { Modal } from './Modal';
import { PageHeader, StatusLabel } from './StatusText';

const ENTITY_LABELS: Record<string, string> = {
  ATTENDANCE: 'Absensi',
  FUND_REQUEST: 'Pengajuan Dana',
};

const OUTBOX_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Menunggu Kirim',
  SYNCED: 'Tersinkronisasi',
  FAILED_RETRY: 'Gagal (Coba Lagi)',
  FAILED_NEEDS_ATTENTION: 'Gagal (Perlu Perhatian)',
};

const OUTCOME_LABELS: Record<string, string> = {
  ACCEPTED: 'Diterima',
  ACCEPTED_FLAGGED: 'Diterima (Ditandai)',
  REJECTED: 'Ditolak',
};

const RESOLUTION_LABELS: Record<string, string> = {
  UNRESOLVED: 'Belum Selesai',
  CONFIRMED: 'Dikonfirmasi',
  REJECTED: 'Ditolak',
};

const AGE_FLAG_LABELS: Record<string, string> = {
  NORMAL: 'Normal',
  PRIORITY: 'Prioritas',
  LATE: 'Terlambat',
  CLOCK_ANOMALY: 'Anomali Waktu',
};

export interface OfflineAuditQueueViewProps {
  state: SerpoState;
  session: ActiveSessionContext;
  onFlushOfflineOutbox: () => { processed: number; failed: number };
  onResolveSyncAuditLog?: (
    auditLogId: number,
    resolution: 'CONFIRMED' | 'REJECTED',
    note: string
  ) => void;
}

export const OfflineAuditQueueView: React.FC<OfflineAuditQueueViewProps> = ({
  state,
  session,
  onFlushOfflineOutbox,
  onResolveSyncAuditLog,
}) => {
  const [entityFilter, setEntityFilter] = useState<'ALL' | 'ATTENDANCE' | 'FUND_REQUEST'>('ALL');
  const [resolutionFilter, setResolutionFilter] = useState<'ALL' | AuditResolutionStatus>('ALL');
  const [selectedAuditLog, setSelectedAuditLog] = useState<SyncAuditLog | null>(null);
  const [auditNote, setAuditNote] = useState('');
  const [flushSummary, setFlushSummary] = useState<string | null>(null);

  const isTechnician = session.role.code === 'TEKNISI';

  const formatAgeHours = (sec: number) => {
    if (sec < 0) return `${sec} dtk (anomali)`;
    const hrs = sec / 3600;
    if (hrs < 1) return `${Math.round(sec / 60)} mnt`;
    return `${hrs.toFixed(1).replace('.', ',')} jam`;
  };

  const visibleOutbox = isTechnician
    ? state.offlineOutbox.filter((o) => o.user_id === session.user.id)
    : state.offlineOutbox;
  const visibleAuditLogs = isTechnician
    ? state.syncAuditLogs.filter((l) => l.user_id === session.user.id)
    : state.syncAuditLogs;

  const unresolvedLogs = visibleAuditLogs.filter(
    (l) => l.outcome === 'ACCEPTED_FLAGGED' && l.resolution_status === 'UNRESOLVED'
  );
  const lateOrPriorityCount = unresolvedLogs.filter(
    (l) => l.age_flag === 'LATE' || l.age_flag === 'PRIORITY' || l.age_flag === 'CLOCK_ANOMALY'
  ).length;
  const pendingOutbox = visibleOutbox.filter((o) => o.status !== 'SYNCED');

  const filteredLogs = visibleAuditLogs.filter((l) => {
    if (entityFilter !== 'ALL' && l.entity_type !== entityFilter) return false;
    if (resolutionFilter !== 'ALL' && l.resolution_status !== resolutionFilter) return false;
    return true;
  });

  const handleFlush = () => {
    const res = onFlushOfflineOutbox();
    if (!state.networkOnline) {
      setFlushSummary(
        `Sinkronisasi gagal (${res.failed} item): Mode offline aktif — percobaan ulang bertambah (maksimal ${state.offlineMaxRetry} kali).`
      );
    } else if (res.processed === 0) {
      setFlushSummary('Semua item pada antrean offline lokal sudah tersinkronisasi.');
    } else {
      setFlushSummary(
        `${res.processed} item berhasil diproses berurutan ke Log Audit Sinkronisasi.`
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Antrean Offline & Audit Sinkronisasi"
        subtitle="Antrean pengiriman lokal berurutan serta catatan audit sinkronisasi data lapangan"
        action={
          <button
            type="button"
            onClick={handleFlush}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A4B8F] hover:bg-[#083C73] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sinkronkan Antrean ({pendingOutbox.length})</span>
          </button>
        }
      />

      {flushSummary && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs font-medium ${
            state.networkOnline
              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#083C73]'
              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
          }`}
        >
          {flushSummary}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Antrean Lokal (Belum Sinkron)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{pendingOutbox.length}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            Status jaringan: {state.networkOnline ? 'Online' : 'Offline'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Audit Belum Selesai</p>
          <p className="mt-2 text-2xl font-bold text-[#B45309] tabular-nums">{unresolvedLogs.length}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">Menunggu peninjauan</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Prioritas / Terlambat / Anomali</p>
          <p className="mt-2 text-2xl font-bold text-[#E61E25] tabular-nums">
            {lateOrPriorityCount}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">Data tetap diterima & ditandai</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Total Log Audit Sinkronisasi</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {visibleAuditLogs.length}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">Terlindungi dari pengiriman ganda</p>
        </div>
      </div>

      {/* Local Outbox Section */}
      <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">Antrean Offline Lokal</h2>
          <span className="text-xs text-[#64748B] tabular-nums">
            {visibleOutbox.length} item · maks. percobaan {state.offlineMaxRetry}x
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-2.5 px-5">Kode Unik</th>
                <th className="py-2.5 px-4">Jenis Data</th>
                <th className="py-2.5 px-4">Ringkasan Aktivitas</th>
                <th className="py-2.5 px-4">Waktu Dibuat (Perangkat)</th>
                <th className="py-2.5 px-4 text-right">Percobaan</th>
                <th className="py-2.5 px-5">Status Antrean</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {visibleOutbox.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#64748B]">
                    Belum ada antrean offline untuk akun ini.
                  </td>
                </tr>
              ) : (
                visibleOutbox.map((item) => {
                  const outboxStatusLabel = OUTBOX_STATUS_LABELS[item.status] ?? item.status;
                  const outcomeLabel = item.server_outcome
                    ? OUTCOME_LABELS[item.server_outcome] ?? item.server_outcome
                    : null;
                  return (
                    <tr key={item.client_uuid} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-5 font-mono text-[#475569]">
                        {item.client_uuid.slice(0, 22)}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                        {ENTITY_LABELS[item.entity_type] ?? item.entity_type}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-[#0F172A]">{item.action_label}</span>
                        {item.last_error && (
                          <span className="block text-[11px] text-[#E61E25]">{item.last_error}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">
                        {formatDateShortId(item.client_created_at)} · {formatTimeWita(item.client_created_at)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{item.retry_count}</td>
                      <td className="py-2.5 px-5">
                        <StatusLabel
                          tone={
                            item.status === 'SYNCED'
                              ? 'green'
                              : item.status === 'FAILED_NEEDS_ATTENTION'
                              ? 'red'
                              : 'amber'
                          }
                          label={outcomeLabel ? `${outboxStatusLabel} (${outcomeLabel})` : outboxStatusLabel}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filters for Log Audit Sinkronisasi */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B]">Jenis Data</span>
          <select
            value={entityFilter}
            onChange={(e) =>
              setEntityFilter(e.target.value as 'ALL' | 'ATTENDANCE' | 'FUND_REQUEST')
            }
            className="font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          >
            <option value="ALL">Semua</option>
            <option value="ATTENDANCE">Absensi</option>
            <option value="FUND_REQUEST">Pengajuan Dana</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B]">Status Resolusi</span>
          <select
            value={resolutionFilter}
            onChange={(e) =>
              setResolutionFilter(e.target.value as 'ALL' | AuditResolutionStatus)
            }
            className="font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          >
            <option value="ALL">Semua</option>
            <option value="UNRESOLVED">Belum Selesai</option>
            <option value="CONFIRMED">Dikonfirmasi</option>
            <option value="REJECTED">Ditolak</option>
          </select>
        </label>
      </div>

      {/* Log Audit Sinkronisasi Table */}
      <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">Log Audit Sinkronisasi</h2>
          <span className="text-xs text-[#64748B] tabular-nums">{filteredLogs.length} catatan</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-medium text-[#64748B]">
                <th className="py-2.5 px-5">Entitas</th>
                <th className="py-2.5 px-4">Pengguna & Ringkasan</th>
                <th className="py-2.5 px-4">Perangkat vs Server</th>
                <th className="py-2.5 px-4">Kategori Waktu</th>
                <th className="py-2.5 px-4">Alasan & Hasil</th>
                <th className="py-2.5 px-5 text-right">Resolusi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#64748B]">
                    Belum ada catatan log audit sinkronisasi untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const u = state.users.find((us) => us.id === log.user_id);
                  const { basecamp } = getUserBasecampAndArea(state, log.user_id);
                  return (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-5 font-semibold text-[#0F172A]">
                        {ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                        {log.entity_id !== null && (
                          <span className="block font-mono text-[11px] text-[#64748B]">#{log.entity_id}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="block font-semibold text-[#0F172A]">
                          {u?.full_name} · {basecamp?.name ?? '—'}
                        </span>
                        <span className="block text-[#475569]">{log.payload_summary}</span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[#475569]">
                        <span>
                          Perangkat: {formatDateShortId(log.client_created_at)} {formatTimeWita(log.client_created_at)}
                        </span>
                        <span className="block">
                          Server: {formatDateShortId(log.server_received_at)} {formatTimeWita(log.server_received_at)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel
                          tone={
                            log.age_flag === 'LATE' || log.age_flag === 'CLOCK_ANOMALY'
                              ? 'red'
                              : log.age_flag === 'PRIORITY'
                              ? 'amber'
                              : 'green'
                          }
                          label={`${AGE_FLAG_LABELS[log.age_flag] ?? log.age_flag} · ${formatAgeHours(log.age_seconds)}`}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <span className="block font-semibold text-[#0F172A]">
                          {OUTCOME_LABELS[log.outcome] ?? log.outcome}
                        </span>
                        {log.flag_reasons.length > 0 && (
                          <span className="block text-[#475569]">{log.flag_reasons.join('; ')}</span>
                        )}
                        {log.reject_reason && (
                          <span className="block text-[#E61E25]">{log.reject_reason}</span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right">
                        {log.outcome === 'ACCEPTED_FLAGGED' && log.resolution_status === 'UNRESOLVED' ? (
                          isTechnician || !onResolveSyncAuditLog ? (
                            <StatusLabel tone="amber" label="Belum Selesai" />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAuditLog(log);
                                setAuditNote('');
                              }}
                              className="px-3 py-1 rounded-md bg-[#0A4B8F] text-white text-xs font-semibold hover:bg-[#083C73]"
                            >
                              Tinjau
                            </button>
                          )
                        ) : log.resolution_status ? (
                          <StatusLabel
                            tone={log.resolution_status === 'CONFIRMED' ? 'green' : 'red'}
                            label={RESOLUTION_LABELS[log.resolution_status] ?? log.resolution_status}
                          />
                        ) : (
                          <span className="text-[#64748B]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {!isTechnician && onResolveSyncAuditLog && (
        <Modal
          open={selectedAuditLog !== null}
          onClose={() => setSelectedAuditLog(null)}
          ariaLabelledBy="audit-resolve-title"
          maxWidthClass="max-w-md"
        >
          {selectedAuditLog && (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <h3 id="audit-resolve-title" className="text-base font-bold text-[#0F172A]">
                    Resolusi Log Audit #{selectedAuditLog.id}
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">{selectedAuditLog.payload_summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAuditLog(null)}
                  className="p-1 rounded-md text-[#64748B] hover:bg-[#F1F5F9]"
                  aria-label="Tutup dialog audit"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
                <p>
                  <strong>Kategori waktu:</strong>{' '}
                  {AGE_FLAG_LABELS[selectedAuditLog.age_flag] ?? selectedAuditLog.age_flag} (
                  {formatAgeHours(selectedAuditLog.age_seconds)})
                </p>
                <p>
                  <strong>Alasan penandaan:</strong> {selectedAuditLog.flag_reasons.join('; ')}
                </p>
              </div>
              <textarea
                rows={3}
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="Catatan resolusi (konfirmasi membuka blokir persetujuan pengajuan dana terkait)..."
                className="w-full p-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResolveSyncAuditLog(
                      selectedAuditLog.id,
                      'REJECTED',
                      auditNote || 'Dinyatakan pelanggaran oleh audit'
                    );
                    setSelectedAuditLog(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#FEF2F2] text-[#E61E25] text-xs font-semibold"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResolveSyncAuditLog(
                      selectedAuditLog.id,
                      'CONFIRMED',
                      auditNote || 'Dikonfirmasi valid setelah verifikasi lapangan'
                    );
                    setSelectedAuditLog(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#0A4B8F] text-white text-xs font-semibold"
                >
                  Konfirmasi Valid
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
};
