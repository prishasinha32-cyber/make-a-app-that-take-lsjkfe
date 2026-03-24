import { generateObject as generateObjectAI } from 'ai';
import { openai } from '@ai-sdk/openai';
import type { z } from 'zod';

const isTestMode = !process.env.OPENAI_API_KEY;

// Mock generators for testing
function generateMockExplanation(): { explanation: string; subject: string; topic: string } {
  const subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English'];
  const topics = ['Algebra', 'Kinematics', 'Organic Chemistry', 'Evolution', 'Shakespeare'];

  return {
    explanation: 'This is a detailed explanation of the concept. It covers the fundamentals and how they apply in practice.',
    subject: subjects[Math.floor(Math.random() * subjects.length)],
    topic: topics[Math.floor(Math.random() * topics.length)],
  };
}

function generateMockQuestions(count: number) {
  const questions = [];
  for (let i = 0; i < count; i++) {
    questions.push({
      question_text: `Sample question ${i + 1}: What is the correct answer?`,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correct_index: Math.floor(Math.random() * 4),
      explanation: 'The correct answer is option ' + String.fromCharCode(65 + Math.floor(Math.random() * 4)) + ' because...',
    });
  }
  return { questions };
}

function generateMockTimetable(daysAhead: number) {
  const entries = [];
  const today = new Date();
  const subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology'];
  const topics = ['Algebra', 'Kinematics', 'Bonding', 'Cells'];

  for (let i = 0; i < daysAhead; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i + 1);
    const dateStr = date.toISOString().split('T')[0];

    entries.push({
      date: dateStr,
      subject: subjects[Math.floor(Math.random() * subjects.length)],
      topic: topics[Math.floor(Math.random() * topics.length)],
      duration_minutes: 30 + Math.floor(Math.random() * 60),
    });
  }
  return { entries };
}

function generateMockDailyChallenge() {
  const questions = [];
  const subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English'];
  const topics = ['Arithmetic', 'Forces', 'States of Matter', 'Genetics', 'Grammar'];

  for (let i = 0; i < 5; i++) {
    questions.push({
      question_text: `Daily challenge question ${i + 1}`,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correct_index: Math.floor(Math.random() * 4),
      explanation: 'Here is the explanation for this question.',
      subject: subjects[i % subjects.length],
      topic: topics[i % topics.length],
    });
  }
  return { questions };
}

function generateMockWeeklyChallenge() {
  const questions = [];

  for (let i = 0; i < 10; i++) {
    questions.push({
      question_text: `Advanced weekly challenge question ${i + 1}`,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correct_index: Math.floor(Math.random() * 4),
      explanation: 'Detailed explanation for this advanced question with full reasoning.',
    });
  }
  return { questions };
}

function generateMockVoiceFeedback(): { ai_feedback: string; score: number } {
  return {
    ai_feedback: 'Good explanation with clear understanding. Consider adding more specific examples.',
    score: 70 + Math.floor(Math.random() * 25),
  };
}

export async function generateObject<T extends { [key: string]: unknown }>(options: {
  model?: unknown;
  schema: any;
  prompt?: string;
  messages?: any[];
}): Promise<{ object: T }> {
  // If API key is not available, return mock data
  if (isTestMode) {
    const prompt = options.prompt || '';

    if (prompt.includes('Extract the question text from this image') || prompt.includes('Extract question')) {
      return { object: { question_text: 'What is photosynthesis?' } as unknown as T };
    }

    if (prompt.includes('Explain') && prompt.includes('subject') && prompt.includes('topic')) {
      return { object: generateMockExplanation() as unknown as T };
    }

    if (prompt.includes('multiple-choice questions') && prompt.includes('${')) {
      const match = prompt.match(/exactly (\d+) multiple-choice/);
      const count = match ? parseInt(match[1]) : 3;
      return { object: generateMockQuestions(count) as unknown as T };
    }

    if (prompt.includes('study timetable')) {
      const match = prompt.match(/${days_ahead}/);
      const daysAhead = options.prompt?.includes('7') ? 7 : 3;
      return { object: generateMockTimetable(daysAhead) as unknown as T };
    }

    if (prompt.includes('5 mixed-subject')) {
      return { object: generateMockDailyChallenge() as unknown as T };
    }

    if (prompt.includes('10 KAIST-level hard')) {
      return { object: generateMockWeeklyChallenge() as unknown as T };
    }

    if (prompt.includes('Evaluate this student')) {
      return { object: generateMockVoiceFeedback() as unknown as T };
    }

    // Fallback
    return { object: {} as unknown as T };
  }

  // Use real API
  if (options.messages) {
    return generateObjectAI({
      model: openai('gpt-4-turbo'),
      schema: options.schema,
      messages: options.messages,
    } as any);
  } else {
    return generateObjectAI({
      model: openai('gpt-4-turbo'),
      schema: options.schema,
      prompt: options.prompt || '',
    } as any);
  }
}
