import type { TripPlan, TripThreadDetailDTO } from '../shared/types.ts';

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'trip-plan';
}

export function exportPlanAsJson(thread: TripThreadDetailDTO) {
  const payload = {
    threadId: thread.threadId,
    title: thread.title,
    exportedAt: new Date().toISOString(),
    plan: thread.latestPlanJson,
    checkpointCount: thread.checkpoints.length,
    checkpoints: thread.checkpoints.map((cp) => ({
      stepNumber: cp.stepNumber,
      agentName: cp.agentName,
      status: cp.status,
      summary: cp.summary,
      durationMs: cp.durationMs,
      createdAt: cp.createdAt,
    })),
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `${thread.threadId.toLowerCase()}-${slugify(thread.title)}.json`,
    'application/json;charset=utf-8',
  );
}

export function exportPlanAsMarkdown(threadId: string, plan: TripPlan) {
  const lines: string[] = [];
  const { brief, flights, hotels, itinerary, budget, recommendations, sources } = plan;

  lines.push(`# ${brief.title}`);
  lines.push(`Thread ID: ${threadId} · Version ${plan.refinementVersion}`);
  lines.push('');
  lines.push(`- **Route**: ${brief.origin} (${brief.originAirportCode}) → ${brief.destination} (${brief.destinationAirportCode}), ${brief.country}`);
  lines.push(`- **Dates / Window**: ${brief.startDateLabel} (${brief.durationDays} days)`);
  lines.push(`- **Travelers**: ${brief.travelers}`);
  lines.push(`- **Budget Tier**: ${brief.budgetTier} · Target: ${brief.currency} ${brief.budgetTarget.toLocaleString()}`);
  lines.push('');
  lines.push('## Executive Summary');
  lines.push(recommendations.executiveSummary);
  lines.push('');

  lines.push('## Flight Options');
  for (const f of flights.options) {
    lines.push(
      `- **${f.airline} (${f.flightCode})** — ${f.route} · ${f.departureTime} → ${f.arrivalTime} · ${f.duration} · ${f.stops} · Est. ${brief.currency} ${f.estimatedTotalPrice.toLocaleString()} total (${f.bestFor})`,
    );
  }
  lines.push('');

  lines.push('## Accommodation Options');
  for (const h of hotels.options) {
    lines.push(
      `- **${h.name}** (${h.neighborhood}) — ${brief.currency} ${h.nightlyRate.toLocaleString()}/night · Total est. ${brief.currency} ${h.totalStayEstimate.toLocaleString()} · ${h.whyRecommended}`,
    );
  }
  lines.push('');

  lines.push('## Day-by-Day Itinerary');
  for (const day of itinerary.days) {
    lines.push(`### Day ${day.day}: ${day.title}`);
    lines.push(`Focus: ${day.neighborhoodFocus} · Est. daily spend: ${brief.currency} ${day.dailyEstimatedSpend.toLocaleString()}`);
    lines.push('');
    for (const act of day.activities) {
      lines.push(
        `- **${act.timeOfDay} (${act.timeSlot}) — ${act.title}** (${act.location}): ${act.description} [Est. ${brief.currency} ${act.estimatedCost.toLocaleString()}]`,
      );
    }
    lines.push(`- Dining highlight: ${day.mealHighlight}`);
    lines.push(`- Local tip: ${day.localTip}`);
    lines.push('');
  }

  lines.push('## Budget Breakdown');
  lines.push(`Target: ${budget.currency} ${budget.targetBudget.toLocaleString()} · Estimated Total: ${budget.currency} ${budget.estimatedTotal.toLocaleString()} (${budget.withinBudget ? 'Within budget' : 'Over target'})`);
  for (const item of budget.items) {
    lines.push(`- ${item.category}: ${budget.currency} ${item.amount.toLocaleString()} (${item.sharePercent}%) — ${item.note}`);
  }
  lines.push('');

  if (sources.length > 0) {
    lines.push('## Grounded Web Sources');
    for (const s of sources) {
      lines.push(`- [${s.title}](${s.url}) (${s.agent})`);
    }
  }

  triggerDownload(
    lines.join('\n'),
    `${threadId.toLowerCase()}-${slugify(brief.destination || brief.title)}.md`,
    'text/markdown;charset=utf-8',
  );
}
