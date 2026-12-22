import {
  AGENT_PIPELINE,
  type BudgetBreakdown,
  type FinalRecommendations,
  type FlightsResult,
  type GroundedSource,
  type HotelsResult,
  type ItineraryResult,
  type TravelRequestInput,
  type TripBrief,
  type TripPlan,
  type WorkflowCheckpointDTO,
} from '../../shared/types.ts';
import {
  insertCheckpointRecord,
  insertThreadMessageRecord,
  updateTripThreadRecord,
} from '../../db/trips.ts';
import { runGroundedResearch, runStructuredInteraction } from '../gemini.ts';

export type WorkflowStreamEvent =
  | { type: 'thread_started'; threadId: string; status: string }
  | { type: 'agent_started'; stepNumber: number; agentId: string; agentName: string }
  | {
      type: 'agent_completed';
      stepNumber: number;
      agentId: string;
      agentName: string;
      summary: string;
      durationMs: number;
      checkpoint: WorkflowCheckpointDTO;
      partialPlan: Partial<TripPlan>;
    }
  | { type: 'workflow_completed'; threadId: string; plan: TripPlan }
  | { type: 'workflow_error'; error: string; failedAgent?: string };

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    origin: { type: 'string' },
    originAirportCode: { type: 'string' },
    destination: { type: 'string' },
    destinationAirportCode: { type: 'string' },
    country: { type: 'string' },
    startDateLabel: { type: 'string' },
    durationDays: { type: 'integer' },
    travelers: { type: 'integer' },
    currency: { type: 'string' },
    budgetTarget: { type: 'number' },
    budgetTier: { type: 'string', enum: ['budget', 'mid-range', 'luxury'] },
    travelStyle: { type: 'string' },
    interests: { type: 'array', items: { type: 'string' } },
    constraints: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: [
    'title',
    'origin',
    'originAirportCode',
    'destination',
    'destinationAirportCode',
    'country',
    'startDateLabel',
    'durationDays',
    'travelers',
    'currency',
    'budgetTarget',
    'budgetTier',
    'travelStyle',
    'interests',
    'constraints',
    'summary',
  ],
};

const FLIGHTS_SCHEMA = {
  type: 'object',
  properties: {
    recommendedFlightId: { type: 'string' },
    airportsSummary: { type: 'string' },
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          airline: { type: 'string' },
          flightCode: { type: 'string' },
          route: { type: 'string' },
          departureTime: { type: 'string' },
          arrivalTime: { type: 'string' },
          duration: { type: 'string' },
          stops: { type: 'string' },
          cabinClass: { type: 'string' },
          estimatedPricePerPerson: { type: 'number' },
          estimatedTotalPrice: { type: 'number' },
          baggageNote: { type: 'string' },
          bestFor: { type: 'string' },
          bookingTip: { type: 'string' },
        },
        required: [
          'id',
          'airline',
          'flightCode',
          'route',
          'departureTime',
          'arrivalTime',
          'duration',
          'stops',
          'cabinClass',
          'estimatedPricePerPerson',
          'estimatedTotalPrice',
          'baggageNote',
          'bestFor',
          'bookingTip',
        ],
      },
    },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['recommendedFlightId', 'airportsSummary', 'options', 'notes'],
};

const HOTELS_SCHEMA = {
  type: 'object',
  properties: {
    recommendedHotelId: { type: 'string' },
    neighborhoodGuide: { type: 'string' },
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          neighborhood: { type: 'string' },
          tier: { type: 'string', enum: ['budget', 'mid-range', 'luxury'] },
          ratingSummary: { type: 'string' },
          nightlyRate: { type: 'number' },
          totalStayEstimate: { type: 'number' },
          distanceNote: { type: 'string' },
          amenities: { type: 'array', items: { type: 'string' } },
          whyRecommended: { type: 'string' },
          bookingAdvice: { type: 'string' },
        },
        required: [
          'id',
          'name',
          'neighborhood',
          'tier',
          'ratingSummary',
          'nightlyRate',
          'totalStayEstimate',
          'distanceNote',
          'amenities',
          'whyRecommended',
          'bookingAdvice',
        ],
      },
    },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['recommendedHotelId', 'neighborhoodGuide', 'options', 'notes'],
};

