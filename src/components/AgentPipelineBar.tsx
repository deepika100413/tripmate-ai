import { Check, Loader2, AlertCircle, Globe } from 'lucide-react';
import { AGENT_PIPELINE, type WorkflowCheckpointDTO } from '../shared/types.ts';

interface AgentPipelineBarProps {
  activeAgentId: string | null;
  completedAgentIds: string[];
  failedAgentName: string | null;
  checkpoints: WorkflowCheckpointDTO[];
  isRunning: boolean;
  onSelectCheckpoint?: (checkpoint: WorkflowCheckpointDTO) => void;
}

export function AgentPipelineBar({
  activeAgentId,
  completedAgentIds,
  failedAgentName,
  checkpoints,
  isRunning,
  onSelectCheckpoint,
}: AgentPipelineBarProps) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#111827]">
            Multi-Agent Planning Pipeline
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Sequential state handoff with checkpoint persistence after each agent completes.
          </p>
        </div>
        <span className="font-mono text-xs text-[#6B7280] tabular-nums">
          {completedAgentIds.length} / {AGENT_PIPELINE.length} stages saved
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {AGENT_PIPELINE.map((agent) => {
          const cp = checkpoints.find(
            (item) => item.stepNumber === agent.stepNumber && item.status === 'completed',
          );
          const isCompleted = completedAgentIds.includes(agent.id) || Boolean(cp);
          const isActive = isRunning && activeAgentId === agent.id;
          const isFailed =
            !isRunning &&
            failedAgentName &&
            (failedAgentName === agent.name || failedAgentName === agent.id);

          const clickable = Boolean(cp && onSelectCheckpoint);

          return (
            <button
              key={agent.id}
              type="button"
              disabled={!clickable}
              onClick={() => cp && onSelectCheckpoint?.(cp)}
              className={`group flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                isActive
                  ? 'border-[#0F4C5C] bg-[#0F4C5C]/[0.04]'
                  : isFailed
                    ? 'border-[#DC2626]/40 bg-[#FEF2F2]/60'
                    : isCompleted
                      ? 'border-[#D1D5DB] bg-white hover:border-[#0F4C5C]/50 hover:bg-[#F9FAFB]'
                      : 'border-[#E5E7EB] bg-[#F9FAFB]/60 opacity-75'
              } ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums">
                  0{agent.stepNumber}
                </span>
                {isActive ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F4C5C]" />
                ) : isFailed ? (
                  <AlertCircle className="h-3.5 w-3.5 text-[#DC2626]" />
                ) : isCompleted ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                ) : agent.usesGrounding ? (
                  <Globe className="h-3.5 w-3.5 text-[#9CA3AF]" />
                ) : (
                  <span className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </div>

              <div className="mt-2 font-display text-xs font-semibold leading-snug text-[#111827]">
                {agent.name}
              </div>

              <div className="mt-1 text-[11px] leading-relaxed text-[#6B7280]">
                {isActive
                  ? 'Running now'
                  : isFailed
                    ? 'Failed — retry prompt'
                    : isCompleted && cp?.durationMs
                      ? `Saved · ${(cp.durationMs / 1000).toFixed(1)}s`
                      : agent.usesGrounding
                        ? 'Web search grounded'
                        : 'Structured reasoning'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
