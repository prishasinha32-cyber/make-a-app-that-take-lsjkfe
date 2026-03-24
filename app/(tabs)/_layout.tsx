import React from 'react';
import { View } from 'react-native';
import { Tabs, useRouter, usePathname } from 'expo-router';
import FloatingTabBar, { TabBarItem } from '@/components/FloatingTabBar';
import { COLORS } from '@/constants/StudyColors';
import { Home, Calendar, BookOpen, User } from 'lucide-react-native';

const TABS: TabBarItem[] = [
  { name: '(home)', route: '/(tabs)/(home)', icon: 'home', label: 'Home' },
  { name: '(timetable)', route: '/(tabs)/(timetable)', icon: 'calendar_today', label: 'Timetable' },
  { name: '(practice)', route: '/(tabs)/(practice)', icon: 'menu_book', label: 'Practice' },
  { name: '(profile)', route: '/(tabs)/(profile)', icon: 'person', label: 'Profile' },
];

export default function TabLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Tabs
        screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}
        tabBar={() => null}
      >
        <Tabs.Screen name="(home)" />
        <Tabs.Screen name="(timetable)" />
        <Tabs.Screen name="(practice)" />
        <Tabs.Screen name="(profile)" />
      </Tabs>
      <FloatingTabBar tabs={TABS} containerWidth={340} />
    </View>
  );
}
