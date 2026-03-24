import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StaggeredItem } from '@/components/StaggeredList';
import { SkeletonCard } from '@/components/SkeletonLoader';
import { useAuth } from '@/contexts/AuthContext';
import { apiGet } from '@/utils/api';
import { Flame, Star, BookOpen, Target, LogOut, Crown, Lock } from 'lucide-react-native';

interface Stats {
  points: number;
  streak: number;
  questions_asked: number;
  sessions_completed: number;
  weekly_challenge_completed: boolean;
}

function getLevelInfo(points: number) {
  const level = Math.floor(points / 500) + 1;
  const currentLevelPoints = (level - 1) * 500;
  const nextLevelPoints = level * 500;
  const progress = ((points - currentLevelPoints) / 500) * 100;
  const titles = ['Beginner', 'Student', 'Scholar', 'Expert', 'Master', 'Genius', 'Legend'];
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return { level, title, progress, nextLevelPoints, currentPoints: points - currentLevelPoints };
}

interface AchievementProps {
  emoji: string;
  title: string;
  description: string;
  unlocked: boolean;
}

function Achievement({ emoji, title, description, unlocked }: AchievementProps) {
  return (
    <View
      style={{
        backgroundColor: unlocked ? COLORS.surface : COLORS.surfaceSecondary,
        borderRadius: 14,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: unlocked ? 'rgba(0,212,170,0.2)' : COLORS.border,
        opacity: unlocked ? 1 : 0.6,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: unlocked ? COLORS.primaryMuted : COLORS.surfaceSecondary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {unlocked ? (
          <Text style={{ fontSize: 22 }}>{emoji}</Text>
        ) : (
          <Lock size={20} color={COLORS.textTertiary} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: unlocked ? COLORS.text : COLORS.textSecondary, fontSize: 14, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: COLORS.textTertiary, fontSize: 12, marginTop: 2 }}>{description}</Text>
      </View>
      {unlocked && (
        <View style={{ backgroundColor: COLORS.primaryMuted, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '700' }}>✓</Text>
        </View>
      )}
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await apiGet<Stats>('/api/stats');
      console.log('[Profile] Loaded stats:', data);
      setStats(data);
    } catch (err) {
      console.error('[Profile] Load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleSignOut = () => {
    console.log('[Profile] Sign out pressed');
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await signOut();
            router.replace('/auth-screen');
          } catch (err) {
            console.error('[Profile] Sign out error:', err);
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);
  };

  const points = stats?.points ?? 0;
  const levelInfo = getLevelInfo(points);
  const initials = user?.name ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : '?';

  const statCards = [
    { icon: Flame, value: stats?.streak ?? 0, label: 'Day Streak', color: '#FF6B35' },
    { icon: Star, value: stats?.points ?? 0, label: 'Points', color: COLORS.gold },
    { icon: BookOpen, value: stats?.questions_asked ?? 0, label: 'Questions', color: COLORS.primary },
    { icon: Target, value: stats?.sessions_completed ?? 0, label: 'Sessions', color: COLORS.accent },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStats(); }} tintColor={COLORS.primary} />
        }
      >
        {/* Profile Header */}
        <StaggeredItem index={0}>
          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: COLORS.primaryMuted,
                borderWidth: 2,
                borderColor: COLORS.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 28, fontWeight: '800', color: COLORS.primary }}>{initials}</Text>
            </View>
            <Text style={{ fontSize: 22, fontWeight: '800', color: COLORS.text }}>{user?.name || 'Student'}</Text>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginTop: 4 }}>{user?.email}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: COLORS.accentMuted, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 }}>
              <Crown size={14} color={COLORS.accent} />
              <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '700' }}>Level {levelInfo.level} {levelInfo.title}</Text>
            </View>
          </View>
        </StaggeredItem>

        {/* Level Progress */}
        <StaggeredItem index={1}>
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: COLORS.border, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' }}>Progress to Level {levelInfo.level + 1}</Text>
              <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: '700' }}>
                {levelInfo.currentPoints}/{500} pts
              </Text>
            </View>
            <View style={{ height: 8, backgroundColor: COLORS.surfaceSecondary, borderRadius: 4, overflow: 'hidden' }}>
              <View style={{ height: '100%', width: `${Math.min(levelInfo.progress, 100)}%`, backgroundColor: COLORS.primary, borderRadius: 4 }} />
            </View>
          </View>
        </StaggeredItem>

        {/* Stats Grid */}
        <StaggeredItem index={2}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 }}>
            {loading ? (
              <>
                <View style={{ width: '47.5%', height: 90, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border }} />
                <View style={{ width: '47.5%', height: 90, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border }} />
                <View style={{ width: '47.5%', height: 90, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border }} />
                <View style={{ width: '47.5%', height: 90, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border }} />
              </>
            ) : (
              statCards.map((card) => (
                <View
                  key={card.label}
                  style={{
                    width: '47.5%',
                    backgroundColor: COLORS.surface,
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    gap: 6,
                  }}
                >
                  <card.icon size={20} color={card.color} />
                  <Text style={{ fontSize: 22, fontWeight: '800', color: COLORS.text, fontVariant: ['tabular-nums'] }}>
                    {card.value.toLocaleString()}
                  </Text>
                  <Text style={{ fontSize: 12, color: COLORS.textSecondary }}>{card.label}</Text>
                </View>
              ))
            )}
          </View>
        </StaggeredItem>

        {/* Achievements */}
        <StaggeredItem index={3}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 14 }}>Achievements</Text>
          <Achievement
            emoji="🎯"
            title="First Question"
            description="Ask your first question"
            unlocked={(stats?.questions_asked ?? 0) > 0}
          />
          <Achievement
            emoji="🔥"
            title="7-Day Streak"
            description="Study 7 days in a row"
            unlocked={(stats?.streak ?? 0) >= 7}
          />
          <Achievement
            emoji="🏋️"
            title="Practice Master"
            description="Complete 10 practice sessions"
            unlocked={(stats?.sessions_completed ?? 0) >= 10}
          />
          <Achievement
            emoji="🏆"
            title="KAIST Challenger"
            description="Complete the weekly challenge"
            unlocked={stats?.weekly_challenge_completed ?? false}
          />
        </StaggeredItem>

        {/* Upgrade to Pro */}
        <StaggeredItem index={4}>
          <AnimatedPressable
            onPress={() => {
              console.log('[Profile] Upgrade to Pro pressed');
              router.push('/paywall' as any);
            }}
            style={{
              backgroundColor: COLORS.accentMuted,
              borderRadius: 16,
              padding: 18,
              marginTop: 8,
              marginBottom: 12,
              borderWidth: 1,
              borderColor: 'rgba(108,99,255,0.3)',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(108,99,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              <Crown size={22} color={COLORS.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>Upgrade to Pro</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: 2 }}>Unlock advanced AI + unlimited practice</Text>
            </View>
            <Text style={{ fontSize: 18 }}>✨</Text>
          </AnimatedPressable>
        </StaggeredItem>

        {/* Sign Out */}
        <StaggeredItem index={5}>
          <AnimatedPressable
            onPress={handleSignOut}
            disabled={signingOut}
            style={{
              backgroundColor: COLORS.surface,
              borderRadius: 14,
              padding: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.2)',
            }}
          >
            <LogOut size={18} color={COLORS.danger} />
            <Text style={{ color: COLORS.danger, fontSize: 15, fontWeight: '600' }}>
              {signingOut ? 'Signing out...' : 'Sign out'}
            </Text>
          </AnimatedPressable>
        </StaggeredItem>
      </ScrollView>
    </View>
  );
}
