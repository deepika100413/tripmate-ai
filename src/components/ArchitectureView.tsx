import { useState } from 'react';
import { ArrowRight, CheckCircle2, AlertCircle, Database, Globe } from 'lucide-react';
import { AGENT_PIPELINE, type WorkflowCheckpointDTO } from '../shared/types.ts';

interface ArchitectureViewProps {
  threadId: string | null;
  checkpoints: WorkflowCheckpointDTO[];
  selectedCheckpoint: WorkflowCheckpointDTO | null;
  onSelectCheckpoint: (cp: WorkflowCheckpointDTO) => void;
}

const CURRICULUM_OBJECTIVES = [
  {
    num: '01',
    title: 'Analyse Requirements & Multi-Agent Architecture',
    detail: 'Five specialized agents communicate over shared typed state with web search grounding and PostgreSQL persistence.',
    skills: 'Generative AI · LLMs · Google Cloud Platform · System Architecture',
  },
  {
    num: '02',
    title: 'Natural-Language Processing & Validation',
    detail: 'Zod schemas validate user inputs, airport codes, dates, traveler counts, and currency targets before LLM orchestration.',
    skills: 'Prompt Engineering · NLP · Schema Validation · REST API Design',
  },
  {
    num: '03',
    title: 'Multi-Agent Workflow Orchestration & Checkpointing',
    detail: 'Sequential state snapshots persist to PostgreSQL under unique thread IDs enabling refinement and session continuation.',
    skills: 'Agent Orchestration · State Graphs · PostgreSQL Checkpointing',
  },
  {
    num: '04',
    title: 'Web-Based Travel Planning Application',
    detail: 'Responsive React workspace presenting flights, stays, day-by-day itineraries, SVG budget breakdowns, and source citations.',
    skills: 'Frontend Integration · Streaming SSE · Accessible Design',
  },
  {
    num: '05',
    title: 'Evaluate, Test & Inspect Reliability',
    detail: 'Live request validation tester, per-agent checkpoint duration metrics, error checkpoint capture, and JSON/Markdown exports.',
    skills: 'Input Validation · End-to-End Testing · Error Handling',
  },
];

