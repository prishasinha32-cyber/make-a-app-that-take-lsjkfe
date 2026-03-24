import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq, and } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function registerStatsRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.get('/api/stats', {
    schema: {
      description: 'Get user statistics',
      tags: ['stats'],
      response: {
        200: {
          description: 'User statistics',
          type: 'object',
          properties: {
            points: { type: 'integer' },
            streak_days: { type: 'integer' },
            questions_asked: { type: 'integer' },
            sessions_completed: { type: 'integer' },
            weak_topic_count: { type: 'integer' },
            daily_challenge_streak: { type: 'integer' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    app.logger.info({ userId: session.user.id }, 'Fetching user statistics');

    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    const questions = await app.db.query.questions.findMany({
      where: eq(schema.questions.userId, session.user.id),
    });

    const sessions = await app.db.query.practiceSessions.findMany({
      where: eq(schema.practiceSessions.userId, session.user.id),
    });

    const weakTopics = await app.db.query.weakTopics.findMany({
      where: eq(schema.weakTopics.userId, session.user.id),
    });

    // Calculate daily challenge streak - consecutive days going backwards from today
    let dailyChallengeStreak = 0;
    const today = getToday();
    let checkDate = today;

    while (true) {
      const challenge = await app.db.query.dailyChallenges.findFirst({
        where: and(
          eq(schema.dailyChallenges.userId, session.user.id),
          eq(schema.dailyChallenges.date, checkDate),
          eq(schema.dailyChallenges.completed, true)
        ),
      });

      if (!challenge) {
        break;
      }

      dailyChallengeStreak++;
      checkDate = addDays(checkDate, -1);
    }

    const sessionsCompleted = sessions.filter(s => s.completed).length;

    const stats = {
      points: profile?.points ?? 0,
      streak_days: profile?.streakDays ?? 0,
      questions_asked: questions.length,
      sessions_completed: sessionsCompleted,
      weak_topic_count: weakTopics.length,
      daily_challenge_streak: dailyChallengeStreak,
    };

    app.logger.info({ userId: session.user.id, stats }, 'Statistics retrieved');
    return stats;
  });
}
