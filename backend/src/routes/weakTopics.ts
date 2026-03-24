import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';

export function registerWeakTopicRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.get('/api/weak-topics', {
    schema: {
      description: 'Get weak topics for user',
      tags: ['weak-topics'],
      response: {
        200: {
          description: 'Weak topics list',
          type: 'object',
          properties: {
            topics: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  userId: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
                  wrongCount: { type: 'integer' },
                  lastSeen: { type: 'string' },
                  createdAt: { type: 'string' },
                  updatedAt: { type: 'string' },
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
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    app.logger.info({ userId: session.user.id }, 'Fetching weak topics');

    const topics = await app.db.query.weakTopics.findMany({
      where: eq(schema.weakTopics.userId, session.user.id),
      orderBy: (topics, { desc }) => desc(topics.wrongCount),
    });

    app.logger.info({ userId: session.user.id, count: topics.length }, 'Weak topics fetched');
    return { topics };
  });
}
