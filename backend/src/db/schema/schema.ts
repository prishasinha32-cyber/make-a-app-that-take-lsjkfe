import { pgTable, text, integer, boolean, real, uniqueIndex } from 'drizzle-orm/pg-core';
import { user } from './auth-schema.js';

export const userProfiles = pgTable('user_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
  goal: text('goal').notNull(),
  studyHoursPerDay: real('study_hours_per_day').notNull(),
  targetDate: text('target_date'),
  onboardingComplete: boolean('onboarding_complete').notNull().default(false),
  points: integer('points').notNull().default(0),
  streakDays: integer('streak_days').notNull().default(0),
  lastStudyDate: text('last_study_date'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const questions = pgTable('questions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  imageUrl: text('image_url'),
  questionText: text('question_text').notNull(),
  explanation: text('explanation').notNull(),
  explanationLevel: text('explanation_level').notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  createdAt: text('created_at').notNull(),
});

export const weakTopics = pgTable('weak_topics', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  wrongCount: integer('wrong_count').notNull().default(1),
  lastSeen: text('last_seen').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  uniqueIndex('weak_topics_user_subject_topic').on(table.userId, table.subject, table.topic),
]);

export const timetableEntries = pgTable('timetable_entries', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  completed: boolean('completed').notNull().default(false),
  skipped: boolean('skipped').notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const dailyChallenges = pgTable('daily_challenges', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  questions: text('questions').notNull(),
  completed: boolean('completed').notNull().default(false),
  score: integer('score'),
  createdAt: text('created_at').notNull(),
}, (table) => [
  uniqueIndex('daily_challenges_user_date').on(table.userId, table.date),
]);

export const weeklyChallenges = pgTable('weekly_challenges', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  weekStart: text('week_start').notNull(),
  questions: text('questions').notNull(),
  completed: boolean('completed').notNull().default(false),
  score: integer('score'),
  createdAt: text('created_at').notNull(),
}, (table) => [
  uniqueIndex('weekly_challenges_user_week').on(table.userId, table.weekStart),
]);

export const voiceChecks = pgTable('voice_checks', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  questionId: text('question_id').references(() => questions.id, { onDelete: 'cascade' }),
  questionText: text('question_text').notNull(),
  userTranscript: text('user_transcript').notNull(),
  aiFeedback: text('ai_feedback').notNull(),
  score: integer('score').notNull(),
  createdAt: text('created_at').notNull(),
});

export const practiceSessions = pgTable('practice_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  questions: text('questions').notNull(),
  answers: text('answers'),
  score: integer('score'),
  completed: boolean('completed').notNull().default(false),
  createdAt: text('created_at').notNull(),
});
