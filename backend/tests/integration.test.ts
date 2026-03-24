import { describe, test, expect } from "bun:test";
import { api, authenticatedApi, signUpTestUser, expectStatus, connectWebSocket, connectAuthenticatedWebSocket, waitForMessage } from "./helpers";

describe("API Integration Tests", () => {
  let authToken: string;
  let userId: string;
  let practiceSessionId: string;
  let timetableEntryId: string;

  // Auth Setup
  test("Sign up test user", async () => {
    const { token, user } = await signUpTestUser();
    authToken = token;
    userId = user.id;
    expect(authToken).toBeDefined();
    expect(userId).toBeDefined();
  });

  // Profile endpoints
  test("Create/Update user profile", async () => {
    const res = await authenticatedApi("/api/profile", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        goal: "Master Mathematics",
        study_hours_per_day: 2.5,
        target_date: "2026-06-24",
        onboarding_complete: true,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.goal).toBe("Master Mathematics");
    expect(data.studyHoursPerDay).toBe(2.5);
  });

  test("Get user profile", async () => {
    const res = await authenticatedApi("/api/profile", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(data.userId).toBe(userId);
  });

  test("Get profile without auth returns 401", async () => {
    const res = await api("/api/profile");
    await expectStatus(res, 401);
  });

  // Questions - Explain endpoint
  test("Explain question with text", async () => {
    const res = await authenticatedApi("/api/questions/explain", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "What is photosynthesis?",
        explanation_level: "simple",
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(data.explanation).toBeDefined();
    expect(data.questionText).toBe("What is photosynthesis?");
  });

  test("Explain question without required field returns 400", async () => {
    const res = await authenticatedApi("/api/questions/explain", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "What is photosynthesis?",
        // missing explanation_level
      }),
    });
    await expectStatus(res, 400);
  });

  test("Explain question without auth returns 401", async () => {
    const res = await api("/api/questions/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "What is photosynthesis?",
        explanation_level: "simple",
      }),
    });
    await expectStatus(res, 401);
  });

  // Questions - List endpoint
  test("Get questions list", async () => {
    const res = await authenticatedApi("/api/questions", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.questions)).toBe(true);
  });

  test("Get questions without auth returns 401", async () => {
    const res = await api("/api/questions");
    await expectStatus(res, 401);
  });

  // Timetable - Generate
  test("Generate timetable", async () => {
    const res = await authenticatedApi("/api/timetable", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        days_ahead: 7,
        regenerate: false,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(Array.isArray(data.entries)).toBe(true);
    if (data.entries.length > 0) {
      timetableEntryId = data.entries[0].id;
    }
  });

  // Timetable - Get
  test("Get timetable entries", async () => {
    const res = await authenticatedApi("/api/timetable", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.entries)).toBe(true);
  });

  test("Get timetable with date range", async () => {
    const res = await authenticatedApi(
      "/api/timetable?from=2026-03-24&to=2026-03-31",
      authToken
    );
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.entries)).toBe(true);
  });

  test("Get timetable without auth returns 401", async () => {
    const res = await api("/api/timetable");
    await expectStatus(res, 401);
  });

  // Timetable - Complete
  test("Mark timetable entry as completed", async () => {
    if (timetableEntryId) {
      const res = await authenticatedApi(
        `/api/timetable/${timetableEntryId}/complete`,
        authToken,
        { method: "POST" }
      );
      await expectStatus(res, 200);
      const data = await res.json();
      expect(data.id).toBe(timetableEntryId);
    }
  });

  test("Complete nonexistent entry returns 404", async () => {
    const res = await authenticatedApi(
      "/api/timetable/00000000-0000-0000-0000-000000000000/complete",
      authToken,
      { method: "POST" }
    );
    await expectStatus(res, 404);
  });

  test("Complete timetable entry without auth returns 401", async () => {
    const res = await api("/api/timetable/some-id/complete", {
      method: "POST",
    });
    await expectStatus(res, 401);
  });

  // Timetable - Skip
  test("Skip timetable entry and reschedule", async () => {
    // Generate a fresh entry to skip
    const genRes = await authenticatedApi("/api/timetable", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days_ahead: 7 }),
    });
    const genData = await genRes.json();
    if (genData.entries.length > 0) {
      const skipRes = await authenticatedApi(
        `/api/timetable/${genData.entries[0].id}/skip`,
        authToken,
        { method: "POST" }
      );
      // May succeed or fail depending on state
      await expectStatus(skipRes, 200, 403);
    }
  });

  test("Skip nonexistent entry returns 404", async () => {
    const res = await authenticatedApi(
      "/api/timetable/00000000-0000-0000-0000-000000000000/skip",
      authToken,
      { method: "POST" }
    );
    await expectStatus(res, 404);
  });

  test("Skip timetable entry without auth returns 401", async () => {
    const res = await api("/api/timetable/some-id/skip", {
      method: "POST",
    });
    await expectStatus(res, 401);
  });

  // Weak Topics
  test("Get weak topics", async () => {
    const res = await authenticatedApi("/api/weak-topics", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.topics)).toBe(true);
  });

  test("Get weak topics without auth returns 401", async () => {
    const res = await api("/api/weak-topics");
    await expectStatus(res, 401);
  });

  // Practice - Create
  test("Create practice session", async () => {
    const res = await authenticatedApi("/api/practice", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: "Mathematics",
        topic: "Algebra",
        count: 3,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(Array.isArray(data.questions)).toBe(true);
    expect(data.questions.length).toBeGreaterThan(0);
    practiceSessionId = data.id;
  });

  test("Create practice without auth returns 401", async () => {
    const res = await api("/api/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: "Mathematics",
        topic: "Algebra",
        count: 3,
      }),
    });
    await expectStatus(res, 401);
  });

  // Practice - Submit
  test("Submit practice answers", async () => {
    if (practiceSessionId) {
      const res = await authenticatedApi(
        `/api/practice/${practiceSessionId}/submit`,
        authToken,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: [0, 1, 0] }),
        }
      );
      await expectStatus(res, 200);
      const data = await res.json();
      expect(typeof data.score).toBe("number");
      expect(data.completed).toBe(true);
    }
  });

  test("Submit answers for nonexistent session returns 404", async () => {
    const res = await authenticatedApi(
      "/api/practice/00000000-0000-0000-0000-000000000000/submit",
      authToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: [0, 1, 0] }),
      }
    );
    await expectStatus(res, 404);
  });

  test("Submit practice answers without auth returns 401", async () => {
    const res = await api("/api/practice/some-id/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: [0, 1, 0] }),
    });
    await expectStatus(res, 401);
  });

  // Daily Challenge - Get
  test("Get daily challenge", async () => {
    const res = await authenticatedApi("/api/daily-challenge", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(Array.isArray(data.questions)).toBe(true);
    expect(typeof data.completed).toBe("boolean");
  });

  test("Get daily challenge without auth returns 401", async () => {
    const res = await api("/api/daily-challenge");
    await expectStatus(res, 401);
  });

  // Daily Challenge - Submit
  test("Submit daily challenge answers", async () => {
    const getRes = await authenticatedApi("/api/daily-challenge", authToken);
    await expectStatus(getRes, 200);
    const challenge = await getRes.json();

    const submitRes = await authenticatedApi(
      "/api/daily-challenge/submit",
      authToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: challenge.questions.map(() => 0),
        }),
      }
    );
    await expectStatus(submitRes, 200);
    const data = await submitRes.json();
    expect(typeof data.score).toBe("number");
    expect(data.completed).toBe(true);
  });

  test("Submit daily challenge without auth returns 401", async () => {
    const res = await api("/api/daily-challenge/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: [0, 1, 0] }),
    });
    await expectStatus(res, 401);
  });

  // Weekly Challenge - Get
  test("Get weekly challenge", async () => {
    const res = await authenticatedApi("/api/weekly-challenge", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(Array.isArray(data.questions)).toBe(true);
    expect(typeof data.completed).toBe("boolean");
  });

  test("Get weekly challenge without auth returns 401", async () => {
    const res = await api("/api/weekly-challenge");
    await expectStatus(res, 401);
  });

  // Weekly Challenge - Submit
  test("Submit weekly challenge answers", async () => {
    const getRes = await authenticatedApi("/api/weekly-challenge", authToken);
    await expectStatus(getRes, 200);
    const challenge = await getRes.json();

    const submitRes = await authenticatedApi(
      "/api/weekly-challenge/submit",
      authToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: challenge.questions.map(() => 0),
        }),
      }
    );
    await expectStatus(submitRes, 200);
    const data = await submitRes.json();
    expect(typeof data.score).toBe("number");
    expect(data.completed).toBe(true);
  });

  test("Submit weekly challenge without auth returns 401", async () => {
    const res = await api("/api/weekly-challenge/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: [0, 1, 0] }),
    });
    await expectStatus(res, 401);
  });

  // Voice Check
  test("Submit voice check with feedback", async () => {
    const res = await authenticatedApi("/api/voice-check", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "Explain photosynthesis",
        user_transcript:
          "Photosynthesis is the process where plants convert light energy into chemical energy",
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(data.aiFeedback).toBeDefined();
    expect(typeof data.score).toBe("number");
  });

  test("Submit voice check with optional question_id", async () => {
    // First create a question
    const explainRes = await authenticatedApi(
      "/api/questions/explain",
      authToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_text: "What is gravity?",
          explanation_level: "simple",
        }),
      }
    );
    const explainData = await explainRes.json();

    // Then submit voice check with that question ID
    const res = await authenticatedApi("/api/voice-check", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "What is gravity?",
        user_transcript: "Gravity is a force that pulls objects together",
        question_id: explainData.id,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(data.questionId).toBe(explainData.id);
  });

  test("Submit voice check without auth returns 401", async () => {
    const res = await api("/api/voice-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_text: "Test",
        user_transcript: "Test response",
      }),
    });
    await expectStatus(res, 401);
  });

  // Stats
  test("Get user statistics", async () => {
    const res = await authenticatedApi("/api/stats", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(typeof data.points).toBe("number");
    expect(typeof data.streak_days).toBe("number");
    expect(typeof data.questions_asked).toBe("number");
    expect(typeof data.sessions_completed).toBe("number");
  });

  test("Get stats without auth returns 401", async () => {
    const res = await api("/api/stats");
    await expectStatus(res, 401);
  });
});
