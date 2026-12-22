import { useMemo, useState } from 'react';
import { Search, Trash2, ArrowUpRight, Loader2 } from 'lucide-react';
import type { TripThreadSummaryDTO } from '../shared/types.ts';

interface SavedThreadsViewProps {
  threads: TripThreadSummaryDTO[];
  isLoading: boolean;
  onOpenThread: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
  onCreateNew: () => void;
}

export function SavedThreadsView({
  threads,
  isLoading,
  onOpenThread,
  onDeleteThread,
  onCreateNew,
}: SavedThreadsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all');
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.threadId.toLowerCase().includes(q) ||
        (t.destination || '').toLowerCase().includes(q) ||
        (t.origin || '').toLowerCase().includes(q)
      );
    });
  }, [threads, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
            Saved Travel Threads
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Every planning session is persisted in PostgreSQL with its full checkpoint history for continuation.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A3743] whitespace-nowrap shrink-0"
        >
          New Trip Plan
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by destination, title, or thread ID"
            className="w-full rounded-lg border border-[#D1D5DB] bg-white py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#E5E7EB]/60 p-1">
          {(['all', 'completed', 'failed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#6B7280]">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F4C5C]" />
            <span>Loading saved threads...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="font-display text-base font-semibold text-[#111827]">
              {threads.length === 0 ? 'No saved trips yet' : 'No matching threads'}
            </h3>
            <p className="mt-1 text-sm text-[#6B7280]">
              {threads.length === 0
                ? 'Start your first natural-language travel request to generate flights, hotels, and an itinerary.'
                : 'Try clearing your search or status filter.'}
            </p>
            {threads.length === 0 ? (
              <button
                type="button"
                onClick={onCreateNew}
                className="mt-4 rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A3743]"
              >
                Create First Trip
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                  <th className="py-3 pl-5 pr-4">Thread ID</th>
                  <th className="py-3 pr-4">Trip</th>
                  <th className="py-3 pr-4">Scope</th>
                  <th className="py-3 pr-4 text-right">Budget</th>
                  <th className="py-3 pr-4 text-right">Checkpoints</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((t) => (
                  <tr
                    key={t.threadId}
                    className="transition-colors hover:bg-[#F9FAFB]"
                  >
                    <td className="py-3.5 pl-5 pr-4 font-mono text-xs text-[#0F4C5C]">
                      {t.threadId}
                    </td>
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        onClick={() => onOpenThread(t.threadId)}
                        className="text-left font-display font-semibold text-[#111827] hover:text-[#0F4C5C]"
                      >
                        {t.title}
                      </button>
                      <div className="mt-0.5 text-xs text-[#6B7280]">
                        {t.origin ? `${t.origin} → ` : ''}
                        {t.destination || 'Destination pending'}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-[#4B5563]">
                      {t.durationDays ? `${t.durationDays} days` : '—'}
                      {' · '}
                      {t.travelers ? `${t.travelers} pax` : '—'}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-[#111827] tabular-nums">
                      {t.budgetTarget
                        ? `${t.currency} ${Math.round(t.budgetTarget).toLocaleString()}`
                        : '—'}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-[#374151] tabular-nums">
                      {t.checkpointCount}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`text-xs font-medium capitalize ${
                          t.status === 'completed'
                            ? 'text-[#16A34A]'
                            : t.status === 'failed'
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenThread(t.threadId)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#0F4C5C] hover:text-[#0F4C5C]"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        {pendingDelete === t.threadId ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDelete(null);
                              onDeleteThread(t.threadId);
                            }}
                            className="rounded-md bg-[#DC2626] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#B91C1C]"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete thread ${t.threadId}`}
                            onClick={() => setPendingDelete(t.threadId)}
                            className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