const ITINERARY_SCHEMA = {
  type: 'object',
  properties: {
    pacingNotes: { type: 'string' },
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          day: { type: 'integer' },
          title: { type: 'string' },
          neighborhoodFocus: { type: 'string' },
          dailyEstimatedSpend: { type: 'number' },
          mealHighlight: { type: 'string' },
          localTip: { type: 'string' },
          activities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timeOfDay: { type: 'string', enum: ['Morning', 'Afternoon', 'Evening'] },
                timeSlot: { type: 'string' },
                title: { type: 'string' },
                location: { type: 'string' },
                description: { type: 'string' },
                estimatedCost: { type: 'number' },
                transitNote: { type: 'string' },
                bookingRequired: { type: 'boolean' },
              },
              required: [
                'timeOfDay',
                'timeSlot',
                'title',
                'location',
                'description',
                'estimatedCost',
                'transitNote',
                'bookingRequired',
              ],
            },
          },
        },
        required: [
          'day',
          'title',
          'neighborhoodFocus',
          'dailyEstimatedSpend',
          'mealHighlight',
          'localTip',
          'activities',
        ],
      },
    },
  },
  required: ['pacingNotes', 'days'],
};

const FINAL_SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    budget: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              category: { type: 'string' },
              amount: { type: 'number' },
              note: { type: 'string' },
            },
            required: ['category', 'amount', 'note'],
          },
        },
        savingsTips: { type: 'array', items: { type: 'string' } },
      },
      required: ['items', 'savingsTips'],
    },
    recommendations: {
      type: 'object',
      properties: {
        executiveSummary: { type: 'string' },
        selectedFlightSummary: { type: 'string' },
        selectedHotelSummary: { type: 'string' },
        bestTimeAndWeather: { type: 'string' },
        visaAndEntryNotes: { type: 'string' },
        transportPassAdvice: { type: 'string' },
        packingChecklist: { type: 'array', items: { type: 'string' } },
        culturalTips: { type: 'array', items: { type: 'string' } },
        safetyAndHealthNotes: { type: 'array', items: { type: 'string' } },
        alternativeOptions: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'executiveSummary',
        'selectedFlightSummary',
        'selectedHotelSummary',
        'bestTimeAndWeather',
        'visaAndEntryNotes',
        'transportPassAdvice',
        'packingChecklist',
        'culturalTips',
        'safetyAndHealthNotes',
        'alternativeOptions',
      ],
    },
  },
  required: ['budget', 'recommendations'],
};

function reconcileBudget(
  rawItems: Array<{ category: string; amount: number; note: string }>,
  savingsTips: string[],
  brief: TripBrief,
): BudgetBreakdown {
  const safeItems = rawItems.map((item) => ({
    category: item.category,
    amount: Math.max(0, Math.round(Number(item.amount) || 0)),
    note: item.note,
  }));
  const estimatedTotal = safeItems.reduce((sum, item) => sum + item.amount, 0);
  const items = safeItems.map((item) => ({
    ...item,
    sharePercent: estimatedTotal > 0 ? Math.round((item.amount / estimatedTotal) * 1000) / 10 : 0,
  }));
  const targetBudget = Math.max(100, Math.round(brief.budgetTarget));
  const variance = targetBudget - estimatedTotal;
  return {
    currency: brief.currency,
    targetBudget,
    estimatedTotal,
    variance,
    withinBudget: variance >= 0,
    perPersonTotal: Math.round(estimatedTotal / Math.max(1, brief.travelers)),
    perDayTotal: Math.round(estimatedTotal / Math.max(1, brief.durationDays)),
    items,
    savingsTips,
  };
}

function dedupeSources(sources: GroundedSource[]): GroundedSource[] {
  const seen = new Set<string>();
  const out: GroundedSource[] = [];
  for (const s of sources) {
    if (s.url && !seen.has(s.url)) {
      seen.add(s.url);
      out.push(s);
    }
  }
  return out;
}

