import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { threadMessages, tripThreads, users, workflowCheckpoints } from './schema.ts';
import type {
  GroundedSource,
  ThreadMessageDTO,
  TripPlan,
  TripThreadDetailDTO,
  TripThreadSummaryDTO,
  WorkflowCheckpointDTO,
} from '../shared/types.ts';

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : String(value);
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null,
) {
  try {
    const [user] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          photoUrl: photoUrl ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to access user account record.', { cause: error });
  }
}

export async function listThreadsForUser(uid: string): Promise<TripThreadSummaryDTO[]> {
  try {
    const rows = await db
      .select({
        id: tripThreads.id,
        threadId: tripThreads.threadId,
        title: tripThreads.title,
        rawPrompt: tripThreads.rawPrompt,
        origin: tripThreads.origin,
        destination: tripThreads.destination,
        durationDays: tripThreads.durationDays,
        travelers: tripThreads.travelers,
        budgetTarget: tripThreads.budgetTarget,
        currency: tripThreads.currency,
        budgetTier: tripThreads.budgetTier,
        status: tripThreads.status,
        currentStep: tripThreads.currentStep,
        checkpointCount: tripThreads.checkpointCount,
        createdAt: tripThreads.createdAt,
        updatedAt: tripThreads.updatedAt,
      })
      .from(tripThreads)
      .innerJoin(users, eq(tripThreads.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(tripThreads.updatedAt));

    return rows.map((row) => ({
      ...row,
      createdAt: toIso(row.createdAt),
      updatedAt: toIso(row.updatedAt),
    }));
  } catch (error) {
    console.error('Database listThreadsForUser failed:', error);
    throw new Error('Failed to load saved travel threads.', { cause: error });
  }
}

export async function getThreadDetailForUser(
  uid: string,
  threadId: string,
): Promise<TripThreadDetailDTO | null> {
  try {
    const [row] = await db
      .select({
        id: tripThreads.id,
        threadId: tripThreads.threadId,
        title: tripThreads.title,
        rawPrompt: tripThreads.rawPrompt,
        origin: tripThreads.origin,
        destination: tripThreads.destination,
        durationDays: tripThreads.durationDays,
        travelers: tripThreads.travelers,
        budgetTarget: tripThreads.budgetTarget,
        currency: tripThreads.currency,
        budgetTier: tripThreads.budgetTier,
        status: tripThreads.status,
        currentStep: tripThreads.currentStep,
        checkpointCount: tripThreads.checkpointCount,
        latestPlanJson: tripThreads.latestPlanJson,
        createdAt: tripThreads.createdAt,
        updatedAt: tripThreads.updatedAt,
        ownerUid: users.uid,
      })
      .from(tripThreads)
      .innerJoin(users, eq(tripThreads.userId, users.id))
      .where(and(eq(tripThreads.threadId, threadId), eq(users.uid, uid)));

    if (!row) return null;

    const checkpoints = await db
      .select({
        id: workflowCheckpoints.id,
        threadId: workflowCheckpoints.threadId,
        stepNumber: workflowCheckpoints.stepNumber,
        agentName: workflowCheckpoints.agentName,
        status: workflowCheckpoints.status,
        summary: workflowCheckpoints.summary,
        stateSnapshot: workflowCheckpoints.stateSnapshot,
        sourcesJson: workflowCheckpoints.sourcesJson,
        durationMs: workflowCheckpoints.durationMs,
        createdAt: workflowCheckpoints.createdAt,
      })
      .from(workflowCheckpoints)
      .where(eq(workflowCheckpoints.threadId, threadId))
      .orderBy(asc(workflowCheckpoints.stepNumber), asc(workflowCheckpoints.createdAt));

    const messages = await db
      .select({
        id: threadMessages.id,
        threadId: threadMessages.threadId,
        role: threadMessages.role,
        content: threadMessages.content,
        checkpointId: threadMessages.checkpointId,
        createdAt: threadMessages.createdAt,
      })
      .from(threadMessages)
      .where(eq(threadMessages.threadId, threadId))
      .orderBy(asc(threadMessages.createdAt));

    const checkpointDtos: WorkflowCheckpointDTO[] = checkpoints.map((cp) => ({
      id: cp.id,
      threadId: cp.threadId,
      stepNumber: cp.stepNumber,
      agentName: cp.agentName,
      status: cp.status,
      summary: cp.summary,
      stateSnapshot: (cp.stateSnapshot ?? {}) as Record<string, unknown>,
      sourcesJson: (cp.sourcesJson ?? null) as GroundedSource[] | null,
      durationMs: cp.durationMs,
      createdAt: toIso(cp.createdAt),
    }));

    const messageDtos: ThreadMessageDTO[] = messages.map((msg) => ({
      id: msg.id,
      threadId: msg.threadId,
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
      checkpointId: msg.checkpointId,
      createdAt: toIso(msg.createdAt),
    }));

    return {
      id: row.id,
      threadId: row.threadId,
      title: row.title,
      rawPrompt: row.rawPrompt,
      origin: row.origin,
      destination: row.destination,
      durationDays: row.durationDays,
      travelers: row.travelers,
      budgetTarget: row.budgetTarget,
      currency: row.currency,
      budgetTier: row.budgetTier,
      status: row.status,
      currentStep: row.currentStep,
      checkpointCount: row.checkpointCount,
      latestPlanJson: (row.latestPlanJson ?? null) as TripPlan | null,
      createdAt: toIso(row.createdAt),
      updatedAt: toIso(row.updatedAt),
      checkpoints: checkpointDtos,
      messages: messageDtos,
    };
  } catch (error) {
    console.error('Database getThreadDetailForUser failed:', error);
    throw new Error('Failed to load travel thread details.', { cause: error });
  }
}

export async function createTripThreadRecord(params: {
  threadId: string;
  userId: number;
  title: string;
  rawPrompt: string;
  origin?: string;
  destination?: string;
  durationDays?: number;
  travelers?: number;
  budgetTarget?: number;
  currency?: string;
  budgetTier?: string;
}) {
  try {
    const [created] = await db
      .insert(tripThreads)
      .values({
        threadId: params.threadId,
        userId: params.userId,
        title: params.title,
        rawPrompt: params.rawPrompt,
        origin: params.origin ?? null,
        destination: params.destination ?? null,
        durationDays: params.durationDays ?? null,
        travelers: params.travelers ?? null,
        budgetTarget: params.budgetTarget ?? null,
        currency: params.currency ?? 'USD',
        budgetTier: params.budgetTier ?? null,
        status: 'running',
        currentStep: 'intake_agent',
        checkpointCount: 0,
        updatedAt: new Date(),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database createTripThreadRecord failed:', error);
    throw new Error('Failed to create travel thread.', { cause: error });
  }
}

export async function updateTripThreadRecord(
  threadId: string,
  userId: number,
  updates: Partial<{
    title: string;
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
    latestPlanJson: TripPlan | null;
  }>,
) {
  try {
    const [updated] = await db
      .update(tripThreads)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(and(eq(tripThreads.threadId, threadId), eq(tripThreads.userId, userId)))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database updateTripThreadRecord failed:', error);
    throw new Error('Failed to update travel thread.', { cause: error });
  }
}

export async function insertCheckpointRecord(params: {
  threadId: string;
  userId: number;
  stepNumber: number;
  agentName: string;
  status: string;
  summary: string;
  stateSnapshot: Record<string, unknown>;
  sourcesJson?: GroundedSource[];
  durationMs?: number;
}): Promise<WorkflowCheckpointDTO> {
  try {
    const [cp] = await db
      .insert(workflowCheckpoints)
      .values({
        threadId: params.threadId,
        userId: params.userId,
        stepNumber: params.stepNumber,
        agentName: params.agentName,
        status: params.status,
        summary: params.summary,
        stateSnapshot: params.stateSnapshot,
        sourcesJson: params.sourcesJson ?? [],
        durationMs: params.durationMs ?? null,
      })
      .returning();

    return {
      id: cp.id,
      threadId: cp.threadId,
      stepNumber: cp.stepNumber,
      agentName: cp.agentName,
      status: cp.status,
      summary: cp.summary,
      stateSnapshot: (cp.stateSnapshot ?? {}) as Record<string, unknown>,
      sourcesJson: (cp.sourcesJson ?? null) as GroundedSource[] | null,
      durationMs: cp.durationMs,
      createdAt: toIso(cp.createdAt),
    };
  } catch (error) {
    console.error('Database insertCheckpointRecord failed:', error);
    throw new Error('Failed to save workflow checkpoint.', { cause: error });
  }
}

export async function insertThreadMessageRecord(params: {
  threadId: string;
  userId: number;
  role: 'user' | 'assistant';
  content: string;
  checkpointId?: number | null;
}): Promise<ThreadMessageDTO> {
  try {
    const [msg] = await db
      .insert(threadMessages)
      .values({
        threadId: params.threadId,
        userId: params.userId,
        role: params.role,
        content: params.content,
        checkpointId: params.checkpointId ?? null,
      })
      .returning();

    return {
      id: msg.id,
      threadId: msg.threadId,
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
      checkpointId: msg.checkpointId,
      createdAt: toIso(msg.createdAt),
    };
  } catch (error) {
    console.error('Database insertThreadMessageRecord failed:', error);
    throw new Error('Failed to save conversation message.', { cause: error });
  }
}

export async function deleteThreadForUser(uid: string, threadId: string): Promise<boolean> {
  try {
    const [existing] = await db
      .select({ id: tripThreads.id })
      .from(tripThreads)
      .innerJoin(users, eq(tripThreads.userId, users.id))
      .where(and(eq(tripThreads.threadId, threadId), eq(users.uid, uid)));

    if (!existing) return false;

    await db.delete(tripThreads).where(eq(tripThreads.id, existing.id));
    return true;
  } catch (error) {
    console.error('Database deleteThreadForUser failed:', error);
    throw new Error('Failed to delete travel thread.', { cause: error });
  }
}
