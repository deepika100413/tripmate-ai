import { useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Send,
  CheckCircle2,
  AlertTriangle,
  Plane,
  Building2,
  Clock,
  MapPin,
} from 'lucide-react';
import type {
  GroundedSource,
  ThreadMessageDTO,
  TripPlan,
} from '../shared/types.ts';
import { ResilientImage } from './ResilientImage.tsx';

function formatMoney(currency: string, amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${currency.toUpperCase()} ${safe.toLocaleString()}`;
  }
}

function SourcesList({ sources }: { sources: GroundedSource[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-white p-5">
      <h4 className="font-display text-sm font-semibold text-[#111827]">
        Grounded Web Sources
      </h4>
      <p className="mt-0.5 text-xs text-[#6B7280]">
        External pages referenced during flight and accommodation research.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sources.map((src) => (
          <a
            key={src.url}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start justify-between gap-2 rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-left transition-colors hover:border-[#0F4C5C]/50 hover:bg-[#F9FAFB]"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-[#111827]">{src.title}</div>
              <div className="mt-0.5 truncate text-[11px] text-[#6B7280]">{src.agent}</div>
            </div>
            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
          </a>
        ))}
      </div>
    </div>
  );
}

export function OverviewView({ plan }: { plan: TripPlan }) {
  const { brief, flights, hotels, budget, recommendations, sources } = plan;
  const topFlight =
    flights?.options.find((f) => f.id === flights.recommendedFlightId) ?? flights?.options[0];
  const topHotel =
    hotels?.options.find((h) => h.id === hotels.recommendedHotelId) ?? hotels?.options[0];

  return (
    <div className="space-y-6">
      {/* Executive summary */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-[#111827]">
            Executive Trip Briefing
          </h3>
          <span className="text-xs text-[#6B7280]">
            Revision v{plan.refinementVersion} · {brief.travelStyle}
          </span>
        </div>
        <p className="mt-3 max-w-[78ch] text-sm leading-relaxed text-[#374151]">
          {recommendations?.executiveSummary || brief.summary}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#E5E7EB] md:grid-cols-4">
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Estimated Total</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#111827] tabular-nums">
              {budget ? formatMoney(budget.currency, budget.estimatedTotal) : 'Pending'}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Target Budget</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#111827] tabular-nums">
              {formatMoney(brief.currency, brief.budgetTarget)}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Per Traveler</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#111827] tabular-nums">
              {budget ? formatMoney(budget.currency, budget.perPersonTotal) : 'Pending'}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Budget Status</div>
            <div
              className={`mt-1.5 flex items-center gap-1.5 text-sm font-semibold ${
                !budget
                  ? 'text-[#6B7280]'
                  : budget.withinBudget
                    ? 'text-[#16A34A]'
                    : 'text-[#DC2626]'
              }`}
            >
              {budget ? (
                budget.withinBudget ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Within target</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Over by {formatMoney(budget.currency, Math.abs(budget.variance))}</span>
                  </>
                )
              ) : (
                <span>Calculating</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Flight & Hotel Pair */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {topFlight ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F4C5C]">
              <Plane className="h-4 w-4" />
              <span>Recommended Flight</span>
            </div>
            <h4 className="mt-2 font-display text-base font-semibold text-[#111827]">
              {topFlight.airline} · {topFlight.flightCode}
            </h4>
            <p className="mt-1 text-xs text-[#6B7280]">
              {topFlight.route} · {topFlight.duration} · {topFlight.stops}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
              {recommendations?.selectedFlightSummary || topFlight.bestFor}
            </p>
            <div className="mt-4 flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
              <span className="text-xs text-[#6B7280]">Est. total ({brief.travelers} travelers)</span>
              <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                {formatMoney(brief.currency, topFlight.estimatedTotalPrice)}
              </span>
            </div>
          </div>
        ) : null}

        {topHotel ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F4C5C]">
              <Building2 className="h-4 w-4" />
              <span>Recommended Stay</span>
            </div>
            <h4 className="mt-2 font-display text-base font-semibold text-[#111827]">
              {topHotel.name}
            </h4>
            <p className="mt-1 text-xs text-[#6B7280]">
              {topHotel.neighborhood} · {topHotel.ratingSummary}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
              {recommendations?.selectedHotelSummary || topHotel.whyRecommended}
            </p>
            <div className="mt-4 flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
              <span className="text-xs text-[#6B7280]">
                {formatMoney(brief.currency, topHotel.nightlyRate)} / night est.
              </span>
              <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                {formatMoney(brief.currency, topHotel.totalStayEstimate)} total
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Advisory Grid */}
      {recommendations ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h4 className="font-display text-sm font-semibold text-[#111827]">
              Weather & Timing
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
              {recommendations.bestTimeAndWeather}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h4 className="font-display text-sm font-semibold text-[#111827]">
              Visa & Entry Guidance
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
              {recommendations.visaAndEntryNotes}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h4 className="font-display text-sm font-semibold text-[#111827]">
              Local Transit Passes
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
              {recommendations.transportPassAdvice}
            </p>
          </div>
        </div>
      ) : null}

      {/* Practical Checklists */}
      {recommendations ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h4 className="font-display text-sm font-semibold text-[#111827]">
              Packing Checklist
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#374151]">
              {recommendations.packingChecklist.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F4C5C]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h4 className="font-display text-sm font-semibold text-[#111827]">
              Cultural & Safety Notes
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#374151]">
              {[...recommendations.culturalTips, ...recommendations.safetyAndHealthNotes].map(
                (item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6B7280]" />
                    <span>{item}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      ) : null}

      <SourcesList sources={sources} />
    </div>
  );
}

export function FlightsView({ plan }: { plan: TripPlan }) {
  const { brief, flights } = plan;
  if (!flights) {
    return (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
        Flight research will appear once the Flight Research agent completes.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-[#111827]">
            Flight Options ({brief.originAirportCode} ↔ {brief.destinationAirportCode})
          </h3>
          <span className="text-xs text-[#6B7280]">
            Round-trip estimates · {brief.travelers} traveler(s) · {brief.currency}
          </span>
        </div>
        <p className="mt-2 text-sm text-[#4B5563]">{flights.airportsSummary}</p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="py-3 pl-3 pr-4">Airline & Flight</th>
                <th className="py-3 pr-4">Schedule</th>
                <th className="py-3 pr-4">Duration</th>
                <th className="py-3 pr-4">Stops</th>
                <th className="py-3 pr-4 text-right">Per Person</th>
                <th className="py-3 pr-3 text-right">Total Est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {flights.options.map((f) => {
                const isBest = f.id === flights.recommendedFlightId;
                return (
                  <tr
                    key={f.id}
                    className={`align-top transition-colors hover:bg-[#F9FAFB] ${
                      isBest ? 'bg-[#0F4C5C]/[0.025]' : ''
                    }`}
                  >
                    <td className="py-4 pl-3 pr-4">
                      <div className="font-display font-semibold text-[#111827]">
                        {f.airline}
                        {isBest ? (
                          <span className="ml-2 text-xs font-medium text-[#0F4C5C]">
                            · Recommended
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-[#6B7280]">
                        {f.flightCode} · {f.cabinClass}
                      </div>
                      <div className="mt-1 text-xs text-[#4B5563]">{f.bestFor}</div>
                    </td>
                    <td className="py-4 pr-4">
                      <div className="font-mono text-xs text-[#111827] tabular-nums">
                        {f.departureTime} → {f.arrivalTime}
                      </div>
                      <div className="mt-0.5 text-xs text-[#6B7280]">{f.route}</div>
                    </td>
                    <td className="py-4 pr-4 font-mono text-xs text-[#374151] tabular-nums">
                      {f.duration}
                    </td>
                    <td className="py-4 pr-4 text-xs text-[#374151]">{f.stops}</td>
                    <td className="py-4 pr-4 text-right font-mono text-xs text-[#374151] tabular-nums">
                      {formatMoney(brief.currency, f.estimatedPricePerPerson)}
                    </td>
                    <td className="py-4 pr-3 text-right font-mono text-sm font-semibold text-[#111827] tabular-nums">
                      {formatMoney(brief.currency, f.estimatedTotalPrice)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E5E7EB] pt-4 md:grid-cols-2">
          <div>
            <h4 className="text-xs font-semibold text-[#111827]">Baggage & Booking Notes</h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4B5563]">
              {flights.options.map((f) => (
                <li key={f.id}>
                  <span className="font-medium text-[#111827]">{f.airline}:</span>{' '}
                  {f.baggageNote} — {f.bookingTip}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold text-[#111827]">Route Guidance</h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4B5563]">
              {flights.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <SourcesList sources={flights.sources} />
    </div>
  );
}

export function HotelsView({ plan }: { plan: TripPlan }) {
  const { brief, hotels } = plan;
  if (!hotels) {
    return (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
        Accommodation options will appear once the Accommodation Research agent completes.
      </div>
    );
  }

  const nights = Math.max(1, brief.durationDays - 1);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-[#111827]">
            Recommended Stays in {brief.destination}
          </h3>
          <span className="text-xs text-[#6B7280]">
            {nights} nights · {brief.budgetTier} tier · {brief.currency}
          </span>
        </div>
        <p className="mt-2 max-w-[76ch] text-sm leading-relaxed text-[#4B5563]">
          {hotels.neighborhoodGuide}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {hotels.options.map((hotel, idx) => {
            const isBest = hotel.id === hotels.recommendedHotelId;
            return (
              <div
                key={hotel.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white ${
                  isBest ? 'border-[#0F4C5C]' : 'border-[#E5E7EB]'
                }`}
              >
                {idx === 0 ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6]">
                    <ResilientImage
                      src="/src/assets/images/dest_tokyo_hotel_1797953806356.jpg"
                      alt={`Representative interior aesthetic for ${hotel.name}`}
                      className="h-full w-full object-cover"
                      fallbackLabel={hotel.name}
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col justify-between bg-[#F3F4F6] p-5">
                    <div className="font-mono text-xs text-[#6B7280]">
                      Option 0{idx + 1} · {hotel.tier}
                    </div>
                    <div>
                      <div className="font-display text-xl font-bold text-[#111827]">
                        {hotel.neighborhood}
                      </div>
                      <div className="mt-1 text-xs text-[#4B5563]">{hotel.distanceNote}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="text-xs text-[#6B7280]">
                    {hotel.neighborhood} · {hotel.ratingSummary}
                    {isBest ? ' · Recommended' : ''}
                  </div>
                  <h4 className="mt-1.5 font-display text-base font-semibold text-[#111827]">
                    {hotel.name}
                  </h4>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#4B5563]">
                    {hotel.whyRecommended}
                  </p>

                  <div className="mt-4 text-xs text-[#6B7280]">
                    {hotel.amenities.slice(0, 4).join(' · ')}
                  </div>

                  <div className="mt-4 flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
                    <div>
                      <div className="font-mono text-base font-semibold text-[#111827] tabular-nums">
                        {formatMoney(brief.currency, hotel.nightlyRate)}
                      </div>
                      <div className="text-[11px] text-[#6B7280]">per night est.</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm font-medium text-[#374151] tabular-nums">
                        {formatMoney(brief.currency, hotel.totalStayEstimate)}
                      </div>
                      <div className="text-[11px] text-[#6B7280]">{nights} nights total</div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-[#6B7280]">{hotel.bookingAdvice}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <SourcesList sources={hotels.sources} />
    </div>
  );
}

export function ItineraryView({ plan }: { plan: TripPlan }) {
  const { brief, itinerary } = plan;
  const [selectedDay, setSelectedDay] = useState<number>(0);

  if (!itinerary || itinerary.days.length === 0) {
    return (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
        Day-by-day schedule will appear once the Itinerary Architect agent completes.
      </div>
    );
  }

  const daysToShow =
    selectedDay === 0
      ? itinerary.days
      : itinerary.days.filter((d) => d.day === selectedDay);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#111827]">
              Day-by-Day Itinerary ({itinerary.days.length} Days)
            </h3>
            <p className="mt-1 text-sm text-[#4B5563]">{itinerary.pacingNotes}</p>
          </div>

          {/* Interactive segmented filter */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3F4F6] p-1">
            <button
              type="button"
              onClick={() => setSelectedDay(0)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedDay === 0
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              All Days
            </button>
            {itinerary.days.map((d) => (
              <button
                key={d.day}
                type="button"
                onClick={() => setSelectedDay(d.day)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                  selectedDay === d.day
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                D{d.day}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {daysToShow.map((day) => (
          <section
            key={day.day}
            className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-6 py-4">
              <div>
                <div className="text-xs text-[#6B7280]">
                  Day {day.day} · {day.neighborhoodFocus}
                </div>
                <h4 className="mt-0.5 font-display text-base font-semibold text-[#111827]">
                  {day.title}
                </h4>
              </div>
              <div className="font-mono text-xs text-[#374151] tabular-nums">
                Est. spend {formatMoney(brief.currency, day.dailyEstimatedSpend)}
              </div>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {day.activities.map((act, idx) => (
                <div
                  key={`${day.day}-${idx}-${act.title}`}
                  className="grid grid-cols-1 gap-3 px-6 py-4 md:grid-cols-12"
                >
                  <div className="md:col-span-3">
                    <div className="font-display text-xs font-semibold text-[#0F4C5C]">
                      {act.timeOfDay}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-[#6B7280] tabular-nums">
                      <Clock className="h-3 w-3" />
                      <span>{act.timeSlot}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B7280]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{act.location}</span>
                    </div>
                  </div>

                  <div className="md:col-span-7">
                    <div className="font-display text-sm font-semibold text-[#111827]">
                      {act.title}
                      {act.bookingRequired ? (
                        <span className="ml-2 text-xs font-medium text-[#D97706]">
                          · Advance booking advised
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                      {act.description}
                    </p>
                    <p className="mt-1.5 text-xs text-[#6B7280]">Transit: {act.transitNote}</p>
                  </div>

                  <div className="md:col-span-2 md:text-right">
                    <div className="font-mono text-sm font-medium text-[#111827] tabular-nums">
                      {act.estimatedCost > 0
                        ? formatMoney(brief.currency, act.estimatedCost)
                        : 'Free'}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">group est.</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-between gap-3 border-t border-[#E5E7EB] bg-[#F9FAFB]/60 px-6 py-3 text-xs text-[#4B5563]">
              <span>
                <span className="font-medium text-[#111827]">Dining highlight:</span>{' '}
                {day.mealHighlight}
              </span>
              <span>
                <span className="font-medium text-[#111827]">Local tip:</span> {day.localTip}
              </span>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function BudgetView({ plan }: { plan: TripPlan }) {
  const { budget } = plan;
  if (!budget) {
    return (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
        Expense modeling will appear once the Budget & Advisory Synthesis agent completes.
      </div>
    );
  }

  const maxAmount = Math.max(...budget.items.map((i) => i.amount), 1);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-[#111827]">
            Itemized Trip Expense Estimate
          </h3>
          <span
            className={`text-xs font-medium ${
              budget.withinBudget ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }`}
          >
            {budget.withinBudget
              ? `${formatMoney(budget.currency, budget.variance)} under target`
              : `${formatMoney(budget.currency, Math.abs(budget.variance))} over target`}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#E5E7EB] sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Estimated Total</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#111827] tabular-nums">
              {formatMoney(budget.currency, budget.estimatedTotal)}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Target Budget</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#111827] tabular-nums">
              {formatMoney(budget.currency, budget.targetBudget)}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Cost Per Traveler</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#111827] tabular-nums">
              {formatMoney(budget.currency, budget.perPersonTotal)}
            </div>
          </div>
          <div className="bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#6B7280]">Average Per Day</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#111827] tabular-nums">
              {formatMoney(budget.currency, budget.perDayTotal)}
            </div>
          </div>
        </div>

        {/* SVG horizontal allocation chart */}
        <div className="mt-6 space-y-3">
          {budget.items.map((item) => {
            const pctWidth = Math.max(2, Math.round((item.amount / maxAmount) * 100));
            return (
              <div key={item.category} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
                <div className="text-sm font-medium text-[#111827] sm:col-span-3">
                  {item.category}
                </div>
                <div className="sm:col-span-6">
                  <svg
                    viewBox="0 0 100 6"
                    preserveAspectRatio="none"
                    className="h-3 w-full overflow-hidden rounded bg-[#F3F4F6]"
                    role="img"
                    aria-label={`${item.category}: ${item.sharePercent}% of total budget`}
                  >
                    <rect x="0" y="0" width={pctWidth} height="6" fill="#0F4C5C" />
                  </svg>
                </div>
                <div className="flex items-baseline justify-between gap-2 sm:col-span-3 sm:justify-end">
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    {item.sharePercent.toFixed(1)}%
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                    {formatMoney(budget.currency, item.amount)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed line items table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="py-2.5 pl-3 pr-4">Category</th>
                <th className="py-2.5 pr-4">Calculation Basis</th>
                <th className="py-2.5 pr-4 text-right">Share</th>
                <th className="py-2.5 pr-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {budget.items.map((item) => (
                <tr key={item.category}>
                  <td className="py-3 pl-3 pr-4 font-medium text-[#111827]">{item.category}</td>
                  <td className="py-3 pr-4 text-xs text-[#4B5563]">{item.note}</td>
                  <td className="py-3 pr-4 text-right font-mono text-xs text-[#6B7280] tabular-nums">
                    {item.sharePercent.toFixed(1)}%
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-sm font-semibold text-[#111827] tabular-nums">
                    {formatMoney(budget.currency, item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {budget.savingsTips.length > 0 ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h4 className="font-display text-sm font-semibold text-[#111827]">
            Practical Ways to Optimize Spend
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-[#374151]">
            {budget.savingsTips.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F4C5C]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const QUICK_REFINEMENTS = [
  'Reduce total budget by 15% with smarter dining and hotel choices',
  'Swap in a boutique hotel closer to the main transit station',
  'Add more vegetarian-friendly local restaurants to the itinerary',
  'Make the daily pace slower with fewer morning transfers',
];

export function RefineView({
  threadId,
  messages,
  isRefining,
  onSendRefinement,
}: {
  threadId: string;
  messages: ThreadMessageDTO[];
  isRefining: boolean;
  onSendRefinement: (message: string) => void;
}) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isRefining) return;
    onSendRefinement(cleaned);
    setDraft('');
  };

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white">
      <div className="border-b border-[#E5E7EB] px-6 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#111827]">
            Continue & Refine This Travel Plan
          </h3>
          <span className="font-mono text-xs text-[#6B7280]">{threadId}</span>
        </div>
        <p className="mt-0.5 text-xs text-[#6B7280]">
          Follow-up instructions resume from the latest saved PostgreSQL checkpoint and record a new revision.
        </p>
      </div>

      <div className="max-h-[380px] space-y-4 overflow-y-auto px-6 py-5">
        {messages.length === 0 ? (
          <p className="text-sm text-[#6B7280]">
            No follow-up messages yet. Ask to adjust your budget, hotel neighborhood, pacing, or dining preferences.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg border p-4 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] border-[#0F4C5C]/25 bg-[#0F4C5C]/[0.05] text-[#111827]'
                  : 'mr-auto max-w-[90%] border-[#E5E7EB] bg-[#F9FAFB] text-[#374151]'
              }`}
            >
              <div className="mb-1 text-[11px] font-medium text-[#6B7280]">
                {msg.role === 'user' ? 'You' : 'TripMate Coordinator'}
                {msg.checkpointId ? ` · Checkpoint #${msg.checkpointId}` : ''}
              </div>
              <div>{msg.content}</div>
            </div>
          ))
        )}

        {isRefining ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-sm text-[#4B5563]">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F4C5C]" />
            <span>Updating saved plan and writing new checkpoint...</span>
          </div>
        ) : null}
      </div>

      <div className="border-t border-[#E5E7EB] px-6 py-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK_REFINEMENTS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={isRefining}
              onClick={() => setDraft(suggestion)}
              className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs text-[#374151] transition-colors hover:border-[#0F4C5C]/40 hover:bg-white disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-3">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={isRefining}
            placeholder="e.g. Swap Day 3 evening for a food market and keep lodging under $160/night"
            className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15 disabled:bg-[#F9FAFB]"
          />
          <button
            type="submit"
            disabled={isRefining || draft.trim().length < 4}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C5C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A3743] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Refine Plan</span>
          </button>
        </form>
      </div>
    </div>
  );
}
