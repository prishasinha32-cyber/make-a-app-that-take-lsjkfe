import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, gte, lte } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';
import { generateObject } from '../lib/ai.js';
import { z } from 'zod';

interface GetTimetableQuery {
  from?: string;
  to?: string;
}

interface CreateTimetableBody {
  days_ahead: number;
  regenerate?: boolean;
}

interface CompleteTimetableParams {
  id: string;
}

interface SkipTimetableParams {
  id: string;
}

const TimetableSchema = z.object({
  entries: z.array(z.object({
    date: z.string(),
    subject: z.string(),
    topic: z.string(),
    duration_minutes: z.number(),
  })),
});

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function getTomorrow(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function registerTimetableRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.get('/api/timetable', {
    schema: {
      description: 'Get timetable entries',
      tags: ['timetable'],
      querystring: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
          to: { type: 'string', description: 'End date (YYYY-MM-DD)' },
        },
      },
      response: {
        200: {
          description: 'Timetable entries',
          type: 'object',
          properties: {
            entries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  userId: { type: 'string' },
                  date: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  completed: { type: 'boolean' },
                  skipped: { type: 'boolean' },
                  createdAt: { type: 'string' },
                },
              },
            },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Querystring: GetTimetableQuery }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { from, to } = request.query as GetTimetableQuery;

    app.logger.info({ userId: session.user.id, from, to }, 'Fetching timetable');

    let query = app.db.query.timetableEntries.findMany({
      where: eq(schema.timetableEntries.userId, session.user.id),
      orderBy: (entries, { asc }) => asc(entries.date),
    });

    if (from || to) {
      const conditions = [eq(schema.timetableEntries.userId, session.user.id)];
      if (from) conditions.push(gte(schema.timetableEntries.date, from));
      if (to) conditions.push(lte(schema.timetableEntries.date, to));

      const entries = await app.db.query.timetableEntries.findMany({
        where: and(...conditions),
        orderBy: (entries, { asc }) => asc(entries.date),
      });
      return { entries };
    }

    const entries = await query;
    return { entries };
  });

  app.fastify.post('/api/timetable', {
    schema: {
      description: 'Generate timetable',
      tags: ['timetable'],
      body: {
        type: 'object',
        required: ['days_ahead'],
        properties: {
          days_ahead: { type: 'integer' },
          regenerate: { type: 'boolean' },
        },
      },
      response: {
        201: {
          description: 'Timetable generated',
          type: 'object',
          properties: {
            entries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  userId: { type: 'string' },
                  date: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  completed: { type: 'boolean' },
                  skipped: { type: 'boolean' },
                  createdAt: { type: 'string' },
                },
              },
            },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: CreateTimetableBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { days_ahead, regenerate } = request.body;

    app.logger.info({ userId: session.user.id, daysAhead: days_ahead, regenerate }, 'Generating timetable');

    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (!profile) {
      return reply.status(400).send({ error: 'User profile not found' });
    }

    const weakTopics = await app.db.query.weakTopics.findMany({
      where: eq(schema.weakTopics.userId, session.user.id),
      orderBy: (topics, { desc }) => desc(topics.wrongCount),
    });

    const today = getToday();
    const tomorrow = getTomorrow();

    if (regenerate) {
      app.logger.info({ userId: session.user.id }, 'Regenerating - deleting future entries');
      await app.db
        .delete(schema.timetableEntries)
        .where(
          and(
            eq(schema.timetableEntries.userId, session.user.id),
            gte(schema.timetableEntries.date, tomorrow),
            eq(schema.timetableEntries.completed, false),
            eq(schema.timetableEntries.skipped, false)
          )
        );
    }

    const weakTopicsText = weakTopics.length > 0
      ? weakTopics.map(t => `${t.subject}: ${t.topic} (${t.wrongCount} errors)`).join(', ')
      : 'None';

    const dailyMinutes = Math.round(profile.studyHoursPerDay * 60);

    const prompt = `Generate a smart study timetable for ${days_ahead} days starting from tomorrow (${tomorrow}).
User's daily study target: ${dailyMinutes} minutes
User's goal: ${profile.goal}
${profile.targetDate ? `Target completion date: ${profile.targetDate}` : ''}
Weak topics to prioritize: ${weakTopicsText}

Create a JSON with an "entries" array. Each entry has: { date (YYYY-MM-DD), subject, topic, duration_minutes }
- Each day's total duration should sum to approximately ${dailyMinutes} minutes
- Distribute subjects/topics across all ${days_ahead} days
- Prioritize weak topics with more sessions
- Use varied subjects to keep learning engaging
- Topics should be specific and practical

Return ONLY valid JSON.`;

    const { object } = await generateObject({
      schema: TimetableSchema,
      prompt,
    });

    const now = new Date().toISOString();
    const createdEntries = [];

    for (const entry of (object as any).entries || []) {
      const [created] = await app.db
        .insert(schema.timetableEntries)
        .values({
          id: randomUUID(),
          userId: session.user.id,
          date: entry.date,
          subject: entry.subject,
          topic: entry.topic,
          durationMinutes: entry.duration_minutes,
          completed: false,
          skipped: false,
          createdAt: now,
        })
        .returning();
      createdEntries.push(created);
    }

    app.logger.info({ userId: session.user.id, count: createdEntries.length }, 'Timetable generated successfully');
    return reply.status(201).send({ entries: createdEntries });
  });

  app.fastify.post('/api/timetable/:id/complete', {
    schema: {
      description: 'Mark timetable entry as completed',
      tags: ['timetable'],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Entry completed',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            date: { type: 'string' },
            subject: { type: 'string' },
            topic: { type: 'string' },
            durationMinutes: { type: 'integer' },
            completed: { type: 'boolean' },
            skipped: { type: 'boolean' },
            createdAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        403: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        404: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: CompleteTimetableParams }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { id } = request.params;

    app.logger.info({ userId: session.user.id, entryId: id }, 'Marking timetable entry as completed');

    const entry = await app.db.query.timetableEntries.findFirst({
      where: eq(schema.timetableEntries.id, id),
    });

    if (!entry) {
      return reply.status(404).send({ error: 'Timetable entry not found' });
    }

    if (entry.userId !== session.user.id) {
      return reply.status(403).send({ error: 'Not authorized' });
    }

    const [updated] = await app.db
      .update(schema.timetableEntries)
      .set({ completed: true })
      .where(eq(schema.timetableEntries.id, id))
      .returning();

    // Award points
    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (profile) {
      const today = getToday();
      const yesterday = addDays(today, -1);
      const newPoints = profile.points + 10;
      let newStreak = profile.streakDays;

      if (profile.lastStudyDate === yesterday || profile.lastStudyDate === today) {
        newStreak = (profile.lastStudyDate === today) ? newStreak : newStreak + 1;
      } else {
        newStreak = 1;
      }

      await app.db
        .update(schema.userProfiles)
        .set({
          points: newPoints,
          streakDays: newStreak,
          lastStudyDate: today,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.userProfiles.userId, session.user.id));

      app.logger.info({ userId: session.user.id, points: newPoints, streak: newStreak }, 'Points and streak updated');
    }

    app.logger.info({ userId: session.user.id, entryId: id }, 'Timetable entry completed');
    return updated;
  });

  app.fastify.post('/api/timetable/:id/skip', {
    schema: {
      description: 'Skip timetable entry and reschedule',
      tags: ['timetable'],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Entry skipped and rescheduled',
          type: 'object',
          properties: {
            skipped_entry: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                userId: { type: 'string' },
                date: { type: 'string' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                durationMinutes: { type: 'integer' },
                completed: { type: 'boolean' },
                skipped: { type: 'boolean' },
                createdAt: { type: 'string' },
              },
            },
            rescheduled_entry: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                userId: { type: 'string' },
                date: { type: 'string' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                durationMinutes: { type: 'integer' },
                completed: { type: 'boolean' },
                skipped: { type: 'boolean' },
                createdAt: { type: 'string' },
              },
            },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        403: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        404: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: SkipTimetableParams }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { id } = request.params;

    app.logger.info({ userId: session.user.id, entryId: id }, 'Skipping and rescheduling timetable entry');

    const entry = await app.db.query.timetableEntries.findFirst({
      where: eq(schema.timetableEntries.id, id),
    });

    if (!entry) {
      return reply.status(404).send({ error: 'Timetable entry not found' });
    }

    if (entry.userId !== session.user.id) {
      return reply.status(403).send({ error: 'Not authorized' });
    }

    // Mark as skipped
    const [skippedEntry] = await app.db
      .update(schema.timetableEntries)
      .set({ skipped: true })
      .where(eq(schema.timetableEntries.id, id))
      .returning();

    // Create new entry for next day
    const nextDate = addDays(entry.date, 1);
    const now = new Date().toISOString();
    const [reschedEntry] = await app.db
      .insert(schema.timetableEntries)
      .values({
        id: randomUUID(),
        userId: session.user.id,
        date: nextDate,
        subject: entry.subject,
        topic: entry.topic,
        durationMinutes: entry.durationMinutes,
        completed: false,
        skipped: false,
        createdAt: now,
      })
      .returning();

    app.logger.info({ userId: session.user.id, skipped: skippedEntry.id, rescheduled: reschedEntry.id }, 'Entry skipped and rescheduled');
    return { skipped_entry: skippedEntry, rescheduled_entry: reschedEntry };
  });
}