export async function runNewTravelWorkflow(params: {
  threadId: string;
  userId: number;
  input: TravelRequestInput;
  emit: (event: WorkflowStreamEvent) => void;
}): Promise<TripPlan> {
  const { threadId, userId, input, emit } = params;
  const allSources: GroundedSource[] = [];

  emit({ type: 'thread_started', threadId, status: 'running' });

  // Store the initial user prompt message
  await insertThreadMessageRecord({
    threadId,
    userId,
    role: 'user',
    content: input.prompt,
  });

  // ------------------------------------------------------------------
  // Agent 1: Requirements & Validation Agent
  // ------------------------------------------------------------------
  const agent1 = AGENT_PIPELINE[0];
  emit({ type: 'agent_started', stepNumber: 1, agentId: agent1.id, agentName: agent1.name });
  const t1 = Date.now();

  const brief = await runStructuredInteraction<TripBrief>({
    thinkingLevel: 'low',
    systemInstruction:
      'You are the Requirements & Validation Agent in TripMate AI. Extract and validate structured travel planning requirements from natural-language prompts. Infer sensible defaults only when missing (e.g., 2 travelers? No, default 1 traveler if unstated; origin Singapore only if absent? Better: use "New York" if completely unstated, or keep whatever the user supplied; realistic total budget matching the tier and duration in the requested currency). Keep IATA airport codes valid 3-letter codes.',
    prompt: `Parse this travel planning request into a validated brief.\n\nUser request:\n"${input.prompt}"\n\nOptional explicit overrides:\n${JSON.stringify(
      {
        origin: input.origin || null,
        destination: input.destination || null,
        startDate: input.startDate || null,
        durationDays: input.durationDays || null,
        travelers: input.travelers || null,
        budgetAmount: input.budgetAmount || null,
        currency: input.currency || null,
        budgetTier: input.budgetTier || null,
      },
      null,
      2,
    )}`,
    schema: BRIEF_SCHEMA,
  });

  const d1 = Date.now() - t1;
  const cp1 = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: 1,
    agentName: agent1.name,
    status: 'completed',
    summary: `Validated ${brief.durationDays}-day ${brief.budgetTier} trip to ${brief.destination} from ${brief.origin} for ${brief.travelers} traveler(s).`,
    stateSnapshot: { brief },
    durationMs: d1,
  });

  await updateTripThreadRecord(threadId, userId, {
    title: brief.title,
    origin: brief.origin,
    destination: brief.destination,
    durationDays: brief.durationDays,
    travelers: brief.travelers,
    budgetTarget: brief.budgetTarget,
    currency: brief.currency,
    budgetTier: brief.budgetTier,
    currentStep: agent1.id,
    checkpointCount: 1,
  });

  emit({
    type: 'agent_completed',
    stepNumber: 1,
    agentId: agent1.id,
    agentName: agent1.name,
    summary: cp1.summary ?? '',
    durationMs: d1,
    checkpoint: cp1,
    partialPlan: { brief },
  });

  // ------------------------------------------------------------------
  // Agent 2: Flight Research Agent (Google Search Grounded)
  // ------------------------------------------------------------------
  const agent2 = AGENT_PIPELINE[1];
  emit({ type: 'agent_started', stepNumber: 2, agentId: agent2.id, agentName: agent2.name });
  const t2 = Date.now();

  const flightResearch = await runGroundedResearch({
    agent: 'Flight Research',
    systemInstruction:
      'You are the Flight Research Agent in TripMate AI. Research real airlines that fly between the origin and destination airports, typical flight durations, layover hubs, flight number formats, baggage policies, and realistic round-trip economy/premium fares in the target currency. Provide clear grounded facts with airline names and typical schedules.',
    prompt: `Research round-trip flight options from ${brief.origin} (${brief.originAirportCode}) to ${brief.destination} (${brief.destinationAirportCode}), ${brief.country} for ${brief.travelers} traveler(s). Target travel period: ${brief.startDateLabel}. Duration: ${brief.durationDays} days. Budget tier: ${brief.budgetTier}. Total trip budget: ${brief.budgetTarget} ${brief.currency}. Provide 3 distinct realistic flight options (best overall, fastest/direct, and best value).`,
  });

  allSources.push(...flightResearch.sources);

  const flightsStructured = await runStructuredInteraction<Omit<FlightsResult, 'sources'>>({
    thinkingLevel: 'minimal',
    systemInstruction:
      'Convert the provided grounded flight research into exact structured JSON. Produce 3 distinct flight options with realistic numeric estimatedPricePerPerson and estimatedTotalPrice (equal to estimatedPricePerPerson * travelers) in the specified currency.',
    prompt: `Travelers: ${brief.travelers}\nCurrency: ${brief.currency}\nOrigin: ${brief.originAirportCode}\nDestination: ${brief.destinationAirportCode}\n\nResearch notes:\n${flightResearch.text}`,
    schema: FLIGHTS_SCHEMA,
  });

  const flights: FlightsResult = {
    ...flightsStructured,
    options: flightsStructured.options.map((opt, idx) => ({
      ...opt,
      id: opt.id || `flight_${idx + 1}`,
      estimatedTotalPrice: Math.round(
        opt.estimatedTotalPrice || opt.estimatedPricePerPerson * brief.travelers,
      ),
      estimatedPricePerPerson: Math.round(opt.estimatedPricePerPerson),
    })),
    sources: flightResearch.sources,
  };

  const d2 = Date.now() - t2;
  const cp2 = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: 2,
    agentName: agent2.name,
    status: 'completed',
    summary: `Researched ${flights.options.length} round-trip flight options (${brief.originAirportCode} ↔ ${brief.destinationAirportCode}) with ${flightResearch.sources.length} grounded web sources.`,
    stateSnapshot: { brief, flights },
    sourcesJson: flightResearch.sources,
    durationMs: d2,
  });

  await updateTripThreadRecord(threadId, userId, {
    currentStep: agent2.id,
    checkpointCount: 2,
  });

  emit({
    type: 'agent_completed',
    stepNumber: 2,
    agentId: agent2.id,
    agentName: agent2.name,
    summary: cp2.summary ?? '',
    durationMs: d2,
    checkpoint: cp2,
    partialPlan: { brief, flights, sources: dedupeSources(allSources) },
  });

  // ------------------------------------------------------------------
  // Agent 3: Accommodation Research Agent (Google Search Grounded)
  // ------------------------------------------------------------------
  const agent3 = AGENT_PIPELINE[2];
  emit({ type: 'agent_started', stepNumber: 3, agentId: agent3.id, agentName: agent3.name });
  const t3 = Date.now();

  const nights = Math.max(1, brief.durationDays - 1);
  const hotelResearch = await runGroundedResearch({
    agent: 'Accommodation Research',
    systemInstruction:
      'You are the Accommodation Research Agent in TripMate AI. Find real, well-reviewed hotels or boutique stays in the destination matching the traveler budget tier, interests, and transit convenience. Include real hotel names, neighborhoods, typical nightly rates in the requested currency, key amenities, and proximity to major attractions or transit hubs.',
    prompt: `Find 3 real hotel recommendations in ${brief.destination}, ${brief.country} for ${nights} nights (${brief.travelers} traveler(s)). Travel period: ${brief.startDateLabel}. Budget tier: ${brief.budgetTier}. Total trip budget: ${brief.budgetTarget} ${brief.currency}. Interests: ${brief.interests.join(', ')}. Constraints: ${brief.constraints.join(', ') || 'none'}. Give one top pick, one best value option, and one standout neighborhood upgrade.`,
  });

  allSources.push(...hotelResearch.sources);

  const hotelsStructured = await runStructuredInteraction<Omit<HotelsResult, 'sources'>>({
    thinkingLevel: 'minimal',
    systemInstruction:
      'Convert the grounded hotel research into structured JSON. Ensure 3 real hotels with realistic nightlyRate and totalStayEstimate (= nightlyRate * nights) in the specified currency.',
    prompt: `Nights: ${nights}\nCurrency: ${brief.currency}\nBudget tier: ${brief.budgetTier}\n\nResearch notes:\n${hotelResearch.text}`,
    schema: HOTELS_SCHEMA,
  });

  const hotels: HotelsResult = {
    ...hotelsStructured,
    options: hotelsStructured.options.map((h, idx) => ({
      ...h,
      id: h.id || `hotel_${idx + 1}`,
      nightlyRate: Math.round(h.nightlyRate),
      totalStayEstimate: Math.round(h.totalStayEstimate || h.nightlyRate * nights),
    })),
    sources: hotelResearch.sources,
  };

  const d3 = Date.now() - t3;
  const cp3 = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: 3,
    agentName: agent3.name,
    status: 'completed',
    summary: `Identified ${hotels.options.length} stays across ${brief.destination} (${nights} nights) with ${hotelResearch.sources.length} grounded web sources.`,
    stateSnapshot: { brief, flights, hotels },
    sourcesJson: hotelResearch.sources,
    durationMs: d3,
  });

  await updateTripThreadRecord(threadId, userId, {
    currentStep: agent3.id,
    checkpointCount: 3,
  });

  emit({
    type: 'agent_completed',
    stepNumber: 3,
    agentId: agent3.id,
    agentName: agent3.name,
    summary: cp3.summary ?? '',
    durationMs: d3,
    checkpoint: cp3,
    partialPlan: { brief, flights, hotels, sources: dedupeSources(allSources) },
  });

  // ------------------------------------------------------------------
  // Agent 4: Day-by-Day Itinerary Architect
  // ------------------------------------------------------------------
  const agent4 = AGENT_PIPELINE[3];
  emit({ type: 'agent_started', stepNumber: 4, agentId: agent4.id, agentName: agent4.name });
  const t4 = Date.now();

  const selectedHotel =
    hotels.options.find((h) => h.id === hotels.recommendedHotelId) ?? hotels.options[0];
  const selectedFlight =
    flights.options.find((f) => f.id === flights.recommendedFlightId) ?? flights.options[0];

  const itinerary = await runStructuredInteraction<ItineraryResult>({
    thinkingLevel: 'medium',
    systemInstruction:
      'You are the Itinerary Architect Agent in TripMate AI. Design a geographically logical, unhurried, authentic day-by-day itinerary with real places, neighborhoods, restaurants/food specialties, realistic travel times, and honest per-activity cost estimates in the requested currency for the full group. Group nearby sights on the same day to avoid backtracking. Include Morning, Afternoon, and Evening slots for every day.',
    prompt: `Build a complete ${brief.durationDays}-day itinerary for ${brief.destination}, ${brief.country}.\n\nTrip brief:\n${JSON.stringify(brief)}\n\nSelected flight: ${selectedFlight?.airline} ${selectedFlight?.flightCode} (${selectedFlight?.arrivalTime} arrival)\nBase hotel: ${selectedHotel?.name} in ${selectedHotel?.neighborhood}\nInterests: ${brief.interests.join(', ')}\nConstraints: ${brief.constraints.join(', ') || 'none'}\nCurrency: ${brief.currency}`,
    schema: ITINERARY_SCHEMA,
  });

  const d4 = Date.now() - t4;
  const cp4 = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: 4,
    agentName: agent4.name,
    status: 'completed',
    summary: `Built a ${itinerary.days.length}-day geographically grouped itinerary anchored around ${selectedHotel?.neighborhood ?? brief.destination}.`,
    stateSnapshot: { brief, flights, hotels, itinerary },
    durationMs: d4,
  });

  await updateTripThreadRecord(threadId, userId, {
    currentStep: agent4.id,
    checkpointCount: 4,
  });

  emit({
    type: 'agent_completed',
    stepNumber: 4,
    agentId: agent4.id,
    agentName: agent4.name,
    summary: cp4.summary ?? '',
    durationMs: d4,
    checkpoint: cp4,
    partialPlan: { brief, flights, hotels, itinerary, sources: dedupeSources(allSources) },
  });

  // ------------------------------------------------------------------
  // Agent 5: Budget & Advisory Synthesis Agent
  // ------------------------------------------------------------------
  const agent5 = AGENT_PIPELINE[4];
  emit({ type: 'agent_started', stepNumber: 5, agentId: agent5.id, agentName: agent5.name });
  const t5 = Date.now();

  const activitiesSpend = itinerary.days.reduce(
    (sum, day) => sum + day.activities.reduce((aSum, act) => aSum + (Number(act.estimatedCost) || 0), 0),
    0,
  );

  const synthesis = await runStructuredInteraction<{
    budget: {
      items: Array<{ category: string; amount: number; note: string }>;
      savingsTips: string[];
    };
    recommendations: FinalRecommendations;
  }>({
    thinkingLevel: 'low',
    systemInstruction:
      'You are the Budget & Advisory Synthesis Agent in TripMate AI. Produce an honest itemized budget covering Flights, Accommodation, Dining & Food, Activities & Tickets, Local Transport, and Contingency Buffer (roughly 8-10%). Use the actual recommended flight total, hotel total, and itinerary activity spend as baseline numbers. Provide practical, culturally respectful, traveler-focused recommendations, visa reminders, transport pass guidance, and a concise packing checklist.',
    prompt: `Synthesize the final budget breakdown and advisory briefing for this trip.\n\nBrief: ${JSON.stringify(brief)}\nRecommended Flight: ${JSON.stringify(selectedFlight)}\nRecommended Hotel (${nights} nights): ${JSON.stringify(selectedHotel)}\nSum of Itinerary Activity Costs: ${Math.round(activitiesSpend)} ${brief.currency}\nCurrency: ${brief.currency}\nTravelers: ${brief.travelers}`,
    schema: FINAL_SYNTHESIS_SCHEMA,
  });

  const budget = reconcileBudget(synthesis.budget.items, synthesis.budget.savingsTips, brief);
  const plan: TripPlan = {
    brief,
    flights,
    hotels,
    itinerary,
    budget,
    recommendations: synthesis.recommendations,
    sources: dedupeSources(allSources),
    lastUpdatedAt: new Date().toISOString(),
    refinementVersion: 1,
  };

  const d5 = Date.now() - t5;
  const cp5 = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: 5,
    agentName: agent5.name,
    status: 'completed',
    summary: `Finalized budget (${budget.currency} ${budget.estimatedTotal.toLocaleString()} vs target ${budget.targetBudget.toLocaleString()}) and travel briefing.`,
    stateSnapshot: { brief, flights, hotels, itinerary, budget, recommendations: plan.recommendations },
    sourcesJson: plan.sources,
    durationMs: d5,
  });

  await updateTripThreadRecord(threadId, userId, {
    status: 'completed',
    currentStep: null,
    checkpointCount: 5,
    latestPlanJson: plan,
  });

  await insertThreadMessageRecord({
    threadId,
    userId,
    role: 'assistant',
    content: plan.recommendations.executiveSummary,
    checkpointId: cp5.id,
  });

  emit({
    type: 'agent_completed',
    stepNumber: 5,
    agentId: agent5.id,
    agentName: agent5.name,
    summary: cp5.summary ?? '',
    durationMs: d5,
    checkpoint: cp5,
    partialPlan: plan,
  });

  emit({ type: 'workflow_completed', threadId, plan });
  return plan;
}

