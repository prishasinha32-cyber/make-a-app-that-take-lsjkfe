import 'react-native-reanimated';
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SystemBars } from 'react-native-edge-to-edge';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import {
  useFonts,
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { apiGet } from '@/utils/api';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

const StudyAIDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: '#00D4AA',
    background: '#0A0F1E',
    card: '#111827',
    text: '#F0F4FF',
    border: 'rgba(255,255,255,0.06)',
    notification: '#EF4444',
  },
};

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === 'auth-screen';
    const inOnboarding = segments[0] === 'onboarding';
    const inTabs = segments[0] === '(tabs)';

    if (!user && !inAuthGroup) {
      router.replace('/auth-screen');
      return;
    }

    if (user && (inAuthGroup || (!inTabs && !inOnboarding && segments.length === 0))) {
      checkOnboarding();
    }
  }, [user, loading, segments]);

  const checkOnboarding = async () => {
    try {
      const profile = await apiGet('/api/profile');
      if (profile && profile.onboarding_complete === false) {
        router.replace('/onboarding');
      } else {
        router.replace('/(tabs)/(home)');
      }
    } catch {
      router.replace('/(tabs)/(home)');
    }
  };

  return <>{children}</>;
}

function RootLayoutInner() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <NavigationGuard>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth-screen" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="auth-popup" options={{ headerShown: false }} />
        <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
        <Stack.Screen
          name="camera"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
          }}
        />
        <Stack.Screen
          name="explain/new"
          options={{
            title: 'Explanation',
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#F0F4FF',
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="explain/[id]"
          options={{
            title: 'Explanation',
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#F0F4FF',
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="practice/[id]"
          options={{
            title: 'Practice',
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#F0F4FF',
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="voice-check"
          options={{
            title: 'Voice Check 🎤',
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#F0F4FF',
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="challenge"
          options={{
            title: 'Challenge',
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#F0F4FF',
            headerShadowVisible: false,
          }}
        />
      </Stack>
      <SystemBars style="light" />
    </NavigationGuard>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={StudyAIDarkTheme}>
          <AuthProvider>
            <StatusBar style="light" animated />
            <RootLayoutInner />
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
