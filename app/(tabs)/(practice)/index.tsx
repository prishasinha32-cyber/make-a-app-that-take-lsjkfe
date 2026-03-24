import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, getSubjectColor } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StaggeredItem } from '@/components/StaggeredList';
import { SkeletonCard } from '@/components/SkeletonLoader';
import { apiGet, apiPost } from '@/utils/api';
import { BookOpen, AlertTriangle, ChevronRight, X } from 'lucide-react-native';

interface WeakTopic {
  id: string;
  subject: string;
  topic: string;
  wrong_count: number;
  last_practiced: string;
}

export default function PracticeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [weakTopics, setWeakTopics] = useState<WeakTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await apiGet<WeakTopic[]>('/api/weak-topics');
      console.log('[Practice] Loaded weak topics:', data?.length);
      setWeakTopics(data || []);
    } catch (err) {
      console.error('[Practice] Load error:', err);
      setWeakTopics([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePractice = async (topic: WeakTopic) => {
    console.log('[Practice] Practice Now pressed for topic:', topic.topic, 'subject:', topic.subject);
    setStartingId(topic.id);
    try {
      const session = await apiPost<{ id: string }>('/api/practice', {
        subject: topic.subject,
        topic: topic.topic,
        count: 5,
      });
      router.push(`/practice/${session.id}` as any);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not start practice session.');
    } finally {
      setStartingId(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.primary} />
        }
      >
        {/* Header */}
        <StaggeredItem index={0}>
          <View style={{ marginBottom: 28 }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>Practice Hub</Text>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginTop: 2 }}>Strengthen your weak areas</Text>
          </View>
        </StaggeredItem>

        {/* Weak Topics Section */}
        <StaggeredItem index={1}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <AlertTriangle size={18} color={COLORS.warning} />
            <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.text }}>Your Weak Areas</Text>
          </View>
        </StaggeredItem>

        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : weakTopics.length === 0 ? (
          <StaggeredItem index={2}>
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 12 }}>
              <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={30} color={COLORS.primary} />
              </View>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700' }}>No weak topics yet!</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>
                Keep practicing to discover areas to improve. Your weak topics will appear here.
              </Text>
            </View>
          </StaggeredItem>
        ) : (
          weakTopics.map((topic, i) => {
            const subjectColor = getSubjectColor(topic.subject);
            const isStarting = startingId === topic.id;
            return (
              <StaggeredItem key={topic.id} index={i + 2}>
                <View
                  style={{
                    backgroundColor: COLORS.surface,
                    borderRadius: 16,
                    padding: 16,
                    marginBottom: 12,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: `${subjectColor}20`, alignItems: 'center', justifyContent: 'center' }}>
                      <BookOpen size={20} color={subjectColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <View style={{ backgroundColor: `${subjectColor}20`, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: subjectColor, fontSize: 11, fontWeight: '600' }}>{topic.subject}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <X size={12} color={COLORS.danger} />
                          <Text style={{ color: COLORS.danger, fontSize: 12, fontWeight: '600' }}>{topic.wrong_count} mistakes</Text>
                        </View>
                      </View>
                      <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '600' }}>{topic.topic}</Text>
                    </View>
                  </View>

                  <AnimatedPressable
                    onPress={() => handlePractice(topic)}
                    disabled={isStarting}
                    style={{
                      backgroundColor: COLORS.primary,
                      borderRadius: 10,
                      paddingVertical: 10,
                      alignItems: 'center',
                      flexDirection: 'row',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    {isStarting ? (
                      <ActivityIndicator color={COLORS.background} size="small" />
                    ) : (
                      <>
                        <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 14 }}>Practice Now</Text>
                        <ChevronRight size={16} color={COLORS.background} />
                      </>
                    )}
                  </AnimatedPressable>
                </View>
              </StaggeredItem>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
