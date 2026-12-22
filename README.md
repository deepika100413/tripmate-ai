# TripMate AI

**Intelligent Multi-Agent Travel Planning & Recommendation System**

TripMate AI transforms natural-language travel requests into complete, budget-aware travel plans. Five coordinated AI agents validate trip requirements, research grounded flight and accommodation options, construct geographically logical day-by-day itineraries, calculate itemized expenses, and persist every workflow checkpoint to PostgreSQL so users can revisit and refine any trip thread across sessions.

## Live Application

- **Frontend / Shared App URL:** [https://ais-pre-giyi7opz62vevrl4uxzxhx-1045375368919.asia-southeast1.run.app](https://ais-pre-giyi7opz62vevrl4uxzxhx-1045375368919.asia-southeast1.run.app)

> Sign in with Google to run multi-agent planning workflows, save trip threads, and continue refining itineraries from PostgreSQL checkpoints.

---

## Key Features

- **Natural-Language Trip Intake** — Submit free-form travel prompts with optional structured overrides for origin, destination, travel window, duration, travelers, budget amount, currency, and budget tier.
- **Five-Agent Streaming Pipeline** — Live Server-Sent Events (SSE) stream progress from each specialized agent as structured results populate incrementally:
  1. **Requirements & Validation Agent** — Parses and validates trip parameters, airport codes, dates, traveler counts, and budgets using strict Zod schemas.
  2. **Flight Research Agent** — Uses live Google Search grounding to research airlines, routes, durations, stops, baggage policies, and fare estimates with source citations.
  3. **Accommodation Research Agent** — Uses live Google Search grounding to identify well-reviewed hotels by neighborhood, nightly rates, amenities, and transit access.
  4. **Itinerary Architect Agent** — Builds balanced Morning, Afternoon, and Evening schedules grouped geographically with dining highlights, transit guidance, and per-activity cost estimates.
  5. **Budget & Advisory Synthesis Agent** — Reconciles itemized expenses against the target budget and compiles weather, visa/entry, transit pass, packing, cultural, and safety guidance.
- **PostgreSQL Workflow Checkpointing** — Every stage persists a JSON state snapshot under a unique thread ID (`TM-XXXXXXXX`) in PostgreSQL (Cloud SQL).
- **Session Continuation & Refinement** — Reopen any saved travel thread and send follow-up natural-language refinement requests that resume from the latest checkpoint and save a new revision.
- **Interactive Workspace Views** — Dedicated tabs for Overview, Flights comparison table, Hotels showcase, Day-by-Day Itinerary, Itemized Budget (with SVG allocation chart), Refine & Chat, Saved Threads, and Architecture & Checkpoint Inspector.
- **Input Validation Tester & Exports** — Live schema validation test bench plus one-click **Markdown** and **JSON** exports for any completed travel plan.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| Backend | Node.js, Express 4, `tsx`, Server-Sent Events (SSE) |
| AI Orchestration | `@google/genai` (server-side Interactions API + Google Search grounding) |
| Validation | Zod (shared client/server schemas) |
| Database & ORM | PostgreSQL (Cloud SQL), Drizzle ORM, `pg` |
| Authentication | Firebase Authentication (Google Sign-In popup) & `firebase-admin` token verification |

---

## Curriculum Alignment

| Objective | Implementation in TripMate AI |
| --- | --- |
| **01. Architecture & Design** | Modular 5-agent workflow connecting server-side LLM orchestration, web search grounding, PostgreSQL persistence, and REST/SSE APIs. |
| **02. NLP & Request Validation** | Strict Zod request schemas (`TravelRequestInputSchema`, `RefinementRequestSchema`) and structured JSON output schemas for reliable parsing. |
| **03. Multi-Agent Orchestration & Checkpointing** | Sequential state handoff persisted in PostgreSQL (`workflow_checkpoints` & `trip_threads`) with unique thread IDs and resumable refinements. |
| **04. Web Application Integration** | Responsive editorial workspace displaying flights, hotels, itineraries, budgets, grounded source citations, and conversation threads. |
| **05. Evaluation & Verification** | Built-in schema validator tester, per-agent execution timing and error checkpoints, TypeScript checking (`tsc --noEmit`), and exportable JSON/Markdown artifacts. |

---

## Database Schema (PostgreSQL)

Managed via Drizzle ORM in `src/db/schema.ts`:

- `users` — Synced authenticated user accounts (`uid`, `email`, `display_name`, `photo_url`).
- `trip_threads` — Saved travel sessions keyed by unique `thread_id`, storing parsed metadata, status, checkpoint count, and the latest `jsonb` trip plan.
- `workflow_checkpoints` — Ordered per-agent execution records (`step_number`, `agent_name`, `status`, `summary`, `state_snapshot`, `sources_json`, `duration_ms`).
- `thread_messages` — Conversation history linked to a thread and checkpoint ID for iterative plan refinement.

---

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/auth/me` | Required | Verifies Firebase ID token and upserts user in PostgreSQL. |
| `POST` | `/api/validate-request` | Public | Validates a travel planning request payload against Zod schemas. |
| `GET` | `/api/threads` | Required | Lists all saved travel threads for the signed-in user. |
| `GET` | `/api/threads/:threadId` | Required | Retrieves a thread with its latest plan, checkpoints, and messages. |
| `POST` | `/api/threads/plan` | Required | Starts a new 5-agent workflow and streams SSE progress + checkpoints. |
| `POST` | `/api/threads/:threadId/refine` | Required | Resumes from the latest checkpoint and applies a follow-up refinement. |
| `DELETE` | `/api/threads/:threadId` | Required | Deletes a travel thread and cascades its checkpoints and messages. |

---

## Environment Variables

Configure these environment variables locally or in your deployment platform (never commit real secrets):

```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="https://ais-pre-giyi7opz62vevrl4uxzxhx-1045375368919.asia-southeast1.run.app"

# PostgreSQL connection parameters
SQL_HOST="your-postgres-host-or-unix-socket"
SQL_USER="your-db-user"
SQL_PASSWORD="your-db-password"
SQL_DB_NAME="your-db-name"

# Used by Drizzle Kit for schema migrations
SQL_ADMIN_USER="your-db-admin-user"
SQL_ADMIN_PASSWORD="your-db-admin-password"
```

---

## Local Development

```bash
# Install dependencies
npm install

# Push Drizzle schema to PostgreSQL
npx drizzle-kit push --config=src/db/drizzle.config.ts

# Start the full-stack development server (Express + Vite on port 3000)
npm run dev

# Type-check and build for production
npm run lint
npm run build

# Run the production server
npm start
```

---

## Project Structure

```text
├── server.ts                          # Express server, API routes, SSE streaming, Vite middleware
├── index.html                         # HTML entry point & Google Fonts
├── src/
│   ├── App.tsx                        # Main workspace shell, auth state, SSE client
│   ├── index.css                      # Tailwind v4 configuration & typography tokens
│   ├── components/
│   │   ├── LandingView.tsx            # Public landing page & starter destination prompts
│   │   ├── AgentPipelineBar.tsx       # 5-agent progress stepper & checkpoint links
│   │   ├── PlanViews.tsx              # Overview, Flights, Hotels, Itinerary, Budget & Refine views
│   │   ├── SavedThreadsView.tsx       # Searchable PostgreSQL thread history table
│   │   ├── ArchitectureView.tsx       # Topology diagram, checkpoint JSON inspector, validator tester
│   │   └── ResilientImage.tsx         # Image wrapper with styled fallback container
│   ├── db/
│   │   ├── schema.ts                  # Drizzle PostgreSQL schema
│   │   ├── drizzle.config.ts          # Drizzle Kit configuration
│   │   ├── index.ts                   # Lazy PostgreSQL connection pool
│   │   └── trips.ts                   # Typed CRUD queries with ownership checks
│   ├── lib/
│   │   ├── firebase.ts                # Client Firebase Auth helper
│   │   └── firebase-admin.ts          # Server Firebase Admin ID token verifier
│   ├── middleware/
│   │   └── auth.ts                    # Express requireAuth middleware
│   ├── server/
│   │   ├── gemini.ts                  # Server-side Gemini Interactions API & search grounding helper
│   │   └── agents/workflow.ts         # 5-agent orchestrator & checkpoint refinement runner
│   ├── shared/
│   │   └── types.ts                   # Shared Zod schemas, TripPlan types, pipeline metadata
│   └── utils/
│       └── exportPlan.ts              # Markdown & JSON plan download helpers
└── package.json
```

---

## Security Notes

- All Gemini API calls run exclusively on the server side (`GEMINI_API_KEY` is never exposed to the browser).
- Every user-owned thread, checkpoint, and message query is protected by cryptographic Firebase ID token verification and scoped to the authenticated user.
- Do not commit `.env` files, service account keys, or database credentials to version control.
