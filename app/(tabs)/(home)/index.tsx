import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Animated,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, getSubjectColor } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StaggeredItem } from '@/components/StaggeredList';
import { SkeletonCard, SkeletonStatCard } from '@/components/SkeletonLoader';
import { useAuth } from '@/contexts/AuthContext';
import { apiGet } from '@/utils/api';
import { Camera, Mic, Calendar, BookOpen, ChevronRight, Flame, Star, MessageSquare, Zap } from 'lucide-react-native';

interface Stats {
  points: number;
  streak: number;
  questions_asked: number;
  sessions_completed: number;
  daily_challenge_completed: boolean;
  weekly_challenge_completed: boolean;
}

interface Question {
  id: string;
  question_text: string;
  subject: string;
  explanation_level: string;
  created_at: string;
}

interface DailyChallenge {
  id: string;
  completed: boolean;
  streak: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [stats, setStats] = useState<Stats | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [challenge, setChallenge] = useState<DailyChallenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fireAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fireAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
        Animated.timing(fireAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    ).start();
  }, [fireAnim]);

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [statsData, questionsData, challengeData] = await Promise.all([
        apiGet<Stats>('/api/stats').catch(() => null),
        apiGet<Question[]>('/api/questions').catch(() => []),
        apiGet<DailyChallenge>('/api/daily-challenge').catch(() => null),
      ]);
      console.log('[Home] Loaded stats:', statsData, 'questions:', questionsData?.length);
      setStats(statsData);
      setQuestions((questionsData || []).slice(0, 3));
      setChallenge(challengeData);
    } catch (err) {
      console.error('[Home] Load error:', err);
      setError('Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const firstName = user?.name?.split(' ')[0] || 'there';
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const quickActions = [
    { icon: Camera, label: 'Ask a Question', emoji: '📸', route: '/camera', color: COLORS.primary },
    { icon: Mic, label: 'Voice Check', emoji: '🎤', route: '/voice-check', color: COLORS.accent },
    { icon: Calendar, label: 'My Timetable', emoji: '📅', route: '/(tabs)/(timetable)', color: COLORS.warning },
    { icon: BookOpen, label: 'Practice', emoji: '🧠', route: '/(tabs)/(practice)', color: '#34D399' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* Header */}
        <StaggeredItem index={0}>
          <View style={{ marginBottom: 24 }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>
              {greeting()}, {firstName} 👋
            </Text>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginTop: 4 }}>{dateStr}</Text>
          </View>
        </StaggeredItem>

        {/* Stats Row */}
        <StaggeredItem index={1}>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
            {loading ? (
              <>
                <SkeletonStatCard />
                <SkeletonStatCard />
                <SkeletonStatCard />
              </>
            ) : (
              <>
                <View style={{ flex: 1, backgroundColor: COLORS.surface, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 }}>
                  <Star size={20} color={COLORS.gold} />
                  <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.text }}>{stats?.points ?? 0}</Text>
                  <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Points</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: COLORS.surface, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 }}>
                  <Animated.View style={{ transform: [{ scale: fireAnim }] }}>
                    <Flame size={20} color="#FF6B35" />
                  </Animated.View>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.text }}>{stats?.streak ?? 0}</Text>
                  <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Streak</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: COLORS.surface, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 }}>
                  <MessageSquare size={20} color={COLORS.primary} />
                  <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.text }}>{stats?.questions_asked ?? 0}</Text>
                  <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Questions</Text>
                </View>
              </>
            )}
          </View>
        </StaggeredItem>

        {/* Daily Challenge Card */}
        <StaggeredItem index={2}>
          <AnimatedPressable
            onPress={() => {
              console.log('[Home] Daily challenge pressed');
              router.push('/challenge?type=daily');
            }}
            style={{
              backgroundColor: COLORS.surface,
              borderRadius: 20,
              padding: 20,
              marginBottom: 24,
              borderWidth: 1.5,
              borderColor: challenge?.completed ? COLORS.primary : 'rgba(0,212,170,0.4)',
              boxShadow: '0 0 20px rgba(0,212,170,0.1)',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
                  <Zap size={20} color={COLORS.primary} />
                </View>
                <View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text }}>Daily Challenge</Text>
                  <Text style={{ fontSize: 12, color: COLORS.textSecondary }}>5 questions · Earn points</Text>
                </View>
              </View>
              <ChevronRight size={20} color={COLORS.textTertiary} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Flame size={14} color="#FF6B35" />
                <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                  {challenge?.streak ?? stats?.streak ?? 0} day streak
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: challenge?.completed ? COLORS.primaryMuted : COLORS.primary,
                  borderRadius: 20,
                  paddingHorizontal: 14,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ color: challenge?.completed ? COLORS.primary : COLORS.background, fontSize: 13, fontWeight: '700' }}>
                  {challenge?.completed ? '✓ Done' : 'Start'}
                </Text>
              </View>
            </View>
          </AnimatedPressable>
        </StaggeredItem>

        {/* Quick Actions */}
        <StaggeredItem index={3}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 14 }}>Quick Actions</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 }}>
            {quickActions.map((action, i) => (
              <AnimatedPressable
                key={action.label}
                onPress={() => {
                  console.log('[Home] Quick action pressed:', action.label);
                  router.push(action.route as any);
                }}
                style={{
                  width: '47.5%',
                  backgroundColor: COLORS.surface,
                  borderRadius: 16,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  gap: 10,
                }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: `${action.color}20`, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 20 }}>{action.emoji}</Text>
                </View>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' }}>{action.label}</Text>
              </AnimatedPressable>
            ))}
          </View>
        </StaggeredItem>

        {/* Recent Questions */}
        <StaggeredItem index={4}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.text }}>Recent Questions</Text>
          </View>

          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : questions.length === 0 ? (
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 8 }}>
              <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
                <MessageSquare size={26} color={COLORS.primary} />
              </View>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '600' }}>No questions yet</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center' }}>
                Take a photo of any question to get an AI explanation
              </Text>
            </View>
          ) : (
            questions.map((q, i) => {
              const subjectColor = getSubjectColor(q.subject);
              const truncated = q.question_text?.length > 80 ? q.question_text.slice(0, 80) + '...' : q.question_text;
              return (
                <AnimatedPressable
                  key={q.id}
                  onPress={() => {
                    console.log('[Home] Question pressed:', q.id);
                    router.push(`/explain/${q.id}` as any);
                  }}
                  style={{
                    backgroundColor: COLORS.surface,
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 10,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <View style={{ backgroundColor: `${subjectColor}20`, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ color: subjectColor, fontSize: 11, fontWeight: '600' }}>{q.subject || 'General'}</Text>
                      </View>
                      <View style={{ backgroundColor: COLORS.accentMuted, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ color: COLORS.accent, fontSize: 11, fontWeight: '600' }}>
                          {q.explanation_level === 'advanced' ? 'Advanced 🎓' : 'Simple 🧒'}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ color: COLORS.text, fontSize: 14, lineHeight: 20 }} numberOfLines={2}>
                      {truncated || 'Question from photo'}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={COLORS.textTertiary} />
                </AnimatedPressable>
              );
            })
          )}
        </StaggeredItem>

        {/* Weekly Challenge Teaser */}
        {!stats?.weekly_challenge_completed && (
          <StaggeredItem index={5}>
            <AnimatedPressable
              onPress={() => {
                console.log('[Home] Weekly challenge pressed');
                router.push('/challenge?type=weekly');
              }}
              style={{
                backgroundColor: COLORS.accentMuted,
                borderRadius: 16,
                padding: 16,
                marginTop: 8,
                borderWidth: 1,
                borderColor: 'rgba(108,99,255,0.3)',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <Text style={{ fontSize: 28 }}>🏆</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.accent, fontSize: 15, fontWeight: '700' }}>KAIST Challenge Available</Text>
                <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: 2 }}>10 advanced questions · Big rewards</Text>
              </View>
              <ChevronRight size={18} color={COLORS.accent} />
            </AnimatedPressable>
          </StaggeredItem>
        )}
      </ScrollView>
    </View>
  );
}
