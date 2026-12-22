import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  RefinementRequestSchema,
  TravelRequestInputSchema,
  type TripPlan,
} from './src/shared/types.ts';
import {
  createTripThreadRecord,
  deleteThreadForUser,
  getOrCreateUser,
  getThreadDetailForUser,
  insertCheckpointRecord,
  listThreadsForUser,
  updateTripThreadRecord,
} from './src/db/trips.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { refineTripThread, runNewTravelWorkflow } from './src/server/agents/workflow.ts';
import { formatGeminiError } from './src/server/gemini.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function generateThreadId(): string {
  const short = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TM-${short}`;
}

function sendSseEvent(res: Response, event: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Sync authenticated user profile into PostgreSQL
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = (req.user!.name as string | undefined) ?? null;
      const photoUrl = (req.user!.picture as string | undefined) ?? null;
      const user = await getOrCreateUser(uid, email, displayName, photoUrl);
      res.json({
        user: {
          id: user.id,
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoUrl: user.photoUrl,
        },
      });
    } catch (error) {
      console.error('Failed to sync user profile:', error);
      res.status(500).json({ error: 'Unable to load user profile.' });
    }
  });

  // Stateless request validator honoring Pydantic-style contract checking
  app.post('/api/validate-request', (req: Request, res: Response) => {
    const parsed = TravelRequestInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        valid: false,
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'request',
          message: issue.message,
        })),
      });
      return;
    }
    res.json({ valid: true, data: parsed.data });
  });

  // List saved travel threads for authenticated user
  app.get('/api/threads', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      await getOrCreateUser(
        uid,
        email,
        (req.user!.name as string | undefined) ?? null,
        (req.user!.picture as string | undefined) ?? null,
      );
      const threads = await listThreadsForUser(uid);
      res.json({ threads });
    } catch (error) {
      console.error('Failed to list threads:', error);
      res.status(500).json({ error: 'Unable to load your saved trips.' });
    }
  });

  // Fetch full thread detail with checkpoints and conversation messages
  app.get('/api/threads/:threadId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const threadId = String(req.params.threadId || '').trim();
      if (!threadId || threadId.length > 64) {
        res.status(400).json({ error: 'Invalid thread identifier.' });
        return;
      }
      const detail = await getThreadDetailForUser(req.user!.uid, threadId);
      if (!detail) {
        res.status(404).json({ error: 'Travel thread not found.' });
        return;
      }
      res.json({ thread: detail });
    } catch (error) {
      console.error('Failed to load thread detail:', error);
      res.status(500).json({ error: 'Unable to load this travel plan.' });
    }
  });

  // Start a new multi-agent planning workflow and stream SSE progress + checkpoints
  app.post('/api/threads/plan', requireAuth, async (req: AuthRequest, res: Response) => {
    const parsed = TravelRequestInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid travel request.',
        issues: parsed.error.issues,
      });
      return;
    }

    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    let user;
    try {
      user = await getOrCreateUser(
        uid,
        email,
        (req.user!.name as string | undefined) ?? null,
        (req.user!.picture as string | undefined) ?? null,
      );
    } catch (error) {
      console.error('Failed to initialize user before planning:', error);
      res.status(500).json({ error: 'Database unavailable. Please try again.' });
      return;
    }

    const threadId = generateThreadId();
    const initialTitle =
      parsed.data.destination?.trim()
        ? `Trip to ${parsed.data.destination.trim()}`
        : parsed.data.prompt.slice(0, 64);

    try {
      await createTripThreadRecord({
        threadId,
        userId: user.id,
        title: initialTitle,
        rawPrompt: parsed.data.prompt,
        origin: parsed.data.origin,
        destination: parsed.data.destination,
        durationDays: parsed.data.durationDays,
        travelers: parsed.data.travelers,
        budgetTarget: parsed.data.budgetAmount,
        currency: parsed.data.currency || 'USD',
        budgetTier: parsed.data.budgetTier,
      });
    } catch (error) {
      console.error('Failed to create trip thread:', error);
      res.status(500).json({ error: 'Unable to initialize travel thread.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let currentAgentName = 'Requirements & Validation';
    try {
      await runNewTravelWorkflow({
        threadId,
        userId: user.id,
        input: parsed.data,
        emit: (event) => {
          if (event.type === 'agent_started') {
            currentAgentName = event.agentName;
          }
          sendSseEvent(res, event as unknown as Record<string, unknown>);
        },
      });
    } catch (error) {
      const cleanMessage = formatGeminiError(error);
      console.error(`Workflow failed on thread ${threadId}:`, error);
      try {
        await updateTripThreadRecord(threadId, user.id, {
          status: 'failed',
          currentStep: currentAgentName,
        });
        await insertCheckpointRecord({
          threadId,
          userId: user.id,
          stepNumber: 0,
          agentName: currentAgentName,
          status: 'failed',
          summary: cleanMessage,
          stateSnapshot: { error: cleanMessage },
        });
      } catch (dbErr) {
        console.error('Failed to persist workflow error checkpoint:', dbErr);
      }
      sendSseEvent(res, {
        type: 'workflow_error',
        error: cleanMessage,
        failedAgent: currentAgentName,
        threadId,
      });
    } finally {
      res.end();
    }
  });

  // Refine an existing saved travel thread from its latest PostgreSQL checkpoint
  app.post(
    '/api/threads/:threadId/refine',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsed = RefinementRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please enter a valid refinement request.',
        });
        return;
      }

      const threadId = String(req.params.threadId || '').trim();
      try {
        const user = await getOrCreateUser(
          req.user!.uid,
          req.user!.email ?? '',
          (req.user!.name as string | undefined) ?? null,
          (req.user!.picture as string | undefined) ?? null,
        );
        const existing = await getThreadDetailForUser(req.user!.uid, threadId);
        if (!existing) {
          res.status(404).json({ error: 'Travel thread not found.' });
          return;
        }
        if (!existing.latestPlanJson) {
          res.status(400).json({
            error: 'This thread does not have a completed travel plan yet to refine.',
          });
          return;
        }

        const nextStepNumber =
          existing.checkpoints.reduce((max, cp) => Math.max(max, cp.stepNumber), 5) + 1;

        const result = await refineTripThread({
          threadId,
          userId: user.id,
          existingPlan: existing.latestPlanJson as TripPlan,
          nextStepNumber,
          message: parsed.data.message,
        });

        const updatedThread = await getThreadDetailForUser(req.user!.uid, threadId);
        res.json({
          thread: updatedThread,
          checkpoint: result.checkpoint,
          assistantReply: result.assistantReply,
        });
      } catch (error) {
        console.error(`Failed to refine thread ${threadId}:`, error);
        res.status(500).json({ error: formatGeminiError(error) });
      }
    },
  );

  // Delete a saved travel thread (cascades checkpoints & messages)
  app.delete('/api/threads/:threadId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const threadId = String(req.params.threadId || '').trim();
      const deleted = await deleteThreadForUser(req.user!.uid, threadId);
      if (!deleted) {
        res.status(404).json({ error: 'Travel thread not found.' });
        return;
      }
      res.json({ deleted: true, threadId });
    } catch (error) {
      console.error('Failed to delete thread:', error);
      res.status(500).json({ error: 'Unable to delete travel thread.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
