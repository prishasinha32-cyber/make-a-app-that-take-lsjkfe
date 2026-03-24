import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq, and } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';
import { generateObject } from '../lib/ai.js';
import { z } from 'zod';

interface SubmitAnswersBody {
  answers: number[];
}

const DailyChallengeSchema = z.object({
  questions: z.array(z.object({
    question_text: z.string(),
    options: z.array(z.string()),
    correct_index: z.number(),
    explanation: z.string(),
    subject: z.string(),
    topic: z.string(),
  })),
});

const WeeklyChallengeSchema = z.object({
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

function getMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split('T')[0];
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function registerChallengeRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.get('/api/daily-challenge', {
    schema: {
      description: 'Get today\'s daily challenge',
      tags: ['challenges'],
      response: {
        200: {
          description: 'Daily challenge',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            date: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question_text: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correct_index: { type: 'integer' },
                  explanation: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
                },
              },
            },
            completed: { type: 'boolean' },
            score: { type: ['integer', 'null'] },
            createdAt: { type: 'string' },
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

    const today = getToday();

    app.logger.info({ userId: session.user.id, date: today }, 'Getting daily challenge');

    let challenge = await app.db.query.dailyChallenges.findFirst({
      where: eq(schema.dailyChallenges.userId, session.user.id),
    });

    if (!challenge || challenge.date !== today) {
      app.logger.info({ userId: session.user.id }, 'Generating new daily challenge');

      const { object } = await generateObject({
        schema: DailyChallengeSchema,
        prompt: `Generate exactly 5 mixed-subject multiple-choice questions at medium difficulty.
Topics can be from: Mathematics, Physics, Chemistry, Biology, English, History, etc.

Each question should have:
- question_text: the question
- options: array of exactly 4 answer options
- correct_index: 0-3 index of correct answer
- explanation: brief explanation
- subject: the subject area
- topic: the specific topic

Return JSON with a "questions" array.`,
      });

      const now = new Date().toISOString();
      const objData = object as any;
      const questionsArray = objData.questions || [];
      const [created] = await app.db
        .insert(schema.dailyChallenges)
        .values({
          id: randomUUID(),
          userId: session.user.id,
          date: today,
          questions: JSON.stringify(questionsArray),
          completed: false,
          score: null,
          createdAt: now,
        })
        .returning();

      challenge = created;
      app.logger.info({ userId: session.user.id, challengeId: created.id }, 'Daily challenge created');
    }

    const questions = JSON.parse(challenge.questions);

    return {
      ...challenge,
      questions,
    };
  });

  app.fastify.post('/api/daily-challenge/submit', {
    schema: {
      description: 'Submit daily challenge answers',
      tags: ['challenges'],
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
          description: 'Challenge submitted',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            date: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question_text: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correct_index: { type: 'integer' },
                  explanation: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
                },
              },
            },
            completed: { type: 'boolean' },
            score: { type: 'integer' },
            createdAt: { type: 'string' },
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
        400: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: SubmitAnswersBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { answers } = request.body;
    const today = getToday();

    app.logger.info({ userId: session.user.id, date: today }, 'Submitting daily challenge');

    const challenge = await app.db.query.dailyChallenges.findFirst({
      where: eq(schema.dailyChallenges.userId, session.user.id),
    });

    if (!challenge || challenge.date !== today) {
      return reply.status(404).send({ error: 'Daily challenge not found' });
    }

    if (challenge.completed) {
      return reply.status(400).send({ error: 'Already submitted' });
    }

    const questions = JSON.parse(challenge.questions);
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
            eq(schema.weakTopics.subject, questions[i].subject),
            eq(schema.weakTopics.topic, questions[i].topic)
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
              subject: questions[i].subject,
              topic: questions[i].topic,
              wrongCount: 1,
              lastSeen: now,
              createdAt: now,
              updatedAt: now,
            });
        }
      }
    }

    const score = Math.round((correctCount / questions.length) * 100);

    const [updated] = await app.db
      .update(schema.dailyChallenges)
      .set({
        completed: true,
        score,
      })
      .where(eq(schema.dailyChallenges.id, challenge.id))
      .returning();

    // Award points and update streak
    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (profile) {
      const yesterday = addDays(today, -1);
      const newPoints = profile.points + 50;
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

      app.logger.info({ userId: session.user.id, points: newPoints, score }, 'Daily challenge scored');
    }

    return {
      ...updated,
      questions,
    };
  });

  app.fastify.get('/api/weekly-challenge', {
    schema: {
      description: 'Get this week\'s weekly challenge',
      tags: ['challenges'],
      response: {
        200: {
          description: 'Weekly challenge',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            weekStart: { type: 'string' },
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
            completed: { type: 'boolean' },
            score: { type: ['integer', 'null'] },
            createdAt: { type: 'string' },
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

    const monday = getMonday();

    app.logger.info({ userId: session.user.id, weekStart: monday }, 'Getting weekly challenge');

    let challenge = await app.db.query.weeklyChallenges.findFirst({
      where: eq(schema.weeklyChallenges.userId, session.user.id),
    });

    if (!challenge || challenge.weekStart !== monday) {
      app.logger.info({ userId: session.user.id }, 'Generating new weekly challenge');

      const { object } = await generateObject({
        schema: WeeklyChallengeSchema,
        prompt: `Generate exactly 10 KAIST-level hard multiple-choice questions.
These should be advanced, requiring deep reasoning, multi-step problem solving, and university-level knowledge.
Topics can span across: Advanced Mathematics, Theoretical Physics, Organic Chemistry, Advanced Biology, Literary Analysis, etc.

Each question should have:
- question_text: the challenging question
- options: array of exactly 4 answer options
- correct_index: 0-3 index of correct answer
- explanation: detailed explanation of the correct answer and why others are wrong

Return JSON with a "questions" array.`,
      });

      const now = new Date().toISOString();
      const objData = object as any;
      const questionsArray = objData.questions || [];
      const [created] = await app.db
        .insert(schema.weeklyChallenges)
        .values({
          id: randomUUID(),
          userId: session.user.id,
          weekStart: monday,
          questions: JSON.stringify(questionsArray),
          completed: false,
          score: null,
          createdAt: now,
        })
        .returning();

      challenge = created;
      app.logger.info({ userId: session.user.id, challengeId: created.id }, 'Weekly challenge created');
    }

    const questions = JSON.parse(challenge.questions);

    return {
      ...challenge,
      questions,
    };
  });

  app.fastify.post('/api/weekly-challenge/submit', {
    schema: {
      description: 'Submit weekly challenge answers',
      tags: ['challenges'],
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
          description: 'Challenge submitted',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            weekStart: { type: 'string' },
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
            completed: { type: 'boolean' },
            score: { type: 'integer' },
            createdAt: { type: 'string' },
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
        400: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: SubmitAnswersBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { answers } = request.body;
    const monday = getMonday();

    app.logger.info({ userId: session.user.id, weekStart: monday }, 'Submitting weekly challenge');

    const challenge = await app.db.query.weeklyChallenges.findFirst({
      where: eq(schema.weeklyChallenges.userId, session.user.id),
    });

    if (!challenge || challenge.weekStart !== monday) {
      return reply.status(404).send({ error: 'Weekly challenge not found' });
    }

    if (challenge.completed) {
      return reply.status(400).send({ error: 'Already submitted' });
    }

    const questions = JSON.parse(challenge.questions);
    let correctCount = 0;

    for (let i = 0; i < answers.length; i++) {
      if (answers[i] !== questions[i].correct_index) {
        // Upsert weak topic (for weekly, we don't have subject/topic in the questions, so skip)
      } else {
        correctCount++;
      }
    }

    const score = Math.round((correctCount / questions.length) * 100);

    const [updated] = await app.db
      .update(schema.weeklyChallenges)
      .set({
        completed: true,
        score,
      })
      .where(eq(schema.weeklyChallenges.id, challenge.id))
      .returning();

    // Award points
    const profile = await app.db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, session.user.id),
    });

    if (profile) {
      const newPoints = profile.points + 200;

      await app.db
        .update(schema.userProfiles)
        .set({
          points: newPoints,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.userProfiles.userId, session.user.id));

      app.logger.info({ userId: session.user.id, points: newPoints, score }, 'Weekly challenge scored');
    }

    return {
      ...updated,
      questions,
    };
  });
}
