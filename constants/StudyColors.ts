export const COLORS = {
  background: '#0A0F1E',
  surface: '#111827',
  surfaceSecondary: '#1C2537',
  surfaceElevated: '#1E2D45',
  text: '#F0F4FF',
  textSecondary: '#8B9CC8',
  textTertiary: '#4A5A7A',
  primary: '#00D4AA',
  primaryMuted: 'rgba(0,212,170,0.12)',
  accent: '#6C63FF',
  accentMuted: 'rgba(108,99,255,0.12)',
  warning: '#F59E0B',
  danger: '#EF4444',
  border: 'rgba(255,255,255,0.06)',
  divider: 'rgba(255,255,255,0.04)',
  gold: '#FFD700',
};

export const SUBJECT_COLORS: Record<string, string> = {
  Math: '#6C63FF',
  Physics: '#00D4AA',
  Chemistry: '#F59E0B',
  Biology: '#34D399',
  English: '#F472B6',
  History: '#FB923C',
  Computer: '#60A5FA',
  Default: '#8B9CC8',
};

export function getSubjectColor(subject: string): string {
  return SUBJECT_COLORS[subject] || SUBJECT_COLORS.Default;
}
