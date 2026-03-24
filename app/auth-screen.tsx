import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { COLORS } from '@/constants/StudyColors';
import { apiGet } from '@/utils/api';
import { Mail, Lock, User, Eye, EyeOff } from 'lucide-react-native';

export default function AuthScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, loading, signInWithEmail, signUpWithEmail, signInWithApple, signInWithGoogle } = useAuth();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const glowAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 2000, useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, [fadeAnim, glowAnim]);

  useEffect(() => {
    if (!loading && user) {
      handlePostAuth();
    }
  }, [user, loading]);

  const handlePostAuth = async () => {
    try {
      const profile = await apiGet('/api/profile');
      if (profile && profile.onboarding_complete === false) {
        router.replace('/onboarding');
      } else {
        router.replace('/(tabs)/(home)');
      }
    } catch {
      router.replace('/onboarding');
    }
  };

  const validateForm = () => {
    let valid = true;
    setEmailError('');
    setPasswordError('');
    if (!email.includes('@')) {
      setEmailError('Enter a valid email address');
      valid = false;
    }
    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      valid = false;
    }
    return valid;
  };

  const handleEmailAuth = async () => {
    if (!validateForm()) return;
    console.log('[Auth] Email auth pressed, isSignUp:', isSignUp);
    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password, name);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err: any) {
      Alert.alert('Sign in failed', err?.message || 'Please check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApple = async () => {
    console.log('[Auth] Apple sign in pressed');
    setSocialLoading('apple');
    try {
      await signInWithApple();
    } catch (err: any) {
      if (!err?.message?.includes('cancel')) {
        Alert.alert('Apple sign in failed', err?.message || 'Please try again.');
      }
    } finally {
      setSocialLoading(null);
    }
  };

  const handleGoogle = async () => {
    console.log('[Auth] Google sign in pressed');
    setSocialLoading('google');
    try {
      await signInWithGoogle();
    } catch (err: any) {
      Alert.alert('Google sign in failed', err?.message || 'Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32, paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeAnim, alignItems: 'center', marginBottom: 48 }}>
          <Animated.View
            style={{
              opacity: glowOpacity,
              boxShadow: '0 0 40px rgba(0,212,170,0.4)',
              borderRadius: 12,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontSize: 48,
                fontWeight: '800',
                color: COLORS.primary,
                letterSpacing: -1,
              }}
            >
              StudyAI
            </Text>
          </Animated.View>
          <Text style={{ fontSize: 16, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 24 }}>
            Learn smarter. Study less. Achieve more.
          </Text>
        </Animated.View>

        <View style={{ gap: 12, marginBottom: 24 }}>
          {isSignUp && (
            <View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
                Full Name
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: COLORS.surfaceSecondary,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  paddingHorizontal: 14,
                  height: 52,
                  gap: 10,
                }}
              >
                <User size={18} color={COLORS.textTertiary} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Your full name"
                  placeholderTextColor={COLORS.textTertiary}
                  style={{ flex: 1, color: COLORS.text, fontSize: 15 }}
                  autoCapitalize="words"
                />
              </View>
            </View>
          )}

          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
              Email
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: COLORS.surfaceSecondary,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: emailError ? COLORS.danger : COLORS.border,
                paddingHorizontal: 14,
                height: 52,
                gap: 10,
              }}
            >
              <Mail size={18} color={COLORS.textTertiary} />
              <TextInput
                value={email}
                onChangeText={(t) => { setEmail(t); setEmailError(''); }}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.textTertiary}
                style={{ flex: 1, color: COLORS.text, fontSize: 15 }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            {emailError ? (
              <Text style={{ color: COLORS.danger, fontSize: 12, marginTop: 4 }}>{emailError}</Text>
            ) : null}
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 }}>
              Password
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: COLORS.surfaceSecondary,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: passwordError ? COLORS.danger : COLORS.border,
                paddingHorizontal: 14,
                height: 52,
                gap: 10,
              }}
            >
              <Lock size={18} color={COLORS.textTertiary} />
              <TextInput
                value={password}
                onChangeText={(t) => { setPassword(t); setPasswordError(''); }}
                placeholder="At least 6 characters"
                placeholderTextColor={COLORS.textTertiary}
                style={{ flex: 1, color: COLORS.text, fontSize: 15 }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <AnimatedPressable onPress={() => setShowPassword(!showPassword)}>
                {showPassword ? (
                  <EyeOff size={18} color={COLORS.textTertiary} />
                ) : (
                  <Eye size={18} color={COLORS.textTertiary} />
                )}
              </AnimatedPressable>
            </View>
            {passwordError ? (
              <Text style={{ color: COLORS.danger, fontSize: 12, marginTop: 4 }}>{passwordError}</Text>
            ) : null}
          </View>
        </View>

        <AnimatedPressable
          onPress={handleEmailAuth}
          disabled={submitting}
          style={{
            backgroundColor: COLORS.primary,
            borderRadius: 14,
            height: 52,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.background} />
          ) : (
            <Text style={{ color: COLORS.background, fontSize: 16, fontWeight: '700' }}>
              {isSignUp ? 'Create account' : 'Sign in'}
            </Text>
          )}
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => setIsSignUp(!isSignUp)}
          style={{ alignItems: 'center', marginBottom: 32 }}
        >
          <Text style={{ color: COLORS.textSecondary, fontSize: 14 }}>
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <Text style={{ color: COLORS.primary, fontWeight: '600' }}>
              {isSignUp ? 'Sign in' : 'Sign up'}
            </Text>
          </Text>
        </AnimatedPressable>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
          <Text style={{ color: COLORS.textTertiary, fontSize: 13 }}>or continue with</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
        </View>

        <View style={{ gap: 12 }}>
          <AnimatedPressable
            onPress={handleApple}
            disabled={socialLoading !== null}
            style={{
              backgroundColor: '#000',
              borderRadius: 14,
              height: 52,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.15)',
            }}
          >
            {socialLoading === 'apple' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={{ fontSize: 18, color: '#fff' }}></Text>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Continue with Apple</Text>
              </>
            )}
          </AnimatedPressable>

          <AnimatedPressable
            onPress={handleGoogle}
            disabled={socialLoading !== null}
            style={{
              backgroundColor: COLORS.surfaceSecondary,
              borderRadius: 14,
              height: 52,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            {socialLoading === 'google' ? (
              <ActivityIndicator color={COLORS.text} />
            ) : (
              <>
                <Text style={{ fontSize: 18 }}>🌐</Text>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '600' }}>Continue with Google</Text>
              </>
            )}
          </AnimatedPressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
