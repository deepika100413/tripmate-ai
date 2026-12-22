import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Compass,
  FolderKanban,
  Layers,
  Plus,
  LogOut,
  Download,
  FileJson,
  Loader2,
  SlidersHorizontal,
  ArrowRight,
  Menu,
  X,
} from 'lucide-react';
import {
  AGENT_PIPELINE,
  type ThreadMessageDTO,
  type TripPlan,
  type TripThreadDetailDTO,
  type TripThreadSummaryDTO,
  type WorkflowCheckpointDTO,
} from './shared/types.ts';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { LandingView, STARTER_TRIPS } from './components/LandingView.tsx';
import { AgentPipelineBar } from './components/AgentPipelineBar.tsx';
import {
  BudgetView,
  FlightsView,
  HotelsView,
  ItineraryView,
  OverviewView,
  RefineView,
} from './components/PlanViews.tsx';
import { SavedThreadsView } from './components/SavedThreadsView.tsx';
import { ArchitectureView } from './components/ArchitectureView.tsx';
import { exportPlanAsJson, exportPlanAsMarkdown } from './utils/exportPlan.ts';

type WorkspaceSection = 'planner' | 'threads' | 'architecture';
type PlanTab = 'overview' | 'flights' | 'hotels' | 'itinerary' | 'budget' | 'refine';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<WorkspaceSection>('planner');
  const [planTab, setPlanTab] = useState<PlanTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Saved threads from PostgreSQL
  const [threads, setThreads] = useState<TripThreadSummaryDTO[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState(false);

  // Active thread & streaming state
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<Partial<TripPlan> | null>(null);
  const [activeCheckpoints, setActiveCheckpoints] = useState<WorkflowCheckpointDTO[]>([]);
  const [activeMessages, setActiveMessages] = useState<ThreadMessageDTO[]>([]);
  const [selectedCheckpoint, setSelectedCheckpoint] =
    useState<WorkflowCheckpointDTO | null>(null);
  const [activeThreadDetail, setActiveThreadDetail] =
    useState<TripThreadDetailDTO | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [completedAgentIds, setCompletedAgentIds] = useState<string[]>([]);
  const [failedAgentName, setFailedAgentName] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);

  // Composer inputs
  const [prompt, setPrompt] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [travelers, setTravelers] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [budgetTier, setBudgetTier] = useState<'' | 'budget' | 'mid-range' | 'luxury'>('');

  const loadThreads = useCallback(async () => {
    setIsLoadingThreads(true);
    try {
      const res = await authFetch('/api/threads');
      if (!res.ok) throw new Error('Unable to load saved trips.');
      const data = await res.json();
      setThreads(Array.isArray(data.threads) ? data.threads : []);
    } catch (err) {
      console.error('Failed to load threads:', err);
    } finally {
      setIsLoadingThreads(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await authFetch('/api/auth/me');
        } catch (err) {
          console.error('Profile sync failed:', err);
        }
        await loadThreads();
      } else {
        setThreads([]);
        setActiveThreadId(null);
        setActivePlan(null);
        setActiveCheckpoints([]);
        setActiveMessages([]);
        setActiveThreadDetail(null);
      }
    });
    return () => unsubscribe();
  }, [loadThreads]);

  const handleSignIn = async () => {
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(message);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSelectStarter = async (starterPrompt: string) => {
    setPrompt(starterPrompt);
    if (!user) {
      await handleSignIn();
    } else {
      setSection('planner');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setSection('planner');
  };

  const startNewTrip = () => {
    setActiveThreadId(null);
    setActivePlan(null);
    setActiveCheckpoints([]);
    setActiveMessages([]);
    setActiveThreadDetail(null);
    setSelectedCheckpoint(null);
    setCompletedAgentIds([]);
    setRunningAgentId(null);
    setFailedAgentName(null);
    setWorkflowError(null);
    setPlanTab('overview');
    setSection('planner');
    setMobileMenuOpen(false);
  };

  const openThread = async (threadId: string) => {
    setWorkflowError(null);
    setFailedAgentName(null);
    setMobileMenuOpen(false);
    try {
      const res = await authFetch(`/api/threads/${encodeURIComponent(threadId)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load this travel thread.');
      }
      const data = await res.json();
      const detail = data.thread as TripThreadDetailDTO;
      setActiveThreadDetail(detail);
      setActiveThreadId(detail.threadId);
      setPrompt(detail.rawPrompt);
      setActivePlan(detail.latestPlanJson);
      setActiveCheckpoints(detail.checkpoints);
      setActiveMessages(detail.messages);
      setSelectedCheckpoint(detail.checkpoints[detail.checkpoints.length - 1] ?? null);
      const completedIds = detail.checkpoints
        .filter((cp) => cp.status === 'completed' && cp.stepNumber >= 1 && cp.stepNumber <= 5)
        .map((cp): string | undefined => AGENT_PIPELINE[cp.stepNumber - 1]?.id)
        .filter((id): id is string => Boolean(id));
      setCompletedAgentIds(Array.from(new Set(completedIds)));
      setRunningAgentId(null);
      setPlanTab('overview');
      setSection('planner');
    } catch (err) {
      setWorkflowError(err instanceof Error ? err.message : 'Unable to open thread.');
    }
  };

  const deleteThread = async (threadId: string) => {
    try {
      const res = await authFetch(`/api/threads/${encodeURIComponent(threadId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Unable to delete thread.');
      setThreads((prev) => prev.filter((t) => t.threadId !== threadId));
      if (activeThreadId === threadId) {
        startNewTrip();
      }
    } catch (err) {
      setWorkflowError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (cleaned.length < 10 || isRunning) {
      if (cleaned.length < 10) {
        setWorkflowError('Please describe your trip in at least 10 characters.');
      }
      return;
    }

    setWorkflowError(null);
    setFailedAgentName(null);
    setCompletedAgentIds([]);
    setActiveCheckpoints([]);
    setActiveMessages([]);
    setActivePlan(null);
    setActiveThreadDetail(null);
    setSelectedCheckpoint(null);
    setRunningAgentId(AGENT_PIPELINE[0].id);
    setIsRunning(true);
    setPlanTab('overview');

    const payload: Record<string, unknown> = { prompt: cleaned };
    if (origin.trim()) payload.origin = origin.trim();
    if (destination.trim()) payload.destination = destination.trim();
    if (startDate.trim()) payload.startDate = startDate.trim();
    if (durationDays.trim()) payload.durationDays = Number(durationDays);
    if (travelers.trim()) payload.travelers = Number(travelers);
    if (budgetAmount.trim()) payload.budgetAmount = Number(budgetAmount);
    if (currency.trim()) payload.currency = currency.trim();
    if (budgetTier) payload.budgetTier = budgetTier;

    try {
      const res = await authFetch('/api/threads/plan', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not start travel planning workflow.');
      }

      if (!res.body) {
        throw new Error('Streaming response body missing.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const line = chunk
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const rawJson = line.slice(5).trim();
          if (!rawJson) continue;

          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(rawJson);
          } catch {
            continue;
          }

          if (evt.type === 'thread_started' && typeof evt.threadId === 'string') {
            setActiveThreadId(evt.threadId);
          } else if (evt.type === 'agent_started' && typeof evt.agentId === 'string') {
            setRunningAgentId(evt.agentId);
          } else if (evt.type === 'agent_completed') {
            const agentId = evt.agentId as string;
            const cp = evt.checkpoint as WorkflowCheckpointDTO;
            const partial = evt.partialPlan as Partial<TripPlan>;
            setCompletedAgentIds((prev) =>
              prev.includes(agentId) ? prev : [...prev, agentId],
            );
            setActiveCheckpoints((prev) => [...prev, cp]);
            setSelectedCheckpoint(cp);
            setActivePlan((prev) => ({ ...(prev ?? {}), ...partial }));
          } else if (evt.type === 'workflow_completed') {
            const finalPlan = evt.plan as TripPlan;
            const completedThreadId = evt.threadId as string;
            setActivePlan(finalPlan);
            setRunningAgentId(null);
            await loadThreads();
            // Load full synced detail (includes messages & exact IDs)
            try {
              const detailRes = await authFetch(
                `/api/threads/${encodeURIComponent(completedThreadId)}`,
              );
              if (detailRes.ok) {
                const detailData = await detailRes.json();
                setActiveThreadDetail(detailData.thread);
                setActiveMessages(detailData.thread.messages || []);
                setActiveCheckpoints(detailData.thread.checkpoints || []);
              }
            } catch {
              // Keep streamed state if reload fails
            }
          } else if (evt.type === 'workflow_error') {
            setWorkflowError(
              typeof evt.error === 'string'
                ? evt.error
                : 'An agent encountered an error.',
            );
            setFailedAgentName(
              typeof evt.failedAgent === 'string' ? evt.failedAgent : null,
            );
            setRunningAgentId(null);
            await loadThreads();
          }
        }
      }
    } catch (err) {
      setWorkflowError(
        err instanceof Error ? err.message : 'Unable to complete planning workflow.',
      );
      setRunningAgentId(null);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRefine = async (message: string) => {
    if (!activeThreadId || isRefining) return;
    setIsRefining(true);
    setWorkflowError(null);
    try {
      const res = await authFetch(
        `/api/threads/${encodeURIComponent(activeThreadId)}/refine`,
        {
          method: 'POST',
          body: JSON.stringify({ message }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not refine this travel plan.');
      }
      const updated = data.thread as TripThreadDetailDTO;
      setActiveThreadDetail(updated);
      setActivePlan(updated.latestPlanJson);
      setActiveCheckpoints(updated.checkpoints);
      setActiveMessages(updated.messages);
      setSelectedCheckpoint(data.checkpoint as WorkflowCheckpointDTO);
      await loadThreads();
    } catch (err) {
      setWorkflowError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setIsRefining(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] text-sm text-[#4B5563]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F4C5C]" />
        Loading TripMate AI...
      </div>
    );
  }

  if (!user) {
    return (
      <LandingView
        onSignIn={handleSignIn}
        onSelectStarter={handleSelectStarter}
        isAuthLoading={isAuthLoading}
        authError={authError}
      />
    );
  }

  const fullPlan =
    activePlan &&
    activePlan.brief &&
    activePlan.flights &&
    activePlan.hotels &&
    activePlan.itinerary &&
    activePlan.budget &&
    activePlan.recommendations
      ? (activePlan as TripPlan)
      : null;

  const navItems: Array<{
    id: WorkspaceSection;
    label: string;
    icon: typeof Compass;
    count?: number;
  }> = [
    { id: 'planner', label: 'Trip Planner', icon: Compass },
    { id: 'threads', label: 'Saved Threads', icon: FolderKanban, count: threads.length },
    { id: 'architecture', label: 'Architecture', icon: Layers },
  ];

  const breadcrumbLabel =
    section === 'planner'
      ? activeThreadId
        ? `Planner / ${activeThreadId}`
        : 'Planner / New Trip'
      : section === 'threads'
        ? 'Saved Threads'
        : 'Architecture & Checkpoints';

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[256px] shrink-0 flex-col border-r border-[#E5E7EB] bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-[#E5E7EB] px-6">
          <button
            type="button"
            onClick={() => setSection('planner')}
            className="font-display text-lg font-bold tracking-tight text-[#111827]"
          >
            TripMate AI
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#0F4C5C]/[0.08] text-[#0F4C5C]'
                    : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 ? (
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}

          {threads.length > 0 ? (
            <div className="mt-6 border-t border-[#E5E7EB] pt-4">
              <div className="px-3 text-xs font-medium text-[#6B7280]">Recent Threads</div>
              <div className="mt-2 space-y-0.5">
                {threads.slice(0, 6).map((t) => (
                  <button
                    key={t.threadId}
                    type="button"
                    onClick={() => openThread(t.threadId)}
                    className={`block w-full truncate rounded-md px-3 py-2 text-left text-xs transition-colors ${
                      activeThreadId === t.threadId && section === 'planner'
                        ? 'bg-[#F3F4F6] font-medium text-[#111827]'
                        : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]'
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </nav>

        <div className="border-t border-[#E5E7EB] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#111827]">
                {user.displayName || 'Traveler'}
              </div>
              <div className="truncate text-[11px] text-[#6B7280]">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="rounded-md p-2 text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-[264px] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-5">
              <span className="font-display text-lg font-bold text-[#111827]">
                TripMate AI
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-[#0F4C5C]/[0.08] text-[#0F4C5C]'
                        : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#E5E7EB] p-4">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out ({user.email})</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white px-5 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate font-mono text-xs text-[#6B7280]">
              {breadcrumbLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {fullPlan && activeThreadId && section === 'planner' ? (
              <>
                <button
                  type="button"
                  onClick={() => exportPlanAsMarkdown(activeThreadId, fullPlan)}
                  className="hidden items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] sm:inline-flex whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Markdown</span>
                </button>
                {activeThreadDetail ? (
                  <button
                    type="button"
                    onClick={() => exportPlanAsJson(activeThreadDetail)}
                    className="hidden items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] sm:inline-flex whitespace-nowrap shrink-0"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                ) : null}
              </>
            ) : null}

            <button
              type="button"
              onClick={startNewTrip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0A3743] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Trip</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 md:px-8">
          {workflowError ? (
            <div className="mb-6 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {workflowError}
            </div>
          ) : null}

          {section === 'planner' ? (
            <div className="space-y-6">
              {/* Travel Request Composer */}
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h1 className="font-display text-xl font-bold tracking-tight text-[#111827]">
                      {activePlan?.brief?.title || 'Plan Your Next Trip'}
                    </h1>
                    <p className="mt-0.5 text-sm text-[#6B7280]">
                      {activePlan?.brief
                        ? `${activePlan.brief.origin} (${activePlan.brief.originAirportCode}) → ${activePlan.brief.destination} (${activePlan.brief.destinationAirportCode}) · ${activePlan.brief.durationDays} days · ${activePlan.brief.travelers} traveler(s) · ${activePlan.brief.currency} ${activePlan.brief.budgetTarget.toLocaleString()}`
                        : 'Describe your trip in plain language. Five agents will research flights, stays, daily itineraries, and costs.'}
                    </p>
                  </div>

                  {!activePlan ? (
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{showAdvanced ? 'Hide parameters' : 'Optional parameters'}</span>
                    </button>
                  ) : null}
                </div>

                {!activePlan || isRunning ? (
                  <form onSubmit={handlePlanSubmit} className="mt-4 space-y-4">
                    <textarea
                      rows={3}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      disabled={isRunning}
                      placeholder="e.g. Plan a 5-day cultural and food trip to Kyoto from Singapore in October for 2 adults with a mid-range budget around $2,400 USD."
                      className="w-full resize-none rounded-lg border border-[#D1D5DB] bg-white px-4 py-3 text-sm leading-relaxed text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15 disabled:bg-[#F9FAFB]"
                    />

                    {showAdvanced && !isRunning ? (
                      <div className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                        <input
                          type="text"
                          value={origin}
                          onChange={(e) => setOrigin(e.target.value)}
                          placeholder="Origin city (optional)"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder="Destination (optional)"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          placeholder="Month or dates (optional)"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={durationDays}
                          onChange={(e) => setDurationDays(e.target.value)}
                          placeholder="Days (e.g. 5)"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={16}
                          value={travelers}
                          onChange={(e) => setTravelers(e.target.value)}
                          placeholder="Travelers (e.g. 2)"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={100}
                          value={budgetAmount}
                          onChange={(e) => setBudgetAmount(e.target.value)}
                          placeholder="Target budget"
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F4C5C] focus:outline-none"
                        />
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none"
                        >
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                          <option value="GBP">GBP</option>
                          <option value="SGD">SGD</option>
                          <option value="INR">INR</option>
                          <option value="JPY">JPY</option>
                          <option value="AUD">AUD</option>
                        </select>
                        <select
                          value={budgetTier}
                          onChange={(e) =>
                            setBudgetTier(
                              e.target.value as '' | 'budget' | 'mid-range' | 'luxury',
                            )
                          }
                          className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none"
                        >
                          <option value="">Budget tier (auto)</option>
                          <option value="budget">Budget</option>
                          <option value="mid-range">Mid-range</option>
                          <option value="luxury">Luxury</option>
                        </select>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        {!isRunning && !prompt.trim()
                          ? STARTER_TRIPS.slice(0, 3).map((s) => (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => setPrompt(s.prompt)}
                                className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs text-[#374151] transition-colors hover:border-[#0F4C5C]/40 hover:bg-white"
                              >
                                {s.label}
                              </button>
                            ))
                          : null}
                      </div>

                      <button
                        type="submit"
                        disabled={isRunning || prompt.trim().length < 10}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C5C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A3743] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {isRunning ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Running Agents...</span>
                          </>
                        ) : (
                          <>
                            <span>Generate Travel Plan</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                ) : null}
              </section>

              {/* Agent Pipeline Stepper */}
              {isRunning || activeCheckpoints.length > 0 || failedAgentName ? (
                <AgentPipelineBar
                  activeAgentId={runningAgentId}
                  completedAgentIds={completedAgentIds}
                  failedAgentName={failedAgentName}
                  checkpoints={activeCheckpoints}
                  isRunning={isRunning}
                  onSelectCheckpoint={(cp) => {
                    setSelectedCheckpoint(cp);
                    setSection('architecture');
                  }}
                />
              ) : null}

              {/* Structured Tabbed Output */}
              {activePlan?.brief ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E5E7EB]/60 p-1">
                      {(
                        [
                          { id: 'overview', label: 'Overview' },
                          { id: 'flights', label: 'Flights' },
                          { id: 'hotels', label: 'Hotels' },
                          { id: 'itinerary', label: 'Itinerary' },
                          { id: 'budget', label: 'Budget' },
                          { id: 'refine', label: 'Refine & Chat' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPlanTab(tab.id)}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            planTab === tab.id
                              ? 'bg-white text-[#111827] shadow-sm'
                              : 'text-[#4B5563] hover:text-[#111827]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {activeThreadId ? (
                      <button
                        type="button"
                        onClick={() => setSection('architecture')}
                        className="font-mono text-xs text-[#6B7280] underline decoration-[#D1D5DB] underline-offset-4 hover:text-[#0F4C5C]"
                      >
                        Inspect {activeCheckpoints.length} checkpoint(s)
                      </button>
                    ) : null}
                  </div>

                  {planTab === 'overview' ? (
                    <OverviewView plan={activePlan as TripPlan} />
                  ) : null}
                  {planTab === 'flights' ? (
                    <FlightsView plan={activePlan as TripPlan} />
                  ) : null}
                  {planTab === 'hotels' ? (
                    <HotelsView plan={activePlan as TripPlan} />
                  ) : null}
                  {planTab === 'itinerary' ? (
                    <ItineraryView plan={activePlan as TripPlan} />
                  ) : null}
                  {planTab === 'budget' ? (
                    <BudgetView plan={activePlan as TripPlan} />
                  ) : null}
                  {planTab === 'refine' && activeThreadId ? (
                    <RefineView
                      threadId={activeThreadId}
                      messages={activeMessages}
                      isRefining={isRefining}
                      onSendRefinement={handleRefine}
                    />
                  ) : planTab === 'refine' ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
                      Wait for the initial multi-agent run to finish before sending refinements.
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : section === 'threads' ? (
            <SavedThreadsView
              threads={threads}
              isLoading={isLoadingThreads}
              onOpenThread={openThread}
              onDeleteThread={deleteThread}
              onCreateNew={startNewTrip}
            />
          ) : (
            <ArchitectureView
              threadId={activeThreadId}
              checkpoints={activeCheckpoints}
              selectedCheckpoint={selectedCheckpoint}
              onSelectCheckpoint={setSelectedCheckpoint}
            />
          )}
        </main>
      </div>
    </div>
  );
}
