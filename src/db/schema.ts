import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tripThreads = pgTable('trip_threads', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  rawPrompt: text('raw_prompt').notNull(),
  origin: text('origin'),
  destination: text('destination'),
  durationDays: integer('duration_days'),
  travelers: integer('travelers'),
  budgetTarget: doublePrecision('budget_target'),
  currency: text('currency').default('USD').notNull(),
  budgetTier: text('budget_tier'),
  status: text('status').default('pending').notNull(),
  currentStep: text('current_step'),
  checkpointCount: integer('checkpoint_count').default(0).notNull(),
  latestPlanJson: jsonb('latest_plan_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workflowCheckpoints = pgTable('workflow_checkpoints', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id')
    .references(() => tripThreads.threadId, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  stepNumber: integer('step_number').notNull(),
  agentName: text('agent_name').notNull(),
  status: text('status').notNull(),
  summary: text('summary'),
  stateSnapshot: jsonb('state_snapshot').notNull(),
  sourcesJson: jsonb('sources_json'),
  durationMs: integer('duration_ms'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const threadMessages = pgTable('thread_messages', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id')
    .references(() => tripThreads.threadId, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  checkpointId: integer('checkpoint_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  tripThreads: many(tripThreads),
  checkpoints: many(workflowCheckpoints),
  messages: many(threadMessages),
}));

export const tripThreadsRelations = relations(tripThreads, ({ one, many }) => ({
  owner: one(users, {
    fields: [tripThreads.userId],
    references: [users.id],
  }),
  checkpoints: many(workflowCheckpoints),
  messages: many(threadMessages),
}));

export const workflowCheckpointsRelations = relations(workflowCheckpoints, ({ one }) => ({
  thread: one(tripThreads, {
    fields: [workflowCheckpoints.threadId],
    references: [tripThreads.threadId],
  }),
  owner: one(users, {
    fields: [workflowCheckpoints.userId],
    references: [users.id],
  }),
}));

export const threadMessagesRelations = relations(threadMessages, ({ one }) => ({
  thread: one(tripThreads, {
    fields: [threadMessages.threadId],
    references: [tripThreads.threadId],
  }),
  owner: one(users, {
    fields: [threadMessages.userId],
    references: [users.id],
  }),
}));
