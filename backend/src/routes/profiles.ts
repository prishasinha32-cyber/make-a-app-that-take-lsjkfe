import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';

interface CreateOrUpdateProfileBody {
  goal: string;
  study_hours_per_day: number;
  target_date?: string;
  onboarding_complete?: boolean;
}

export function registerProfileRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.get('/api/profile', {
    schema: {
      description: 'Get user profile',
      tags: ['profile'],
      response: {
        200: {
          description: 'User profile',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            goal: { type: 'string' },
            studyHoursPerDay: { type: 'number' },
            targetDate: { type: 'string', nullable: true },
            onboardingComplete: { type: 'boolean' },
            points: { type: 'integer' },
            streakDays: { type: 'integer' },
            lastStudyDate: { type: 'string', nullable: true },
            createdAt: { type: 'string' },
            updatedAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        404: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    app.logger.info({ userId: session.user.id }, 'Getting user profile');

    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (!profile) {
      app.logger.warn({ userId: session.user.id }, 'Profile not found');
      return reply.status(404).send({ error: 'Profile not found' });
    }

    app.logger.info({ userId: session.user.id, profileId: profile.id }, 'Profile retrieved');
    return profile;
  });

  app.fastify.post('/api/profile', {
    schema: {
      description: 'Create or update user profile',
      tags: ['profile'],
      body: {
        type: 'object',
        required: ['goal', 'study_hours_per_day'],
        properties: {
          goal: { type: 'string' },
          study_hours_per_day: { type: 'number' },
          target_date: { type: 'string' },
          onboarding_complete: { type: 'boolean' },
        },
      },
      response: {
        200: {
          description: 'Profile updated',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            goal: { type: 'string' },
            studyHoursPerDay: { type: 'number' },
            targetDate: { type: 'string', nullable: true },
            onboardingComplete: { type: 'boolean' },
            points: { type: 'integer' },
            streakDays: { type: 'integer' },
            lastStudyDate: { type: 'string', nullable: true },
            createdAt: { type: 'string' },
            updatedAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: CreateOrUpdateProfileBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { goal, study_hours_per_day, target_date, onboarding_complete } = request.body;

    app.logger.info({ userId: session.user.id, goal }, 'Creating or updating profile');

    const now = new Date().toISOString();
    const existing = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    let profile;
    if (existing) {
      const [updated] = await app.db
        .update(schema.userProfiles)
        .set({
          goal,
          studyHoursPerDay: study_hours_per_day,
          targetDate: target_date,
          onboardingComplete: onboarding_complete ?? existing.onboardingComplete,
          updatedAt: now,
        })
        .where(eq(schema.userProfiles.userId, session.user.id))
        .returning();
      profile = updated;
    } else {
      const [created] = await app.db
        .insert(schema.userProfiles)
        .values({
          id: randomUUID(),
          userId: session.user.id,
          goal,
          studyHoursPerDay: study_hours_per_day,
          targetDate: target_date,
          onboardingComplete: onboarding_complete ?? false,
          points: 0,
          streakDays: 0,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      profile = created;
    }

    app.logger.info({ userId: session.user.id, profileId: profile.id }, 'Profile saved successfully');
    return profile;
  });
}
