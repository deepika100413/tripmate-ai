import { ArrowRight, CheckCircle2, Globe, Layers, ShieldCheck } from 'lucide-react';
import { AGENT_PIPELINE } from '../shared/types.ts';
import { ResilientImage } from './ResilientImage.tsx';

export interface StarterTrip {
  label: string;
  country: string;
  meta: string;
  prompt: string;
  image: string;
  imageAlt: string;
}

export const STARTER_TRIPS: StarterTrip[] = [
  {
    label: 'Kyoto Cultural Escape',
    country: 'Japan',
    meta: '5 days · 2 travelers · $2,400 USD',
    prompt:
      'Plan a 5-day cultural and culinary trip to Kyoto from Singapore in October for 2 adults with a mid-range budget around $2,400 USD. Prioritize historic neighborhoods, temples, local ramen and kaiseki dining, and easy transit.',
    image: '/src/assets/images/hero_kyoto_travel_1797953804773.jpg',
    imageAlt: 'Traditional wooden street and pagoda in Kyoto at golden hour',
  },
  {
    label: 'Santorini Coastal Break',
    country: 'Greece',
    meta: '4 days · 2 travelers · $2,800 USD',
    prompt:
      'Design a relaxed 4-day trip to Santorini, Greece from London in late May for 2 travelers with a mid-range budget of $2,800 USD. Include scenic caldera walks, cliffside village stays, sunset dining, and practical ferry or transfer guidance.',
    image: '/src/assets/images/dest_amalfi_coast_1797953805964.jpg',
    imageAlt: 'Whitewashed cliffside village overlooking the Aegean Sea in Santorini',
  },
  {
    label: 'Swiss Alps Rail Retreat',
    country: 'Switzerland',
    meta: '6 days · 2 travelers · $3,600 USD',
    prompt:
      'Create a 6-day scenic alpine trip to Zermatt and the Swiss Alps from Frankfurt in September for 2 adults with a budget around $3,600 USD. Focus on mountain rail passes, lake hikes, timber lodge accommodation, and Swiss regional food.',
    image: '/src/assets/images/dest_swiss_alps_1797953806204.jpg',
    imageAlt: 'Alpine lake reflecting snow-dusted peaks and timber lodge at sunrise',
  },
  {
    label: 'Tokyo Design & Food Week',
    country: 'Japan',
    meta: '5 days · 1 traveler · $1,900 USD',
    prompt:
      'Plan a solo 5-day architecture, coffee, and food trip to Tokyo from Seoul in November with a $1,900 USD mid-range budget. Prefer a quiet boutique hotel near Shinjuku or Shibuya transit, museums, specialty coffee shops, and izakaya dinners.',
    image: '/src/assets/images/dest_tokyo_hotel_1797953806356.jpg',
    imageAlt: 'Minimalist boutique hotel suite overlooking Tokyo city skyline at dusk',
  },
];

interface LandingViewProps {
  onSignIn: () => void;
  onSelectStarter: (prompt: string) => void;
  isAuthLoading: boolean;
  authError: string | null;
}