const REFINEMENT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    assistantReply: { type: 'string' },
    updatedPlanSummary: { type: 'string' },
    updatedBrief: BRIEF_SCHEMA,
    updatedFlights: {
      type: 'object',
      properties: {
        recommendedFlightId: { type: 'string' },
        airportsSummary: { type: 'string' },
        options: FLIGHTS_SCHEMA.properties.options,
        notes: { type: 'array', items: { type: 'string' } },
      },
      required: ['recommendedFlightId', 'airportsSummary', 'options', 'notes'],
    },
    updatedHotels: {
      type: 'object',
      properties: {
        recommendedHotelId: { type: 'string' },
        neighborhoodGuide: { type: 'string' },
        options: HOTELS_SCHEMA.properties.options,
        notes: { type: 'array', items: { type: 'string' } },
      },
      required: ['recommendedHotelId', 'neighborhoodGuide', 'options', 'notes'],
    },
    updatedItinerary: ITINERARY_SCHEMA,
    updatedBudgetItems: FINAL_SYNTHESIS_SCHEMA.properties.budget.properties.items,
    updatedSavingsTips: { type: 'array', items: { type: 'string' } },
    updatedRecommendations: FINAL_SYNTHESIS_SCHEMA.properties.recommendations,
  },
  required: [
    'assistantReply',
    'updatedPlanSummary',
    'updatedBrief',
    'updatedFlights',
    'updatedHotels',
    'updatedItinerary',
    'updatedBudgetItems',
    'updatedSavingsTips',
    'updatedRecommendations',
  ],
};

