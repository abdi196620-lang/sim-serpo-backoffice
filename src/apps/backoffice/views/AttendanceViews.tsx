import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ActiveSessionContext,
  AttendanceSource,
  SerpoState,
  VerificationStatus,
} from '../../../shared/types/serpo';
import {
  formatTimeWita,
  getAttendanceTypeLabel,
  getUserBasecampAndArea,
  haversineMeters,
} from '../../../shared/utils/serpoLogic';
import { PageHeader, StatusLabel } from '../../../shared/components/StatusText';
import { downloadAttendancePdf } from '../utils/pdfExport';

interface AttendanceViewsProps {
  mode: 'rekap_kehadiran' | 'riwayat_absensi';
  state: SerpoState;
  session: ActiveSessionContext;
}

export const AttendanceViews: React.FC<AttendanceViewsProps> = ({
  mode,
  state,
}) => {
  const [basecampFilter, setBasecampFilter] = useState<number | 'all'>('all');
  const [verifFilter, setVerifFilter] = useState<'ALL' | VerificationStatus>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | AttendanceSource>('ALL');

  const filtered = useMemo(() => {
    return state.attendances.filter((a) => {
      const { basecamp } = getUserBasecampAndArea(state, a.user_id);
      if (basecampFilter !== 'all' && basecamp?.id !== basecampFilter) return false;
      if (verifFilter !== 'ALL' && a.verification_status !== verifFilter) return false;
      if (sourceFilter !== 'ALL' && a.source !== sourceFilter) return false;
      return true;
    });
  }, [
    state.attendances,
    state.userPlacements,
    state.basecamps,
    basecampFilter,
    verifFilter,
    sourceFilter,
  ]);

  const activeOpenCount = state.attendances.filter(
    (a) => a.work_date === state.currentDate && a.check_out_time === null
  ).length;
  const verifiedCount = state.attendances.filter((a) => a.verification_status === 'VERIFIED').length;
  const flaggedCount = state.attendances.filter((a) => a.verification_status === 'FLAGGED').length;
  const offlineCount = state.attendances.filter((a) => a.source === 'OFFLINE').length;

  const handleExport = () => {
    const basecampLabel =
      basecampFilter === 'all'
        ? `Semua (${state.basecamps.length})`
        : state.basecamps.find((b) => b.id === basecampFilter)?.name ?? `Basecamp #${basecampFilter}`;

    const verifLabel =
      verifFilter === 'ALL'
        ? 'Semua'
        : verifFilter === 'VERIFIED'
        ? 'Terverifikasi'
        : 'Perlu Tinjauan';

    const sourceLabel =
      sourceFilter === 'ALL' ? 'Semua' : sourceFilter === 'OFFLINE' ? 'Offline' : 'Online';

    downloadAttendancePdf({
      state,
      attendances: filtered,
      scopeLabel: 'Semua Teknisi',
      basecampLabel,
      verifLabel,
      sourceLabel,
      filename: 'sim-serpo-absensi.pdf',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'riwayat_absensi' ? 'Riwayat absensi' : 'Absensi teknisi'}
        subtitle="Rekap Absen Masuk / Absen Pulang tim lapangan · lampiran swafoto terverifikasi (≤ 200 KB)"
        action={
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ekspor PDF</span>
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Sesi absensi aktif</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{activeOpenCount}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">Pelacakan langsung berjalan</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Terverifikasi</p>
          <p className="mt-2 text-2xl font-bold text-[#047857] tabular-nums">{verifiedCount}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">Lolos jarak titik absen & anti-lokasi palsu</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Perlu Tinjauan</p>
          <p className="mt-2 text-2xl font-bold text-[#E61E25] tabular-nums">{flaggedCount}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">Tercatat di log audit / luar radius</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <p className="text-xs text-[#475569]">Dari Mode Offline</p>
          <p className="mt-2 text-2xl font-bold text-[#B45309] tabular-nums">{offlineCount}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">Masuk lewat antrean sinkronisasi offline</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B]">Basecamp</span>
          <select
            value={basecampFilter}
            onChange={(e) =>
              setBasecampFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          >
            <option value="all">Semua ({state.basecamps.length})</option>
            {state.basecamps.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B]">Verifikasi</span>
          <select
            value={verifFilter}
            onChange={(e) => setVerifFilter(e.target.value as 'ALL' | VerificationStatus)}
            className="font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          >
            <option value="ALL">Semua</option>
            <option value="VERIFIED">Terverifikasi</option>
            <option value="FLAGGED">Perlu Tinjauan</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B]">Sumber</span>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'ALL' | AttendanceSource)}
            className="font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          >
            <option value="ALL">Semua</option>
            <option value="ONLINE">Online</option>
            <option value="OFFLINE">Offline</option>
          </select>
        </label>
      </div>

      {/* Attendance Table */}
      <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#0F172A]">Daftar Absensi & Lampiran Swafoto</h2>
          <span className="text-xs text-[#64748B]">
            Satu sesi absensi per teknisi per hari · Aktif bila belum absen pulang
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-medium text-[#64748B]">
                <th className="py-2.5 px-5">Teknisi</th>
                <th className="py-2.5 px-4">Basecamp</th>
                <th className="py-2.5 px-4">Masuk / Pulang</th>
                <th className="py-2.5 px-4">Jarak & Akurasi GPS</th>
                <th className="py-2.5 px-4">Swafoto</th>
                <th className="py-2.5 px-4">Sumber</th>
                <th className="py-2.5 px-5">Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#64748B]">
                    Belum ada catatan absensi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const u = state.users.find((us) => us.id === a.user_id);
                  const loc = state.attendanceLocations.find(
                    (l) => l.attendance_location_id === a.attendance_location_id
                  );
                  const { basecamp } = getUserBasecampAndArea(state, a.user_id);
                  const dist = loc
                    ? haversineMeters(a.check_in_lat, a.check_in_lng, loc.lat, loc.lng)
                    : null;
                  const selfies = state.attachments.filter(
                    (at) =>
                      at.ref_id === a.id &&
                      (at.purpose === 'CHECKIN_SELFIE' || at.purpose === 'CHECKOUT_SELFIE')
                  );
                  const isNonRegular =
                    a.attendance_type === 'DINAS_LUAR' || a.attendance_type === 'LEMBUR';
                  return (
                    <tr key={a.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-5">
                        <span className="block font-semibold text-[#0F172A]">{u?.full_name}</span>
                        <span className="block text-[11px] font-mono text-[#64748B]">
                          {a.work_date}
                          {isNonRegular ? ` · ${getAttendanceTypeLabel(a.attendance_type)}` : ''}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#334155]">{basecamp?.name ?? loc?.name}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        <span className="text-[#0F172A]">Masuk {formatTimeWita(a.check_in_time)}</span>
                        <span className="block text-[#64748B]">
                          {a.check_out_time
                            ? `Pulang ${formatTimeWita(a.check_out_time)}`
                            : 'Aktif (belum pulang)'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        <span className="text-[#0F172A]">
                          {dist !== null ? `${dist} m` : '—'} · akurasi {a.check_in_accuracy} m
                        </span>
                        {a.check_in_is_mock && (
                          <span className="block text-[11px] font-semibold text-[#E61E25]">
                            Terindikasi lokasi palsu
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#475569]">
                        {selfies.length === 0 ? (
                          <span className="text-[#64748B]">—</span>
                        ) : (
                          selfies.map((s) => (
                            <span key={s.id} className="block">
                              {s.purpose === 'CHECKIN_SELFIE' ? 'Masuk' : 'Pulang'} · {s.file_size_kb} KB
                            </span>
                          ))
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel
                          tone={a.source === 'OFFLINE' ? 'amber' : 'gray'}
                          label={a.source === 'OFFLINE' ? 'Offline' : 'Online'}
                        />
                      </td>
                      <td className="py-3 px-5">
                        <StatusLabel
                          tone={a.verification_status === 'VERIFIED' ? 'green' : 'red'}
                          icon={a.verification_status === 'VERIFIED' ? 'check' : 'warn'}
                          label={
                            a.verification_status === 'VERIFIED'
                              ? 'Terverifikasi'
                              : 'Perlu Tinjauan'
                          }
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
    </div>
  );
};
