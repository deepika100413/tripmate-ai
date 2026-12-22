import { z } from 'zod';

export const TravelRequestInputSchema = z.object({
  prompt: z.string().trim().min(10, 'Please describe your trip in at least 10 characters.').max(1500),
  origin: z.string().trim().max(120).optional(),
  destination: z.string().trim().max(120).optional(),
  startDate: z.string().trim().max(40).optional(),
  durationDays: z.number().int().min(1).max(30).optional(),
  travelers: z.number().int().min(1).max(16).optional(),
  budgetAmount: z.number().positive().max(1000000).optional(),
  currency: z.string().trim().min(3).max(6).optional(),
  budgetTier: z.enum(['budget', 'mid-range', 'luxury']).optional(),
});

export type TravelRequestInput = z.infer<typeof TravelRequestInputSchema>;

export const RefinementRequestSchema = z.object({
  message: z.string().trim().min(4, 'Please enter a refinement instruction.').max(1200),
});

export interface GroundedSource {
  url: string;
  title: string;
  agent: string;
}

export interface TripBrief {
  title: string;
  origin: string;
  originAirportCode: string;
  destination: string;
  destinationAirportCode: string;
  country: string;
  startDateLabel: string;
  durationDays: number;
  travelers: number;
  currency: string;
  budgetTarget: number;
  budgetTier: 'budget' | 'mid-range' | 'luxury';
  travelStyle: string;
  interests: string[];
  constraints: string[];
  summary: string;
}

export interface FlightOption {
  id: string;
  airline: string;
  flightCode: string;
  route: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: string;
  cabinClass: string;
  estimatedPricePerPerson: number;
  estimatedTotalPrice: number;
  baggageNote: string;
  bestFor: string;
  bookingTip: string;
}

export interface FlightsResult {
  recommendedFlightId: string;
  airportsSummary: string;
  options: FlightOption[];
  notes: string[];
  sources: GroundedSource[];
}

export interface HotelOption {
  id: string;
  name: string;
  neighborhood: string;
  tier: 'budget' | 'mid-range' | 'luxury';
  ratingSummary: string;
  nightlyRate: number;
  totalStayEstimate: number;
  distanceNote: string;
  amenities: string[];
  whyRecommended: string;
  bookingAdvice: string;
}

export interface HotelsResult {
  recommendedHotelId: string;
  neighborhoodGuide: string;
  options: HotelOption[];
  notes: string[];
  sources: GroundedSource[];
}

export interface ItineraryActivity {
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
  timeSlot: string;
  title: string;
  location: string;
  description: string;
  estimatedCost: number;
  transitNote: string;
  bookingRequired: boolean;
}

export interface DayItinerary {
  day: number;
  title: string;
  neighborhoodFocus: string;
  dailyEstimatedSpend: number;
  mealHighlight: string;
  activities: ItineraryActivity[];
  localTip: string;
}

export interface ItineraryResult {
  pacingNotes: string;
  days: DayItinerary[];
}

export interface BudgetLineItem {
  category: string;
  amount: number;
  sharePercent: number;
  note: string;
}

export interface BudgetBreakdown {
  currency: string;
  targetBudget: number;
  estimatedTotal: number;
  variance: number;
  withinBudget: boolean;
  perPersonTotal: number;
  perDayTotal: number;
  items: BudgetLineItem[];
  savingsTips: string[];
}

export interface FinalRecommendations {
  executiveSummary: string;
  selectedFlightSummary: string;
  selectedHotelSummary: string;
  bestTimeAndWeather: string;
  visaAndEntryNotes: string;
  transportPassAdvice: string;
  packingChecklist: string[];
  culturalTips: string[];
  safetyAndHealthNotes: string[];
  alternativeOptions: string[];
}

export interface TripPlan {
  brief: TripBrief;
  flights: FlightsResult;
  hotels: HotelsResult;
  itinerary: ItineraryResult;
  budget: BudgetBreakdown;
  recommendations: FinalRecommendations;
  sources: GroundedSource[];
  lastUpdatedAt: string;
  refinementVersion: number;
}

export interface WorkflowCheckpointDTO {
  id: number;
  threadId: string;
  stepNumber: number;
  agentName: string;
  status: string;
  summary: string | null;
  stateSnapshot: Record<string, unknown>;
  sourcesJson: GroundedSource[] | null;
  durationMs: number | null;
  createdAt: string;
}

export interface ThreadMessageDTO {
  id: number;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  checkpointId: number | null;
  createdAt: string;
}

export interface TripThreadSummaryDTO {
  id: number;
  threadId: string;
  title: string;
  rawPrompt: string;
  origin: string | null;
  destination: string | null;
  durationDays: number | null;
  travelers: number | null;
  budgetTarget: number | null;
  currency: string;
  budgetTier: string | null;
  status: string;
  currentStep: string | null;
  checkpointCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripThreadDetailDTO extends TripThreadSummaryDTO {
  latestPlanJson: TripPlan | null;
  checkpoints: WorkflowCheckpointDTO[];
  messages: ThreadMessageDTO[];
}

export const AGENT_PIPELINE = [
  {
    id: 'intake_agent',
    stepNumber: 1,
    name: 'Requirements & Validation',
    role: 'Natural-language request parsing',
    description: 'Extracts destination, dates, travelers, budget constraints, and preferences into a validated structured schema.',
    usesGrounding: false,
  },
  {
    id: 'flight_agent',
    stepNumber: 2,
    name: 'Flight Research',
    role: 'Grounded airline & route discovery',
    description: 'Researches realistic carriers, airports, flight durations, stops, and estimated fares using live web search.',
    usesGrounding: true,
  },
  {
    id: 'hotel_agent',
    stepNumber: 3,
    name: 'Accommodation Research',
    role: 'Grounded stay & neighborhood matching',
    description: 'Finds well-rated hotels aligned with budget tier, transit access, and trip style using live web search.',
    usesGrounding: true,
  },
  {
    id: 'itinerary_agent',
    stepNumber: 4,
    name: 'Itinerary Architect',
    role: 'Day-by-day activity planning',
    description: 'Schedules balanced morning, afternoon, and evening activities, dining highlights, and neighborhood routing.',
    usesGrounding: false,
  },
  {
    id: 'recommendation_agent',
    stepNumber: 5,
    name: 'Budget & Advisory Synthesis',
    role: 'Expense modeling & final briefing',
    description: 'Computes itemized trip expenses, checks target budget variance, and compiles visa, transit, and packing advice.',
    usesGrounding: false,
  },
] as const;

export type AgentId = (typeof AGENT_PIPELINE)[number]['id'];
