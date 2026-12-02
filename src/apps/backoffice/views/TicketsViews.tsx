import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  ActiveSessionContext,
  SerpoState,
  TicketPriority,
  TicketStatus,
} from '../../../shared/types/serpo';
import { downloadTicketRecapPdf } from '../utils/pdfExport';
import {
  getTicketPriorityLabel,
  getTicketStatusLabel,
  PageHeader,
} from '../../../shared/components/StatusText';
import { TicketListView } from '../../../shared/components/TicketListView';

interface TicketsViewsProps {
  mode: 'tiket' | 'rekap_tiket';
  state: SerpoState;
  session: ActiveSessionContext;
  onUpdateTicket: (
    ticketId: number,
    patch: {
      status?: TicketStatus;
      assigned_to?: number | null;
      priority?: TicketPriority;
      note?: string;
    }
  ) => { error?: string };
}

export const TicketsViews: React.FC<TicketsViewsProps> = ({
  mode,
  state,
  session,
  onUpdateTicket,
}) => {
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      OPEN: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      CANCELLED: 0,
    };
    state.tickets.forEach((t) => {
      counts[t.status] = (counts[t.status] || 0) + 1;
    });
    return counts;
  }, [state.tickets]);

  if (mode === 'rekap_tiket') {
    const openTickets = state.tickets.filter(
      (t) => t.status !== 'RESOLVED' && t.status !== 'CANCELLED'
    );
    const doneTickets = state.tickets.filter((t) => t.status === 'RESOLVED');
    const emergencyTickets = state.tickets.filter(
      (t) => t.priority === 'CRITICAL' && t.status !== 'RESOLVED'
    );

    const handleExportRekap = () => {
      downloadTicketRecapPdf({
        tickets: state.tickets,
        basecamps: state.basecamps,
        areas: state.areas,
        filename: 'sim-serpo-rekap-tiket.pdf',
      });
    };

    return (
      <div className="space-y-5">
        <PageHeader
          title="Rekap tiket"
          subtitle="Ringkasan tiket operasional dan riwayat status per Basecamp"
          action={
            <button
              type="button"
              onClick={handleExportRekap}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ekspor PDF</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <p className="text-xs text-[#475569]">Tiket terbuka</p>
            <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{openTickets.length}</p>
            <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
              {statusCounts.OPEN} {getTicketStatusLabel('OPEN')} · {statusCounts.ASSIGNED}{' '}
              {getTicketStatusLabel('ASSIGNED')} · {statusCounts.IN_PROGRESS}{' '}
              {getTicketStatusLabel('IN_PROGRESS')}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <p className="text-xs text-[#475569]">{getTicketStatusLabel('RESOLVED')}</p>
            <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{doneTickets.length}</p>
            <p className="mt-1.5 text-xs text-[#047857] font-medium">tercatat di riwayat status</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <p className="text-xs text-[#475569]">Total perubahan status</p>
            <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
              {state.ticketStatusHistory.length}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">entri riwayat status</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <p className="text-xs text-[#475569]">Tiket {getTicketPriorityLabel('CRITICAL')} aktif</p>
            <p className="mt-2 text-2xl font-bold text-[#E61E25] tabular-nums">{emergencyTickets.length}</p>
            <p className="mt-1.5 text-xs text-[#64748B]">prioritas tertinggi</p>
          </div>
        </div>

        <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0F172A]">Tiket per Basecamp</h2>
            <span className="text-xs text-[#64748B]">November 2026</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-5">Basecamp</th>
                  <th className="py-2.5 px-4 text-right">Terbuka</th>
                  <th className="py-2.5 px-4 text-right">{getTicketStatusLabel('RESOLVED')}</th>
                  <th className="py-2.5 px-5 text-right">Melewati SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {state.basecamps.map((b) => {
                  const bcTickets = state.tickets.filter((t) => t.basecamp_id === b.id);
                  const bcOpen = bcTickets.filter(
                    (t) => t.status !== 'RESOLVED' && t.status !== 'CANCELLED'
                  ).length;
                  const bcDone = bcTickets.filter((t) => t.status === 'RESOLVED').length;
                  const bcBreached = bcTickets.filter((t) => t.sla_breached).length;
                  return (
                    <tr key={b.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-5 font-semibold text-[#0F172A]">{b.name}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{bcOpen}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{bcDone}</td>
                      <td className="py-3 px-5 text-right tabular-nums font-semibold text-[#E61E25]">
                        {bcBreached}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <TicketListView
      state={state}
      session={session}
      onUpdateTicket={onUpdateTicket}
    />
  );
};
