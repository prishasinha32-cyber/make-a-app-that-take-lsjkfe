import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { COLORS } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { apiGet, apiPost } from '@/utils/api';
import { CheckCircle, XCircle, RotateCcw, Home } from 'lucide-react-native';

interface ChallengeQuestion {
  id: string;
  question_text: string;
  options: string[];
  correct_answer: number;
  explanation: string;
}

interface Challenge {
  id: string;
  questions: ChallengeQuestion[];
  completed: boolean;
}

export default function ChallengeScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: string }>();
  const isWeekly = type === 'weekly';

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [submittingResults, setSubmittingResults] = useState(false);
  const [pointsEarned, setPointsEarned] = useState(0);

  const scoreAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadChallenge();
  }, [type]);

  const loadChallenge = async () => {
    const endpoint = isWeekly ? '/api/weekly-challenge' : '/api/daily-challenge';
    console.log('[Challenge] Loading challenge, type:', type, 'endpoint:', endpoint);
    try {
      const data = await apiGet<Challenge>(endpoint);
      setChallenge(data);
      if (data?.completed) {
        setShowResults(true);
      }
    } catch (err) {
      console.error('[Challenge] Load error:', err);
      Alert.alert('Error', 'Could not load challenge.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAnswer = (index: number) => {
    if (submitted) return;
    console.log('[Challenge] Answer selected:', index);
    setSelectedAnswer(index);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswer === null) return;
    console.log('[Challenge] Submit answer pressed:', selectedAnswer);
    setSubmitted(true);
    setAnswers((prev) => [...prev, selectedAnswer]);
  };

  const handleNext = async () => {
    const questions = challenge?.questions || [];
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setSubmitted(false);
    } else {
      setSubmittingResults(true);
      const endpoint = isWeekly ? '/api/weekly-challenge/submit' : '/api/daily-challenge/submit';
      try {
        const finalAnswers = [...answers];
        console.log('[Challenge] Submitting results, answers:', finalAnswers);
        const result = await apiPost<{ points_earned: number }>(endpoint, { answers: finalAnswers });
        setPointsEarned(result?.points_earned ?? 0);
      } catch (err) {
        console.error('[Challenge] Submit error:', err);
      } finally {
        setSubmittingResults(false);
        setShowResults(true);
        Animated.timing(scoreAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
      }
    }
  };

  const title = isWeekly ? 'KAIST Challenge 🏆' : 'Daily Challenge';
  const accentColor = isWeekly ? COLORS.accent : COLORS.primary;
  const accentMuted = isWeekly ? COLORS.accentMuted : COLORS.primaryMuted;

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={accentColor} size="large" />
        </View>
      </>
    );
  }

  if (!challenge) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>Challenge not available</Text>
          <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 24 }}>
            Check back later for new challenges.
          </Text>
          <AnimatedPressable onPress={() => router.back()} style={{ backgroundColor: accentColor, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}>
            <Text style={{ color: COLORS.background, fontWeight: '700' }}>Go back</Text>
          </AnimatedPressable>
        </View>
      </>
    );
  }

  const questions = challenge.questions || [];
  const currentQuestion = questions[currentIndex];

  if (showResults) {
    const correctCount = answers.filter((a, i) => a === questions[i]?.correct_answer).length;
    const scorePercent = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
    const scoreText = scorePercent >= 80 ? 'Outstanding! 🎉' : scorePercent >= 60 ? 'Well done! 💪' : 'Keep going! 📚';

    return (
      <>
        <Stack.Screen options={{ title: 'Results' }} />
        <ScrollView
          style={{ flex: 1, backgroundColor: COLORS.background }}
          contentContainerStyle={{ padding: 24, alignItems: 'center', paddingBottom: 48 }}
        >
          <Animated.View style={{ opacity: scoreAnim, transform: [{ scale: scoreAnim }], alignItems: 'center', marginBottom: 32, marginTop: 24 }}>
            <View
              style={{
                width: 140,
                height: 140,
                borderRadius: 70,
                backgroundColor: accentMuted,
                borderWidth: 4,
                borderColor: accentColor,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 44, fontWeight: '800', color: accentColor }}>{scorePercent}%</Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.text, textAlign: 'center' }}>{scoreText}</Text>
            <Text style={{ fontSize: 15, color: COLORS.textSecondary, marginTop: 8 }}>
              {correctCount} of {questions.length} correct
            </Text>
          </Animated.View>

          {pointsEarned > 0 && (
            <View style={{ backgroundColor: accentMuted, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 14, marginBottom: 32, borderWidth: 1, borderColor: `${accentColor}40` }}>
              <Text style={{ color: accentColor, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>
                +{pointsEarned} points earned! ⭐
              </Text>
            </View>
          )}

          <AnimatedPressable
            onPress={() => {
              console.log('[Challenge] Back to Home pressed');
              router.replace('/(tabs)/(home)');
            }}
            style={{
              width: '100%',
              backgroundColor: accentColor,
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Home size={18} color={COLORS.background} />
            <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Back to Home</Text>
          </AnimatedPressable>
        </ScrollView>
      </>
    );
  }

  if (!currentQuestion) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: COLORS.textSecondary }}>No questions available</Text>
        </View>
      </>
    );
  }

  const isCorrect = submitted && selectedAnswer === currentQuestion.correct_answer;
  const isWrong = submitted && selectedAnswer !== currentQuestion.correct_answer;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: COLORS.background }}
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress */}
        <View style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>Question {currentIndex + 1} of {questions.length}</Text>
            <Text style={{ color: accentColor, fontSize: 13, fontWeight: '600' }}>{Math.round((currentIndex / questions.length) * 100)}%</Text>
          </View>
          <View style={{ height: 6, backgroundColor: COLORS.surfaceSecondary, borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${(currentIndex / questions.length) * 100}%`, backgroundColor: accentColor, borderRadius: 3 }} />
          </View>
        </View>

        {/* Question */}
        <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: `${accentColor}30` }}>
          <Text style={{ color: COLORS.text, fontSize: 17, lineHeight: 26, fontWeight: '500' }}>
            {currentQuestion.question_text}
          </Text>
        </View>

        {/* Options */}
        <View style={{ gap: 10, marginBottom: 24 }}>
          {(currentQuestion.options || []).map((option, i) => {
            const isSelected = selectedAnswer === i;
            const isCorrectOption = submitted && i === currentQuestion.correct_answer;
            const isWrongSelected = submitted && isSelected && i !== currentQuestion.correct_answer;

            let borderColor = COLORS.border;
            let bgColor = COLORS.surface;
            let textColor = COLORS.text;

            if (isCorrectOption) {
              borderColor = accentColor;
              bgColor = accentMuted;
              textColor = accentColor;
            } else if (isWrongSelected) {
              borderColor = COLORS.danger;
              bgColor = 'rgba(239,68,68,0.1)';
              textColor = COLORS.danger;
            } else if (isSelected && !submitted) {
              borderColor = accentColor;
              bgColor = accentMuted;
              textColor = accentColor;
            }

            return (
              <AnimatedPressable
                key={i}
                onPress={() => handleSelectAnswer(i)}
                disabled={submitted}
                style={{
                  backgroundColor: bgColor,
                  borderRadius: 12,
                  padding: 16,
                  borderWidth: 1.5,
                  borderColor,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: isCorrectOption ? accentColor : isWrongSelected ? COLORS.danger : isSelected ? accentColor : COLORS.surfaceSecondary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: isSelected || isCorrectOption ? COLORS.background : COLORS.textSecondary, fontWeight: '700', fontSize: 13 }}>
                    {String.fromCharCode(65 + i)}
                  </Text>
                </View>
                <Text style={{ flex: 1, color: textColor, fontSize: 15, lineHeight: 22 }}>{option}</Text>
                {isCorrectOption && <CheckCircle size={20} color={accentColor} />}
                {isWrongSelected && <XCircle size={20} color={COLORS.danger} />}
              </AnimatedPressable>
            );
          })}
        </View>

        {/* Explanation */}
        {submitted && currentQuestion.explanation && (
          <View style={{ backgroundColor: COLORS.surfaceElevated, borderRadius: 14, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: isCorrect ? `${accentColor}30` : 'rgba(239,68,68,0.2)' }}>
            <Text style={{ color: isCorrect ? accentColor : COLORS.danger, fontSize: 13, fontWeight: '700', marginBottom: 8 }}>
              {isCorrect ? '✓ Correct!' : '✗ Incorrect'}
            </Text>
            <Text style={{ color: COLORS.textSecondary, fontSize: 14, lineHeight: 22 }}>{currentQuestion.explanation}</Text>
          </View>
        )}

        {!submitted ? (
          <AnimatedPressable
            onPress={handleSubmitAnswer}
            disabled={selectedAnswer === null}
            style={{
              backgroundColor: selectedAnswer !== null ? accentColor : COLORS.surfaceSecondary,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: selectedAnswer !== null ? COLORS.background : COLORS.textTertiary, fontWeight: '700', fontSize: 15 }}>
              Submit Answer
            </Text>
          </AnimatedPressable>
        ) : (
          <AnimatedPressable
            onPress={handleNext}
            disabled={submittingResults}
            style={{
              backgroundColor: accentColor,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            {submittingResults ? (
              <ActivityIndicator color={COLORS.background} />
            ) : (
              <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>
                {currentIndex < questions.length - 1 ? 'Next Question →' : 'See Results'}
              </Text>
            )}
          </AnimatedPressable>
        )}
      </ScrollView>
    </>
  );
}
