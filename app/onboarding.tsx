import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Animated,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { apiPost } from '@/utils/api';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ChevronRight, ChevronLeft, Target, Clock, Calendar } from 'lucide-react-native';

const GOAL_SUGGESTIONS = [
  'KSA entrance',
  'IELTS 7.0',
  'KAIST admission',
  'NEET preparation',
  'Custom...',
];

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [hours, setHours] = useState(4);
  const [targetDate, setTargetDate] = useState(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const slideAnim = useRef(new Animated.Value(0)).current;

  const goToStep = (nextStep: number) => {
    Animated.sequence([
      Animated.timing(slideAnim, { toValue: -30, duration: 150, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
    setStep(nextStep);
  };

  const handleNext = () => {
    if (step === 0 && !goal && !customGoal) {
      Alert.alert('Select a goal', 'Please choose or enter your study goal.');
      return;
    }
    if (step < 2) {
      goToStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = async () => {
    console.log('[Onboarding] Completing onboarding, goal:', goal || customGoal, 'hours:', hours);
    setSubmitting(true);
    try {
      const finalGoal = goal === 'Custom...' ? customGoal : goal;
      await apiPost('/api/profile', {
        goal: finalGoal,
        daily_study_hours: hours,
        target_date: targetDate.toISOString(),
        onboarding_complete: true,
      });
      console.log('[Onboarding] Profile saved, generating timetable');
      await apiPost('/api/timetable', { days_ahead: 30 });
      router.replace('/(tabs)/(home)');
    } catch (err: any) {
      console.error('[Onboarding] Error:', err);
      // Even if API fails, proceed to home
      router.replace('/(tabs)/(home)');
    } finally {
      setSubmitting(false);
    }
  };

  const dateDisplay = targetDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }}>
      {/* Progress */}
      <View style={{ paddingHorizontal: 24, marginBottom: 32 }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor: i <= step ? COLORS.primary : COLORS.surfaceSecondary,
              }}
            />
          ))}
        </View>
        <Text style={{ color: COLORS.textTertiary, fontSize: 13 }}>Step {step + 1} of 3</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ transform: [{ translateX: slideAnim }], flex: 1 }}>
          {step === 0 && (
            <View style={{ gap: 24 }}>
              <View style={{ gap: 8 }}>
                <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  <Target size={26} color={COLORS.primary} />
                </View>
                <Text style={{ fontSize: 28, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>
                  What's your goal?
                </Text>
                <Text style={{ fontSize: 15, color: COLORS.textSecondary, lineHeight: 22 }}>
                  Tell us what you're working towards so we can personalize your study plan.
                </Text>
              </View>

              <View style={{ gap: 10 }}>
                {GOAL_SUGGESTIONS.map((suggestion) => (
                  <AnimatedPressable
                    key={suggestion}
                    onPress={() => setGoal(suggestion)}
                    style={{
                      backgroundColor: goal === suggestion ? COLORS.primaryMuted : COLORS.surface,
                      borderRadius: 14,
                      padding: 16,
                      borderWidth: 1.5,
                      borderColor: goal === suggestion ? COLORS.primary : COLORS.border,
                    }}
                  >
                    <Text style={{ color: goal === suggestion ? COLORS.primary : COLORS.text, fontSize: 15, fontWeight: '500' }}>
                      {suggestion}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              {goal === 'Custom...' && (
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
                    Describe your goal
                  </Text>
                  <TextInput
                    value={customGoal}
                    onChangeText={setCustomGoal}
                    placeholder="e.g. SAT 1500, JEE Advanced..."
                    placeholderTextColor={COLORS.textTertiary}
                    style={{
                      backgroundColor: COLORS.surfaceSecondary,
                      borderRadius: 12,
                      padding: 14,
                      color: COLORS.text,
                      fontSize: 15,
                      borderWidth: 1,
                      borderColor: COLORS.border,
                    }}
                    autoFocus
                  />
                </View>
              )}
            </View>
          )}

          {step === 1 && (
            <View style={{ gap: 24 }}>
              <View style={{ gap: 8 }}>
                <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  <Clock size={26} color={COLORS.primary} />
                </View>
                <Text style={{ fontSize: 28, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>
                  Daily study time?
                </Text>
                <Text style={{ fontSize: 15, color: COLORS.textSecondary, lineHeight: 22 }}>
                  How many hours can you realistically study each day?
                </Text>
              </View>

              <View style={{ alignItems: 'center', gap: 16 }}>
                <View
                  style={{
                    width: 140,
                    height: 140,
                    borderRadius: 70,
                    backgroundColor: COLORS.primaryMuted,
                    borderWidth: 3,
                    borderColor: COLORS.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 52, fontWeight: '800', color: COLORS.primary }}>{hours}</Text>
                  <Text style={{ fontSize: 14, color: COLORS.textSecondary }}>hours/day</Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                    <AnimatedPressable
                      key={h}
                      onPress={() => setHours(h)}
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                        backgroundColor: hours === h ? COLORS.primary : COLORS.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: hours === h ? COLORS.primary : COLORS.border,
                      }}
                    >
                      <Text style={{ color: hours === h ? COLORS.background : COLORS.text, fontWeight: '700', fontSize: 16 }}>
                        {h}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={{ gap: 24 }}>
              <View style={{ gap: 8 }}>
                <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  <Calendar size={26} color={COLORS.primary} />
                </View>
                <Text style={{ fontSize: 28, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 }}>
                  Target date?
                </Text>
                <Text style={{ fontSize: 15, color: COLORS.textSecondary, lineHeight: 22 }}>
                  When is your exam or deadline? We'll build a plan to get you there.
                </Text>
              </View>

              <AnimatedPressable
                onPress={() => setShowDatePicker(true)}
                style={{
                  backgroundColor: COLORS.surface,
                  borderRadius: 16,
                  padding: 20,
                  borderWidth: 1.5,
                  borderColor: COLORS.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
                  <Calendar size={22} color={COLORS.primary} />
                </View>
                <View>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginBottom: 2 }}>Target date</Text>
                  <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '600' }}>{dateDisplay}</Text>
                </View>
              </AnimatedPressable>

              {(showDatePicker || Platform.OS === 'ios') && (
                <DateTimePicker
                  value={targetDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={new Date()}
                  onChange={(_, date) => {
                    setShowDatePicker(false);
                    if (date) setTargetDate(date);
                  }}
                  themeVariant="dark"
                  style={{ backgroundColor: COLORS.surface }}
                />
              )}
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <View style={{ paddingHorizontal: 24, paddingTop: 16, flexDirection: 'row', gap: 12 }}>
        {step > 0 && (
          <AnimatedPressable
            onPress={() => goToStep(step - 1)}
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              backgroundColor: COLORS.surface,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <ChevronLeft size={22} color={COLORS.text} />
          </AnimatedPressable>
        )}
        <AnimatedPressable
          onPress={handleNext}
          disabled={submitting}
          style={{
            flex: 1,
            height: 52,
            borderRadius: 14,
            backgroundColor: COLORS.primary,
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
              <Text style={{ color: COLORS.background, fontSize: 16, fontWeight: '700' }}>
                {step === 2 ? 'Build my plan' : 'Continue'}
              </Text>
              {step < 2 && <ChevronRight size={20} color={COLORS.background} />}
            </>
          )}
        </AnimatedPressable>
      </View>
    </View>
  );
}
