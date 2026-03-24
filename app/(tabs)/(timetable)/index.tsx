import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, getSubjectColor } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StaggeredItem } from '@/components/StaggeredList';
import { SkeletonCard } from '@/components/SkeletonLoader';
import { apiGet, apiPost } from '@/utils/api';
import { Calendar, CheckCircle, SkipForward, RefreshCw, Moon, Clock } from 'lucide-react-native';

interface TimetableEntry {
  id: string;
  subject: string;
  topic: string;
  duration_minutes: number;
  scheduled_date: string;
  completed: boolean;
  skipped: boolean;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getDayIndex(date: Date) {
  const d = date.getDay();
  return d === 0 ? 6 : d - 1;
}

export default function TimetableScreen() {
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedDay, setSelectedDay] = useState(getDayIndex(new Date()));
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [skippingId, setSkippingId] = useState<string | null>(null);

  const loadTimetable = useCallback(async () => {
    try {
      const data = await apiGet<TimetableEntry[]>('/api/timetable');
      console.log('[Timetable] Loaded entries:', data?.length);
      setEntries(data || []);
    } catch (err) {
      console.error('[Timetable] Load error:', err);
      setEntries([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const handleGenerate = async () => {
    console.log('[Timetable] Generate timetable pressed');
    setGenerating(true);
    try {
      await apiPost('/api/timetable', { days_ahead: 30 });
      await loadTimetable();
    } catch (err: any) {
      Alert.alert('Generation failed', err?.message || 'Could not generate timetable. Try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleComplete = async (id: string) => {
    console.log('[Timetable] Complete session pressed:', id);
    setCompletingId(id);
    try {
      await apiPost(`/api/timetable/${id}/complete`, {});
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, completed: true } : e)));
    } catch (err: any) {
      Alert.alert('Error', 'Could not mark as complete.');
    } finally {
      setCompletingId(null);
    }
  };

  const handleSkip = async (id: string) => {
    console.log('[Timetable] Skip session pressed:', id);
    setSkippingId(id);
    try {
      await apiPost(`/api/timetable/${id}/skip`, {});
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, skipped: true } : e)));
      Alert.alert('Rescheduled!', 'This session has been moved to tomorrow.');
    } catch (err: any) {
      Alert.alert('Error', 'Could not skip session.');
    } finally {
      setSkippingId(null);
    }
  };

  const todayEntries = entries.filter((e) => {
    const d = new Date(e.scheduled_date);
    return getDayIndex(d) === selectedDay;
  });

  const completedMinutes = todayEntries.filter((e) => e.completed).reduce((sum, e) => sum + e.duration_minutes, 0);
  const totalMinutes = todayEntries.reduce((sum, e) => sum + e.duration_minutes, 0);
  const progressPercent = totalMinutes > 0 ? (completedMinutes / totalMinutes) * 100 : 0;

  const today = getDayIndex(new Date());

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTimetable(); }} tintColor={COLORS.primary} />
        }
      >
        {/* Header */}
        <StaggeredItem index={0}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <View>
              <Text style={{ fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>Study Plan</Text>
              <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginTop: 2 }}>Your personalized schedule</Text>
            </View>
            <AnimatedPressable
              onPress={handleGenerate}
              disabled={generating}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: COLORS.primaryMuted,
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderWidth: 1,
                borderColor: 'rgba(0,212,170,0.3)',
              }}
            >
              {generating ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <RefreshCw size={16} color={COLORS.primary} />
              )}
              <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: '600' }}>
                {generating ? 'Generating...' : 'Regenerate'}
              </Text>
            </AnimatedPressable>
          </View>
        </StaggeredItem>

        {/* Day Selector */}
        <StaggeredItem index={1}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {DAYS.map((day, i) => {
                const isSelected = selectedDay === i;
                const isToday = today === i;
                return (
                  <AnimatedPressable
                    key={day}
                    onPress={() => setSelectedDay(i)}
                    style={{
                      width: 52,
                      paddingVertical: 12,
                      borderRadius: 14,
                      backgroundColor: isSelected ? COLORS.primary : COLORS.surface,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: isSelected ? COLORS.primary : isToday ? 'rgba(0,212,170,0.3)' : COLORS.border,
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 11, color: isSelected ? COLORS.background : COLORS.textSecondary, fontWeight: '600' }}>
                      {day}
                    </Text>
                    {isToday && (
                      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? COLORS.background : COLORS.primary }} />
                    )}
                  </AnimatedPressable>
                );
              })}
            </View>
          </ScrollView>
        </StaggeredItem>

        {/* Progress Bar */}
        {totalMinutes > 0 && (
          <StaggeredItem index={2}>
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: COLORS.border, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' }}>Today's Progress</Text>
                <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: '700' }}>
                  {completedMinutes}/{totalMinutes} min
                </Text>
              </View>
              <View style={{ height: 8, backgroundColor: COLORS.surfaceSecondary, borderRadius: 4, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${progressPercent}%`, backgroundColor: COLORS.primary, borderRadius: 4 }} />
              </View>
            </View>
          </StaggeredItem>
        )}

        {/* Sessions */}
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : entries.length === 0 ? (
          <StaggeredItem index={3}>
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 12 }}>
              <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
                <Calendar size={30} color={COLORS.primary} />
              </View>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700' }}>No study plan yet</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>
                Generate a personalized 30-day study plan based on your goals
              </Text>
              <AnimatedPressable
                onPress={handleGenerate}
                disabled={generating}
                style={{
                  backgroundColor: COLORS.primary,
                  borderRadius: 12,
                  paddingHorizontal: 24,
                  paddingVertical: 12,
                  marginTop: 4,
                }}
              >
                {generating ? (
                  <ActivityIndicator color={COLORS.background} />
                ) : (
                  <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Generate study plan</Text>
                )}
              </AnimatedPressable>
            </View>
          </StaggeredItem>
        ) : todayEntries.length === 0 ? (
          <StaggeredItem index={3}>
            <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 12 }}>
              <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: COLORS.accentMuted, alignItems: 'center', justifyContent: 'center' }}>
                <Moon size={30} color={COLORS.accent} />
              </View>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700' }}>Rest day!</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center' }}>
                No sessions today — enjoy your rest!
              </Text>
            </View>
          </StaggeredItem>
        ) : (
          todayEntries.map((entry, i) => {
            const subjectColor = getSubjectColor(entry.subject);
            const isCompleting = completingId === entry.id;
            const isSkipping = skippingId === entry.id;
            return (
              <StaggeredItem key={entry.id} index={i + 3}>
                <View
                  style={{
                    backgroundColor: COLORS.surface,
                    borderRadius: 16,
                    padding: 16,
                    marginBottom: 12,
                    borderWidth: 1,
                    borderColor: entry.completed ? 'rgba(0,212,170,0.3)' : entry.skipped ? COLORS.border : COLORS.border,
                    opacity: entry.skipped ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: `${subjectColor}20`, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 20 }}>📚</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <View style={{ backgroundColor: `${subjectColor}20`, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: subjectColor, fontSize: 11, fontWeight: '600' }}>{entry.subject}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} color={COLORS.textTertiary} />
                          <Text style={{ color: COLORS.textTertiary, fontSize: 12 }}>{entry.duration_minutes} min</Text>
                        </View>
                      </View>
                      <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '600' }}>{entry.topic}</Text>
                    </View>
                    {entry.completed && (
                      <CheckCircle size={22} color={COLORS.primary} />
                    )}
                  </View>

                  {!entry.completed && !entry.skipped && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <AnimatedPressable
                        onPress={() => handleComplete(entry.id)}
                        disabled={isCompleting}
                        style={{
                          flex: 1,
                          backgroundColor: COLORS.primaryMuted,
                          borderRadius: 10,
                          paddingVertical: 10,
                          alignItems: 'center',
                          borderWidth: 1,
                          borderColor: 'rgba(0,212,170,0.3)',
                        }}
                      >
                        {isCompleting ? (
                          <ActivityIndicator size="small" color={COLORS.primary} />
                        ) : (
                          <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 14 }}>✓ Complete</Text>
                        )}
                      </AnimatedPressable>
                      <AnimatedPressable
                        onPress={() => handleSkip(entry.id)}
                        disabled={isSkipping}
                        style={{
                          paddingHorizontal: 16,
                          backgroundColor: COLORS.surfaceSecondary,
                          borderRadius: 10,
                          paddingVertical: 10,
                          alignItems: 'center',
                          borderWidth: 1,
                          borderColor: COLORS.border,
                        }}
                      >
                        {isSkipping ? (
                          <ActivityIndicator size="small" color={COLORS.textSecondary} />
                        ) : (
                          <SkipForward size={18} color={COLORS.textSecondary} />
                        )}
                      </AnimatedPressable>
                    </View>
                  )}

                  {entry.skipped && (
                    <View style={{ backgroundColor: COLORS.surfaceSecondary, borderRadius: 8, padding: 8, alignItems: 'center' }}>
                      <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>Rescheduled to tomorrow</Text>
                    </View>
                  )}
                </View>
              </StaggeredItem>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