export function LandingView({
  onSignIn,
  onSelectStarter,
  isAuthLoading,
  authError,
}: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            TripMate AI
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#4B5563] md:flex">
            <a
              href="#destinations"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Destinations
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Agents
            </a>
            <a
              href="#curriculum"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Curriculum
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={isAuthLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A3743] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isAuthLoading ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">
        {authError ? (
          <div className="mb-8 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
            {authError}
          </div>
        ) : null}

        {/* Hero Split */}
        <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between py-2 lg:col-span-5">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#0F4C5C]">
                Multi-Agent Travel Planning Workspace
              </p>
              <h1
                className="mt-4 font-display text-4xl font-bold leading-[1.1] tracking-tight text-[#111827] md:text-[2.85rem]"
                style={{ textWrap: 'balance' }}
              >
                Turn one sentence into a complete, budget-aware travel plan.
              </h1>
              <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-[#4B5563]">
                Describe where you want to go, when, and your target budget. Five
                coordinated AI agents research grounded flights and hotels, map your
                day-by-day itinerary, model expenses, and save every checkpoint to
                PostgreSQL so you can refine any trip later.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isAuthLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C5C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A3743] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <span>Start Planning</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#workflow"
                className="px-2 py-2 text-sm font-medium text-[#374151] underline decoration-[#D1D5DB] underline-offset-4 transition-colors hover:text-[#111827] hover:decoration-[#111827] whitespace-nowrap shrink-0"
              >
                View agent workflow
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
              <ResilientImage
                src="/src/assets/images/hero_kyoto_travel_1797953804773.jpg"
                alt="Historic Kyoto street lined with timber townhouses leading toward a pagoda at golden hour"
                className="h-full w-full object-cover"
                fallbackLabel="Kyoto, Japan"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6">
                <p className="text-xs font-medium text-white/80">
                  Kyoto, Japan · 5-day sample itinerary
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-white">
                  Flights, neighborhoods, daily routing, and itemized budget unified in one thread.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Full-width 4-column capability strip */}
        <section className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#E5E7EB] sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white p-5">
            <Globe className="h-4 w-4 text-[#0F4C5C]" />
            <div className="mt-3 font-display text-sm font-semibold text-[#111827]">
              Grounded Web Research
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Flight routes and hotel options cite real web search sources.
            </p>
          </div>
          <div className="bg-white p-5">
            <Layers className="h-4 w-4 text-[#0F4C5C]" />
            <div className="mt-3 font-display text-sm font-semibold text-[#111827]">
              5 Specialized Agents
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Dedicated reasoning steps for intake, flights, stays, schedule, and budget.
            </p>
          </div>
          <div className="bg-white p-5">
            <CheckCircle2 className="h-4 w-4 text-[#0F4C5C]" />
            <div className="mt-3 font-display text-sm font-semibold text-[#111827]">
              Thread Checkpointing
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Every stage snapshot persists in PostgreSQL under a unique thread ID.
            </p>
          </div>
          <div className="bg-white p-5">
            <ShieldCheck className="h-4 w-4 text-[#0F4C5C]" />
            <div className="mt-3 font-display text-sm font-semibold text-[#111827]">
              Schema Validation
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Strict input checks ensure clean dates, traveler counts, and budgets.
            </p>
          </div>
        </section>

        {/* Starter Destination Prompts */}
        <section id="destinations" className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
                Starter Travel Prompts
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Choose a curated prompt to prefill the planner and sign in to run the multi-agent workflow.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STARTER_TRIPS.slice(1).map((trip) => (
              <button
                key={trip.label}
                type="button"
                onClick={() => onSelectStarter(trip.prompt)}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white text-left transition-colors hover:border-[#0F4C5C]/50"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6]">
                  <ResilientImage
                    src={trip.image}
                    alt={trip.imageAlt}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    fallbackLabel={trip.label}
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="text-xs text-[#6B7280]">
                    {trip.country} · {trip.meta}
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-[#111827]">
                    {trip.label}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4B5563]">
                    {trip.prompt}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F4C5C]">
                    Use this prompt
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Agent Workflow */}
        <section id="workflow" className="mt-16">
          <div className="border-b border-[#E5E7EB] pb-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
              How the Multi-Agent Workflow Coordinates
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              Each specialist receives the validated state from the previous stage and commits a checkpoint to PostgreSQL.
            </p>
          </div>

          <div className="mt-6 divide-y divide-[#E5E7EB] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            {AGENT_PIPELINE.map((agent) => (
              <div
                key={agent.id}
                className="grid grid-cols-1 gap-2 px-6 py-4 md:grid-cols-12 md:items-center md:gap-6"
              >
                <div className="font-mono text-xs text-[#6B7280] tabular-nums md:col-span-1">
                  0{agent.stepNumber}
                </div>
                <div className="font-display text-sm font-semibold text-[#111827] md:col-span-3">
                  {agent.name}
                </div>
                <div className="text-xs text-[#6B7280] md:col-span-3">{agent.role}</div>
                <div className="text-sm text-[#4B5563] md:col-span-5">{agent.description}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Curriculum Objectives */}
        <section id="curriculum" className="mt-16">
          <div className="border-b border-[#E5E7EB] pb-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
              Built Around Five System Objectives
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Multi-Agent Architecture',
                body: 'Clear separation of responsibilities connecting LLM reasoning, web search grounding, PostgreSQL persistence, and REST APIs.',
              },
              {
                num: '02',
                title: 'Request Validation & NLP',
                body: 'Natural-language prompts are validated through strict schemas and transformed into structured trip briefs with airport codes and budgets.',
              },
              {
                num: '03',
                title: 'Workflow Checkpointing',
                body: 'Every agent writes a JSON state snapshot to PostgreSQL under a unique thread ID for session continuation and refinement.',
              },
              {
                num: '04',
                title: 'Structured Web Workspace',
                body: 'Dedicated views for flights, accommodation, daily itineraries, itemized budgets, citations, and conversational refinements.',
              },
              {
                num: '05',
                title: 'Evaluation & Verification',
                body: 'Live schema testing, checkpoint inspection, error capture, and full Markdown/JSON plan exports ready for review.',
              },
            ].map((obj) => (
              <div key={obj.num} className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <div className="font-mono text-xs text-[#0F4C5C] tabular-nums">{obj.num}</div>
                <h3 className="mt-2 font-display text-base font-semibold text-[#111827]">
                  {obj.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">{obj.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-20 border-t border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#6B7280]">
          <span>TripMate AI · Multi-Agent Travel Planning Workspace</span>
          <span>Sign in with Google to persist travel threads and checkpoints.</span>
        </div>
      </footer>
    </div>
  );
}