export function ArchitectureView({
  threadId,
  checkpoints,
  selectedCheckpoint,
  onSelectCheckpoint,
}: ArchitectureViewProps) {
  const [testPrompt, setTestPrompt] = useState(
    '5-day food and architecture trip to Kyoto from Singapore in October for 2 adults, $2400 USD budget',
  );
  const [testDays, setTestDays] = useState('5');
  const [testTravelers, setTestTravelers] = useState('2');
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    message: string;
    payload?: unknown;
  } | null>(null);

  const runValidationTest = async () => {
    try {
      const res = await fetch('/api/validate-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: testPrompt,
          durationDays: Number(testDays),
          travelers: Number(testTravelers),
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setValidationResult({
          valid: true,
          message: 'Schema validation passed. Request is ready for Agent 01.',
          payload: data.data,
        });
      } else {
        setValidationResult({
          valid: false,
          message:
            (data.issues || [])
              .map((i: { field: string; message: string }) => `${i.field}: ${i.message}`)
              .join(' · ') || 'Validation failed.',
        });
      }
    } catch {
      setValidationResult({
        valid: false,
        message: 'Could not reach validation endpoint.',
      });
    }
  };

  const activeCp = selectedCheckpoint ?? checkpoints[checkpoints.length - 1] ?? null;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
          Architecture & Checkpoint Inspector
        </h2>
        <p className="mt-1 text-sm text-[#6B7280]">
          Inspect the five-agent workflow topology, curriculum alignment, live request validation, and saved PostgreSQL state snapshots.
        </p>
      </div>

      {/* Multi-agent architecture diagram */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <h3 className="font-display text-sm font-semibold text-[#111827]">
          Orchestration Topology & Shared State Flow
        </h3>
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-stretch">
          {AGENT_PIPELINE.map((agent, idx) => (
            <div key={agent.id} className="flex flex-1 items-center gap-2">
              <div className="flex h-full w-full flex-col justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-[#0F4C5C] tabular-nums">
                      Agent 0{agent.stepNumber}
                    </span>
                    {agent.usesGrounding ? (
                      <Globe className="h-3.5 w-3.5 text-[#0F4C5C]" />
                    ) : (
                      <Database className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    )}
                  </div>
                  <div className="mt-2 font-display text-sm font-semibold text-[#111827]">
                    {agent.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                    {agent.role}
                  </p>
                </div>
                <div className="mt-3 border-t border-[#E5E7EB] pt-2 text-[11px] text-[#6B7280]">
                  {agent.usesGrounding ? 'Google Search + JSON' : 'Structured JSON'} · Checkpoint saved
                </div>
              </div>
              {idx < AGENT_PIPELINE.length - 1 ? (
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#9CA3AF] lg:block" />
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {/* Checkpoint Timeline & Snapshot Viewer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              Thread Checkpoints
            </h3>
            <span className="font-mono text-xs text-[#6B7280]">
              {threadId || 'No active thread'}
            </span>
          </div>

          {checkpoints.length === 0 ? (
            <p className="mt-4 text-sm text-[#6B7280]">
              Run a travel plan or open a saved thread to inspect PostgreSQL state snapshots at every agent step.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB]">
              {checkpoints.map((cp) => {
                const isSelected = activeCp?.id === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onSelectCheckpoint(cp)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isSelected ? 'bg-[#0F4C5C]/[0.06]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-[#111827] tabular-nums">
                        Step {cp.stepNumber} · {cp.agentName}
                      </span>
                      <span
                        className={`text-[11px] font-medium capitalize ${
                          cp.status === 'completed' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {cp.status}
                      </span>
                    </div>
                    {cp.summary ? (
                      <p className="mt-1 line-clamp-2 text-xs text-[#4B5563]">{cp.summary}</p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-7">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              State Snapshot JSON
            </h3>
            {activeCp?.durationMs ? (
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                {(activeCp.durationMs / 1000).toFixed(2)}s
              </span>
            ) : null}
          </div>

          {activeCp ? (
            <pre className="mt-4 max-h-[360px] overflow-auto rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 font-mono text-xs leading-relaxed text-[#1F2937]">
              {JSON.stringify(activeCp.stateSnapshot, null, 2)}
            </pre>
          ) : (
            <div className="mt-4 flex h-[220px] items-center justify-center rounded-lg border border-dashed border-[#D1D5DB] text-xs text-[#6B7280]">
              Select a checkpoint on the left to inspect its serialized workflow state.
            </div>
          )}
        </div>
      </div>

      {/* Live Input Validation Tester */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <h3 className="font-display text-base font-semibold text-[#111827]">
          Input Schema Validator Test
        </h3>
        <p className="mt-0.5 text-xs text-[#6B7280]">
          Test the live validation endpoint used before launching the multi-agent pipeline (try entering fewer than 10 characters or 0 travelers).
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="mb-1 block text-xs font-medium text-[#374151]">
              Travel Prompt
            </label>
            <input
              type="text"
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#374151]">
              Days (1–30)
            </label>
            <input
              type="number"
              value={testDays}
              onChange={(e) => setTestDays(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#374151]">
              Travelers (1–16)
            </label>
            <input
              type="number"
              value={testTravelers}
              onChange={(e) => setTestTravelers(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15"
            />
          </div>
          <div className="flex items-end md:col-span-2">
            <button
              type="button"
              onClick={runValidationTest}
              className="w-full rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A3743]"
            >
              Validate
            </button>
          </div>
        </div>

        {validationResult ? (
          <div
            className={`mt-4 flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
              validationResult.valid
                ? 'border-[#16A34A]/30 bg-[#F0FDF4] text-[#166534]'
                : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {validationResult.valid ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{validationResult.message}</span>
          </div>
        ) : null}
      </div>

      {/* Course Curriculum Matrix */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] px-6 py-4">
          <h3 className="font-display text-base font-semibold text-[#111827]">
            Course Curriculum Alignment
          </h3>
        </div>
        <div className="divide-y divide-[#E5E7EB]">
          {CURRICULUM_OBJECTIVES.map((obj) => (
            <div key={obj.num} className="grid grid-cols-1 gap-2 px-6 py-4 md:grid-cols-12">
              <div className="font-mono text-xs text-[#0F4C5C] tabular-nums md:col-span-1">
                {obj.num}
              </div>
              <div className="font-display text-sm font-semibold text-[#111827] md:col-span-4">
                {obj.title}
              </div>
              <div className="text-sm text-[#4B5563] md:col-span-4">{obj.detail}</div>
              <div className="text-xs text-[#6B7280] md:col-span-3">{obj.skills}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
