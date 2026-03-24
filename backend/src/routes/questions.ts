import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { randomUUID } from 'crypto';
import { generateObject } from '../lib/ai.js';
import { z } from 'zod';

interface ExplainQuestionBody {
  question_text?: string;
  image_url?: string;
  explanation_level: 'simple' | 'advanced';
}

const ExplanationSchema = z.object({
  explanation: z.string(),
  subject: z.string(),
  topic: z.string(),
});

const ImageExtractionSchema = z.object({
  question_text: z.string(),
});

export function registerQuestionRoutes(app: App) {
  const requireAuth = app.requireAuth();

  app.fastify.post('/api/questions/explain', {
    schema: {
      description: 'Explain a question using AI',
      tags: ['questions'],
      body: {
        type: 'object',
        required: ['explanation_level'],
        properties: {
          question_text: { type: 'string' },
          image_url: { type: 'string' },
          explanation_level: { enum: ['simple', 'advanced'] },
        },
      },
      response: {
        201: {
          description: 'Question explanation created',
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            imageUrl: { type: 'string', nullable: true },
            questionText: { type: 'string' },
            explanation: { type: 'string' },
            explanationLevel: { type: 'string' },
            subject: { type: 'string' },
            topic: { type: 'string' },
            createdAt: { type: 'string' },
          },
        },
        401: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
        400: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: ExplainQuestionBody }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { question_text, image_url, explanation_level } = request.body;

    if (!question_text && !image_url) {
      return reply.status(400).send({ error: 'Either question_text or image_url is required' });
    }

    app.logger.info({ userId: session.user.id, explanationLevel: explanation_level }, 'Processing question explanation');

    let finalQuestionText = question_text;

    // Extract question from image if needed
    if (image_url && !question_text) {
      app.logger.info({ userId: session.user.id }, 'Extracting question from image');
      const { object } = await generateObject({
        schema: ImageExtractionSchema,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', image: image_url },
              { type: 'text', text: 'Extract the question text from this image. Return only the question text.' },
            ],
          },
        ],
      });
      finalQuestionText = (object as any).question_text || question_text || '';
    }

    // Generate explanation with AI
    const levelPrompt = explanation_level === 'simple'
      ? 'Explain this like the student is 10 years old. Use simple words, analogies, and everyday examples. Make it fun and easy to understand.'
      : 'Explain this at KAIST/university level with full mathematical or scientific rigor. Include all relevant formulas, proofs, or detailed derivations as needed.';

    const { object } = await generateObject({
      schema: ExplanationSchema,
      prompt: `Given the following question, ${levelPrompt.toLowerCase()}

Question: ${finalQuestionText}

Also extract:
1. The subject (e.g., Mathematics, Physics, Chemistry, Biology, English, History, etc.)
2. The topic (e.g., Profit & Loss, Kinematics, Organic Chemistry, Evolution, etc.)

Return a JSON object with: { explanation, subject, topic }`,
    });

    const now = new Date().toISOString();
    const objData = object as any;
    const [question] = await app.db
      .insert(schema.questions)
      .values({
        id: randomUUID(),
        userId: session.user.id,
        imageUrl: image_url,
        questionText: finalQuestionText,
        explanation: objData.explanation || '',
        explanationLevel: explanation_level,
        subject: objData.subject || 'General',
        topic: objData.topic || 'Topic',
        createdAt: now,
      })
      .returning();

    app.logger.info({ userId: session.user.id, questionId: question.id, subject: object.subject, topic: object.topic }, 'Question explanation created');
    return reply.status(201).send(question);
  });

  app.fastify.get('/api/questions', {
    schema: {
      description: 'Get all questions for the user',
      tags: ['questions'],
      response: {
        200: {
          description: 'List of questions',
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  userId: { type: 'string' },
                  imageUrl: { type: 'string', nullable: true },
                  questionText: { type: 'string' },
                  explanation: { type: 'string' },
                  explanationLevel: { type: 'string' },
                  subject: { type: 'string' },
                  topic: { type: 'string' },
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
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    app.logger.info({ userId: session.user.id }, 'Fetching all questions');

    const questions = await app.db.query.questions.findMany({
      where: eq(schema.questions.userId, session.user.id),
      orderBy: (questions, { desc }) => desc(questions.createdAt),
    });

    app.logger.info({ userId: session.user.id, count: questions.length }, 'Questions fetched');
    return { questions };
  });
}