export async function refineTripThread(params: {
  threadId: string;
  userId: number;
  existingPlan: TripPlan;
  nextStepNumber: number;
  message: string;
}): Promise<{
  plan: TripPlan;
  checkpoint: WorkflowCheckpointDTO;
  assistantReply: string;
}> {
  const { threadId, userId, existingPlan, nextStepNumber, message } = params;
  const start = Date.now();

  await insertThreadMessageRecord({
    threadId,
    userId,
    role: 'user',
    content: message,
  });

  const refined = await runStructuredInteraction<{
    assistantReply: string;
    updatedPlanSummary: string;
    updatedBrief: TripBrief;
    updatedFlights: Omit<FlightsResult, 'sources'>;
    updatedHotels: Omit<HotelsResult, 'sources'>;
    updatedItinerary: ItineraryResult;
    updatedBudgetItems: Array<{ category: string; amount: number; note: string }>;
    updatedSavingsTips: string[];
    updatedRecommendations: FinalRecommendations;
  }>({
    thinkingLevel: 'medium',
    systemInstruction:
      'You are the TripMate AI Multi-Agent Coordinator resuming a saved PostgreSQL workflow checkpoint. Apply the traveler’s follow-up instruction precisely while preserving unaffected parts of the trip plan (flight options, hotels, itinerary days, recommendations). Keep all budgets, totals, and numbers realistic and consistent across flights, accommodation nights, itinerary days, and itemized budget.',
    prompt: `Current saved trip checkpoint (version ${existingPlan.refinementVersion}):\n${JSON.stringify(existingPlan)}\n\nTraveler's follow-up refinement request:\n"${message}"\n\nReturn the updated full trip plan plus a concise, helpful assistantReply explaining what changed.`,
    schema: REFINEMENT_RESPONSE_SCHEMA,
  });

  const budget = reconcileBudget(
    refined.updatedBudgetItems,
    refined.updatedSavingsTips,
    refined.updatedBrief,
  );

  const updatedPlan: TripPlan = {
    brief: refined.updatedBrief,
    flights: {
      ...refined.updatedFlights,
      sources: existingPlan.flights.sources,
    },
    hotels: {
      ...refined.updatedHotels,
      sources: existingPlan.hotels.sources,
    },
    itinerary: refined.updatedItinerary,
    budget,
    recommendations: refined.updatedRecommendations,
    sources: existingPlan.sources,
    lastUpdatedAt: new Date().toISOString(),
    refinementVersion: existingPlan.refinementVersion + 1,
  };

  const durationMs = Date.now() - start;
  const checkpoint = await insertCheckpointRecord({
    threadId,
    userId,
    stepNumber: nextStepNumber,
    agentName: `Coordinator Refinement v${updatedPlan.refinementVersion}`,
    status: 'completed',
    summary: refined.updatedPlanSummary,
    stateSnapshot: {
      refinementPrompt: message,
      brief: updatedPlan.brief,
      budget: updatedPlan.budget,
      flights: updatedPlan.flights,
      hotels: updatedPlan.hotels,
      itinerary: updatedPlan.itinerary,
    },
    sourcesJson: updatedPlan.sources,
    durationMs,
  });

  await updateTripThreadRecord(threadId, userId, {
    title: updatedPlan.brief.title,
    origin: updatedPlan.brief.origin,
    destination: updatedPlan.brief.destination,
    durationDays: updatedPlan.brief.durationDays,
    travelers: updatedPlan.brief.travelers,
    budgetTarget: updatedPlan.brief.budgetTarget,
    currency: updatedPlan.brief.currency,
    budgetTier: updatedPlan.brief.budgetTier,
    checkpointCount: nextStepNumber,
    latestPlanJson: updatedPlan,
    status: 'completed',
    currentStep: null,
  });

  await insertThreadMessageRecord({
    threadId,
    userId,
    role: 'assistant',
    content: refined.assistantReply,
    checkpointId: checkpoint.id,
  });

  return {
    plan: updatedPlan,
    checkpoint,
    assistantReply: refined.assistantReply,
  };
}
