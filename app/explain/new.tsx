import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { COLORS, getSubjectColor } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { apiGet, apiPost } from '@/utils/api';
import { Mic, RefreshCw, BookOpen } from 'lucide-react-native';

interface Question {
  id: string;
  question_text: string;
  subject: string;
  topic: string;
  explanation_level: string;
  explanation: string;
  image_url?: string;
}

export default function ExplainNewScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [changingLevel, setChangingLevel] = useState(false);

  useEffect(() => {
    if (id) {
      loadQuestion(id);
    }
  }, [id]);

  const loadQuestion = async (qId: string) => {
    console.log('[ExplainNew] Loading question:', qId);
    try {
      const data = await apiGet<Question>(`/api/questions/${qId}`);
      setQuestion(data);
    } catch (err) {
      console.error('[ExplainNew] Load error:', err);
      Alert.alert('Error', 'Could not load explanation.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangeLevel = async () => {
    if (!question) return;
    const newLevel = question.explanation_level === 'simple' ? 'advanced' : 'simple';
    console.log('[ExplainNew] Change level pressed, new level:', newLevel);
    setChangingLevel(true);
    try {
      const result = await apiPost<{ id: string }>('/api/questions/explain', {
        question_text: question.question_text,
        image_url: question.image_url,
        explanation_level: newLevel,
      });
      router.replace(`/explain/${result.id}` as any);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not change explanation level.');
    } finally {
      setChangingLevel(false);
    }
  };

  const handlePractice = async () => {
    if (!question) return;
    console.log('[ExplainNew] Practice This Topic pressed, topic:', question.topic);
    try {
      const session = await apiPost<{ id: string }>('/api/practice', {
        subject: question.subject,
        topic: question.topic,
        count: 5,
      });
      router.push(`/practice/${session.id}` as any);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not start practice session.');
    }
  };

  const isAdvanced = question?.explanation_level === 'advanced';
  const subjectColor = getSubjectColor(question?.subject || '');

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
        <Text style={{ color: COLORS.textSecondary, fontSize: 15 }}>Analyzing your question...</Text>
      </View>
    );
  }

  if (!question) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>Explanation not found</Text>
        <AnimatedPressable onPress={() => router.back()} style={{ backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}>
          <Text style={{ color: COLORS.background, fontWeight: '700' }}>Go back</Text>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: `${question.subject || 'Explanation'}` }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: COLORS.background }}
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Level Badge */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          <View
            style={{
              backgroundColor: isAdvanced ? COLORS.accentMuted : COLORS.primaryMuted,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Text style={{ color: isAdvanced ? COLORS.accent : COLORS.primary, fontSize: 13, fontWeight: '700' }}>
              {isAdvanced ? 'Advanced 🎓' : 'Simple 🧒'}
            </Text>
          </View>
          {question.subject && (
            <View style={{ backgroundColor: `${subjectColor}20`, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: subjectColor, fontSize: 13, fontWeight: '600' }}>{question.subject}</Text>
            </View>
          )}
        </View>

        {/* Question Card */}
        {question.question_text && (
          <View
            style={{
              backgroundColor: COLORS.surface,
              borderRadius: 16,
              padding: 16,
              marginBottom: 20,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Question
            </Text>
            <Text style={{ color: COLORS.text, fontSize: 15, lineHeight: 24 }} selectable>
              {question.question_text}
            </Text>
          </View>
        )}

        {/* Explanation */}
        <View
          style={{
            backgroundColor: COLORS.surface,
            borderRadius: 16,
            padding: 20,
            marginBottom: 24,
            borderWidth: 1,
            borderColor: isAdvanced ? 'rgba(108,99,255,0.2)' : 'rgba(0,212,170,0.2)',
          }}
        >
          <Text style={{ color: isAdvanced ? COLORS.accent : COLORS.primary, fontSize: 12, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {isAdvanced ? 'Advanced Explanation' : 'Simple Explanation'}
          </Text>
          <Text style={{ color: COLORS.text, fontSize: 15, lineHeight: 26 }} selectable>
            {question.explanation || 'Explanation is being generated...'}
          </Text>
        </View>

        {/* Topic tag */}
        {question.topic && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 24 }}>
            <View style={{ backgroundColor: COLORS.surfaceSecondary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>📌 {question.topic}</Text>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={{ gap: 12 }}>
          <AnimatedPressable
            onPress={handlePractice}
            style={{
              backgroundColor: COLORS.primary,
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <BookOpen size={18} color={COLORS.background} />
            <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Practice This Topic</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => {
              console.log('[ExplainNew] Voice Check pressed');
              router.push(`/voice-check?questionId=${question.id}&questionText=${encodeURIComponent(question.question_text || '')}` as any);
            }}
            style={{
              backgroundColor: COLORS.accentMuted,
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderWidth: 1,
              borderColor: 'rgba(108,99,255,0.3)',
            }}
          >
            <Mic size={18} color={COLORS.accent} />
            <Text style={{ color: COLORS.accent, fontWeight: '700', fontSize: 15 }}>Voice Check</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={handleChangeLevel}
            disabled={changingLevel}
            style={{
              backgroundColor: COLORS.surface,
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            {changingLevel ? (
              <ActivityIndicator color={COLORS.textSecondary} size="small" />
            ) : (
              <>
                <RefreshCw size={18} color={COLORS.textSecondary} />
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600', fontSize: 15 }}>
                  Switch to {isAdvanced ? 'Simple 🧒' : 'Advanced 🎓'}
                </Text>
              </>
            )}
          </AnimatedPressable>
        </View>
      </ScrollView>
    </>
  );
}
