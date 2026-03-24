import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { apiPost } from '@/utils/api';
import { Mic, MicOff, Send, CheckCircle, Lightbulb } from 'lucide-react-native';

interface VoiceCheckResult {
  score: number;
  correct_points: string[];
  improvement_points: string[];
  points_earned: number;
  feedback: string;
}

export default function VoiceCheckScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { questionId, questionText } = useLocalSearchParams<{ questionId?: string; questionText?: string }>();

  const [question, setQuestion] = useState(questionText ? decodeURIComponent(questionText) : '');
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<VoiceCheckResult | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseRef = useRef<Animated.CompositeAnimation | null>(null);

  const startRecording = () => {
    console.log('[VoiceCheck] Recording started');
    setIsRecording(true);
    pulseRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    );
    pulseRef.current.start();
  };

  const stopRecording = () => {
    console.log('[VoiceCheck] Recording stopped');
    setIsRecording(false);
    pulseRef.current?.stop();
    pulseAnim.setValue(1);
  };

  const handleSubmit = async () => {
    if (!question.trim()) {
      Alert.alert('Missing question', 'Please enter the question you want to explain.');
      return;
    }
    if (!transcript.trim()) {
      Alert.alert('Missing explanation', 'Please type or record your explanation first.');
      return;
    }
    console.log('[VoiceCheck] Submit pressed, question length:', question.length, 'transcript length:', transcript.length);
    setSubmitting(true);
    try {
      const data = await apiPost<VoiceCheckResult>('/api/voice-check', {
        question_text: question,
        user_transcript: transcript,
        question_id: questionId || undefined,
      });
      console.log('[VoiceCheck] Result received, score:', data.score);
      setResult(data);
    } catch (err: any) {
      console.error('[VoiceCheck] Submit error:', err);
      Alert.alert('Submission failed', err?.message || 'Could not check your explanation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const scoreColor = result
    ? result.score >= 80
      ? COLORS.primary
      : result.score >= 60
      ? COLORS.warning
      : COLORS.danger
    : COLORS.primary;

  if (result) {
    return (
      <>
        <Stack.Screen options={{ title: 'Voice Check Results' }} />
        <ScrollView
          style={{ flex: 1, backgroundColor: COLORS.background }}
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Score Circle */}
          <View style={{ alignItems: 'center', marginBottom: 28, marginTop: 8 }}>
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: `${scoreColor}15`,
                borderWidth: 4,
                borderColor: scoreColor,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 38, fontWeight: '800', color: scoreColor }}>{result.score}</Text>
              <Text style={{ fontSize: 12, color: COLORS.textSecondary }}>/ 100</Text>
            </View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: COLORS.text }}>
              {result.score >= 80 ? 'Excellent! 🎉' : result.score >= 60 ? 'Good effort! 💪' : 'Keep practicing! 📚'}
            </Text>
            {result.points_earned > 0 && (
              <View style={{ backgroundColor: COLORS.primaryMuted, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, marginTop: 10, borderWidth: 1, borderColor: 'rgba(0,212,170,0.3)' }}>
                <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 14 }}>+{result.points_earned} points earned ⭐</Text>
              </View>
            )}
          </View>

          {/* Feedback */}
          {result.feedback && (
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Overall Feedback
              </Text>
              <Text style={{ color: COLORS.text, fontSize: 15, lineHeight: 24 }}>{result.feedback}</Text>
            </View>
          )}

          {/* What you got right */}
          {result.correct_points && result.correct_points.length > 0 && (
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(0,212,170,0.2)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <CheckCircle size={18} color={COLORS.primary} />
                <Text style={{ color: COLORS.primary, fontSize: 14, fontWeight: '700' }}>What you got right</Text>
              </View>
              {result.correct_points.map((point, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  <Text style={{ color: COLORS.primary, fontSize: 14 }}>•</Text>
                  <Text style={{ flex: 1, color: COLORS.text, fontSize: 14, lineHeight: 22 }}>{point}</Text>
                </View>
              ))}
            </View>
          )}

          {/* What to improve */}
          {result.improvement_points && result.improvement_points.length > 0 && (
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(245,158,11,0.2)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Lightbulb size={18} color={COLORS.warning} />
                <Text style={{ color: COLORS.warning, fontSize: 14, fontWeight: '700' }}>What to improve</Text>
              </View>
              {result.improvement_points.map((point, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  <Text style={{ color: COLORS.warning, fontSize: 14 }}>•</Text>
                  <Text style={{ flex: 1, color: COLORS.text, fontSize: 14, lineHeight: 22 }}>{point}</Text>
                </View>
              ))}
            </View>
          )}

          <AnimatedPressable
            onPress={() => {
              console.log('[VoiceCheck] Try Again pressed');
              setResult(null);
              setTranscript('');
            }}
            style={{
              backgroundColor: COLORS.primary,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Try Again</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => router.back()}
            style={{
              backgroundColor: COLORS.surface,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text style={{ color: COLORS.textSecondary, fontWeight: '600', fontSize: 15 }}>Go back</Text>
          </AnimatedPressable>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Voice Check 🎤' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: COLORS.background }}
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Question Input */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
            Question
          </Text>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Enter the question you want to explain..."
            placeholderTextColor={COLORS.textTertiary}
            multiline
            numberOfLines={3}
            style={{
              backgroundColor: COLORS.surfaceSecondary,
              borderRadius: 14,
              padding: 14,
              color: COLORS.text,
              fontSize: 15,
              lineHeight: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              minHeight: 80,
              textAlignVertical: 'top',
            }}
          />
        </View>

        {/* Mic Button */}
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 14, marginBottom: 20, textAlign: 'center' }}>
            {isRecording ? 'Recording... tap to stop' : 'Tap to record your explanation'}
          </Text>

          <AnimatedPressable
            onPress={isRecording ? stopRecording : startRecording}
            scaleValue={0.95}
          >
            <Animated.View
              style={{
                width: 88,
                height: 88,
                borderRadius: 44,
                backgroundColor: isRecording ? 'rgba(239,68,68,0.15)' : COLORS.primaryMuted,
                borderWidth: 3,
                borderColor: isRecording ? COLORS.danger : COLORS.primary,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pulseAnim }],
              }}
            >
              {isRecording ? (
                <MicOff size={36} color={COLORS.danger} />
              ) : (
                <Mic size={36} color={COLORS.primary} />
              )}
            </Animated.View>
          </AnimatedPressable>

          {isRecording && (
            <View style={{ flexDirection: 'row', gap: 4, marginTop: 16, alignItems: 'center' }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Animated.View
                  key={i}
                  style={{
                    width: 4,
                    height: 8 + i * 4,
                    borderRadius: 2,
                    backgroundColor: COLORS.danger,
                    opacity: 0.8,
                  }}
                />
              ))}
            </View>
          )}
        </View>

        {/* Transcript Input */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
            Your Explanation
          </Text>
          <Text style={{ fontSize: 12, color: COLORS.textTertiary, marginBottom: 10 }}>
            Type or edit your explanation here
          </Text>
          <TextInput
            value={transcript}
            onChangeText={setTranscript}
            placeholder="Explain the concept in your own words..."
            placeholderTextColor={COLORS.textTertiary}
            multiline
            numberOfLines={6}
            style={{
              backgroundColor: COLORS.surfaceSecondary,
              borderRadius: 14,
              padding: 14,
              color: COLORS.text,
              fontSize: 15,
              lineHeight: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              minHeight: 140,
              textAlignVertical: 'top',
            }}
          />
        </View>

        {/* Submit */}
        <AnimatedPressable
          onPress={handleSubmit}
          disabled={submitting || !transcript.trim() || !question.trim()}
          style={{
            backgroundColor: transcript.trim() && question.trim() ? COLORS.primary : COLORS.surfaceSecondary,
            borderRadius: 14,
            paddingVertical: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.background} />
          ) : (
            <>
              <Send size={18} color={transcript.trim() && question.trim() ? COLORS.background : COLORS.textTertiary} />
              <Text style={{ color: transcript.trim() && question.trim() ? COLORS.background : COLORS.textTertiary, fontWeight: '700', fontSize: 15 }}>
                Check my explanation
              </Text>
            </>
          )}
        </AnimatedPressable>
      </ScrollView>
    </>
  );
}
