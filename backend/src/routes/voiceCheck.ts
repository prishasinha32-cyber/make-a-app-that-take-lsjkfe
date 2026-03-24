import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';
import { generateObject } from '../lib/ai.js';
import { z } from 'zod';

interface SubmitVoiceBody {
  question_text: string;
  user_transcript: string;
  question_id?: string;
}

const VoiceCheckSchema = z.object({
  ai_feedback: z.string(),
  score: z.number().min(0).max(100),
});

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function registerVoiceCheckRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.post('/api/voice-check', {
    schema: {
      description: 'Submit voice transcript for evaluation',
      tags: ['voice-check'],
      body: {
        type: 'object',
        required: ['question_text', 'user_transcript'],
        properties: {
          question_text: { type: 'string' },
          user_transcript: { type: 'string' },
          question_id: { type: 'string' },
        },
      },
      response: {
        201: {
          description: 'Voice check evaluated',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            questionId: { type: ['string', 'null'] },
            questionText: { type: 'string' },
            userTranscript: { type: 'string' },
            aiFeedback: { type: 'string' },
            score: { type: 'integer' },
            createdAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: SubmitVoiceBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { question_text, user_transcript, question_id } = request.body;

    app.logger.info({ userId: session.user.id, questionId: question_id }, 'Evaluating voice transcript');

    const { object } = await generateObject({
      schema: VoiceCheckSchema,
      prompt: `Evaluate this student's spoken explanation of a question.

Question: ${question_text}

Student's spoken response: ${user_transcript}

Evaluate on:
1. Correctness - Is the explanation accurate?
2. Clarity - Is it clearly explained?
3. Completeness - Did they cover all key points?
4. Confidence - Do they sound confident?

Provide:
- ai_feedback: Detailed feedback with specific praise and suggestions for improvement (2-3 sentences)
- score: 0-100 score based on the above criteria

Return JSON with ai_feedback and score.`,
    });

    const now = new Date().toISOString();
    const objData = object as any;
    const [voiceCheck] = await app.db
      .insert(schema.voiceChecks)
      .values({
        id: randomUUID(),
        userId: session.user.id,
        questionId: question_id,
        questionText: question_text,
        userTranscript: user_transcript,
        aiFeedback: objData.ai_feedback || '',
        score: Math.round(objData.score || 50),
        createdAt: now,
      })
      .returning();

    // Award points
    const points = Math.floor((objData.score || 50) / 5);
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
          updatedAt: now,
        })
        .where(eq(schema.userProfiles.userId, session.user.id));

      app.logger.info({ userId: session.user.id, points: newPoints, score: object.score }, 'Voice check evaluated and points awarded');
    }

    return reply.status(201).send(voiceCheck);
  });
}
