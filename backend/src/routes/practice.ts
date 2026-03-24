import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq, and } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';
import { generateObject } from '../lib/ai.js';
import { z } from 'zod';

interface CreatePracticeBody {
  subject: string;
  topic: string;
  count: number;
}

interface SubmitAnswersBody {
  answers: number[];
}

interface PracticeParams {
  id: string;
}

const QuestionSchema = z.object({
  questions: z.array(z.object({
    question_text: z.string(),
    options: z.array(z.string()),
    correct_index: z.number(),
    explanation: z.string(),
  })),
});

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function registerPracticeRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.post('/api/practice', {
    schema: {
      description: 'Generate practice session',
      tags: ['practice'],
      body: {
        type: 'object',
        required: ['subject', 'topic', 'count'],
        properties: {
          subject: { type: 'string' },
          topic: { type: 'string' },
          count: { type: 'integer' },
        },
      },
      response: {
        201: {
          description: 'Practice session created',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            subject: { type: 'string' },
            topic: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question_text: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correct_index: { type: 'integer' },
                  explanation: { type: 'string' },
                },
              },
            },
            answers: { type: ['array', 'null'], items: { type: 'integer' } },
            score: { type: ['integer', 'null'] },
            completed: { type: 'boolean' },
            createdAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: CreatePracticeBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { subject, topic, count } = request.body;

    app.logger.info({ userId: session.user.id, subject, topic, count }, 'Generating practice session');

    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    const difficultyLevel = profile?.goal === 'exam-prep' ? 'hard' : 'medium';

    const { object } = await generateObject({
      schema: QuestionSchema,
      prompt: `Generate exactly ${count} multiple-choice questions on ${subject}: ${topic}.
Difficulty: ${difficultyLevel}
Each question should have:
- question_text: the question
- options: array of exactly 4 answer options
- correct_index: 0-3 index of correct answer
- explanation: brief explanation of the correct answer

Return JSON with a "questions" array.`,
    });

    const now = new Date().toISOString();
    const objData = object as any;
    const questionsArray = objData.questions || [];
    const [session_record] = await app.db
      .insert(schema.practiceSessions)
      .values({
        id: randomUUID(),
        userId: session.user.id,
        subject,
        topic,
        questions: JSON.stringify(questionsArray),
        answers: null,
        score: null,
        completed: false,
        createdAt: now,
      })
      .returning();

    app.logger.info({ userId: session.user.id, sessionId: session_record.id }, 'Practice session created');

    return reply.status(201).send({
      ...session_record,
      questions: questionsArray,
      answers: null,
    });
  });

  app.fastify.post('/api/practice/:id/submit', {
    schema: {
      description: 'Submit practice session answers',
      tags: ['practice'],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['answers'],
        properties: {
          answers: {
            type: 'array',
            items: { type: 'integer' },
          },
        },
      },
      response: {
        200: {
          description: 'Answers submitted',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            subject: { type: 'string' },
            topic: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question_text: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correct_index: { type: 'integer' },
                  explanation: { type: 'string' },
                },
              },
            },
            answers: { type: 'array', items: { type: 'integer' } },
            score: { type: 'integer' },
            completed: { type: 'boolean' },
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
        400: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: PracticeParams; Body: SubmitAnswersBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { id } = request.params;
    const { answers } = request.body;

    app.logger.info({ userId: session.user.id, sessionId: id }, 'Submitting practice session answers');

    const practice = await app.db.query.practiceSessions.findFirst({
      where: eq(schema.practiceSessions.id, id),
    });

    if (!practice) {
      return reply.status(404).send({ error: 'Practice session not found' });
    }

    if (practice.userId !== session.user.id) {
      return reply.status(403).send({ error: 'Not authorized' });
    }

    if (practice.completed) {
      return reply.status(400).send({ error: 'Already submitted' });
    }

    const questions = JSON.parse(practice.questions);
    let correctCount = 0;

    for (let i = 0; i < answers.length; i++) {
      if (answers[i] === questions[i].correct_index) {
        correctCount++;
      } else {
        // Upsert weak topic
        const now = new Date().toISOString();

        const existing = await app.db.query.weakTopics.findFirst({
          where: and(
            eq(schema.weakTopics.userId, session.user.id),
            eq(schema.weakTopics.subject, practice.subject),
            eq(schema.weakTopics.topic, practice.topic)
          ),
        });

        if (existing) {
          await app.db
            .update(schema.weakTopics)
            .set({
              wrongCount: existing.wrongCount + 1,
              lastSeen: now,
              updatedAt: now,
            })
            .where(eq(schema.weakTopics.id, existing.id));
        } else {
          await app.db
            .insert(schema.weakTopics)
            .values({
              id: randomUUID(),
              userId: session.user.id,
              subject: practice.subject,
              topic: practice.topic,
              wrongCount: 1,
              lastSeen: now,
              createdAt: now,
              updatedAt: now,
            });
        }
      }
    }

    const score = Math.round((correctCount / questions.length) * 100);
    const points = Math.floor(score / 10);

    const [updated] = await app.db
      .update(schema.practiceSessions)
      .set({
        answers: JSON.stringify(answers),
        score,
        completed: true,
      })
      .where(eq(schema.practiceSessions.id, id))
      .returning();

    // Update user profile
    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (profile) {
      const today = getToday();
      const yesterday = addDays(today, -1);
      const newPoints = profile.points + points;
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

      app.logger.info({ userId: session.user.id, points: newPoints, streak: newStreak, score }, 'Practice session scored');
    }

    return {
      ...updated,
      questions,
      answers,
    };
  });
}
