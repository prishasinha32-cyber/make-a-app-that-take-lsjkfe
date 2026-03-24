import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { COLORS } from '@/constants/StudyColors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { apiPost } from '@/utils/api';
import { X, RotateCcw, Zap } from 'lucide-react-native';
import { Image } from 'expo-image';

type ExplanationLevel = 'simple' | 'advanced';

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState<string | null>(null);
  const [level, setLevel] = useState<ExplanationLevel>('simple');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (permission && !permission.granted) {
      requestPermission();
    }
  }, [permission]);

  const handleCapture = async () => {
    console.log('[Camera] Capture button pressed');
    if (!cameraRef.current) return;
    try {
      const result = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.7 });
      if (result?.base64) {
        setPhoto(`data:image/jpeg;base64,${result.base64}`);
      }
    } catch (err) {
      Alert.alert('Capture failed', 'Could not take photo. Please try again.');
    }
  };

  const handleExplain = async () => {
    if (!photo) return;
    console.log('[Camera] Explain This pressed, level:', level);
    setUploading(true);
    try {
      const result = await apiPost<{ id: string }>('/api/questions/explain', {
        image_url: photo,
        explanation_level: level,
      });
      console.log('[Camera] Explanation created, id:', result.id);
      router.replace(`/explain/new?id=${result.id}` as any);
    } catch (err: any) {
      console.error('[Camera] Upload error:', err);
      Alert.alert('Upload failed', err?.message || 'Could not analyze your question. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  if (!permission) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>📷</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: COLORS.text, textAlign: 'center', marginBottom: 12 }}>
          Camera Access Needed
        </Text>
        <Text style={{ fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 28 }}>
          StudyAI needs camera access to photograph your questions for AI explanations.
        </Text>
        <AnimatedPressable
          onPress={requestPermission}
          style={{ backgroundColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 }}
        >
          <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 16 }}>Allow Camera Access</Text>
        </AnimatedPressable>
        <AnimatedPressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 15 }}>Go back</Text>
        </AnimatedPressable>
      </View>
    );
  }

  if (photo) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <Image source={{ uri: photo }} style={{ flex: 1 }} contentFit="contain" />

        {/* Overlay controls */}
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(10,15,30,0.95)', paddingTop: 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 20, gap: 16 }}>
          {/* Level Selector */}
          <View>
            <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: 10, textAlign: 'center' }}>
              Explanation level
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AnimatedPressable
                onPress={() => setLevel('simple')}
                style={{
                  flex: 1,
                  backgroundColor: level === 'simple' ? COLORS.primaryMuted : COLORS.surface,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: 'center',
                  borderWidth: 1.5,
                  borderColor: level === 'simple' ? COLORS.primary : COLORS.border,
                }}
              >
                <Text style={{ fontSize: 20, marginBottom: 4 }}>🧒</Text>
                <Text style={{ color: level === 'simple' ? COLORS.primary : COLORS.text, fontWeight: '600', fontSize: 14 }}>Simple</Text>
                <Text style={{ color: COLORS.textTertiary, fontSize: 11, marginTop: 2 }}>Easy to understand</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => setLevel('advanced')}
                style={{
                  flex: 1,
                  backgroundColor: level === 'advanced' ? COLORS.accentMuted : COLORS.surface,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: 'center',
                  borderWidth: 1.5,
                  borderColor: level === 'advanced' ? COLORS.accent : COLORS.border,
                }}
              >
                <Text style={{ fontSize: 20, marginBottom: 4 }}>🎓</Text>
                <Text style={{ color: level === 'advanced' ? COLORS.accent : COLORS.text, fontWeight: '600', fontSize: 14 }}>Advanced</Text>
                <Text style={{ color: COLORS.textTertiary, fontSize: 11, marginTop: 2 }}>KAIST level</Text>
              </AnimatedPressable>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AnimatedPressable
              onPress={() => setPhoto(null)}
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
              <RotateCcw size={20} color={COLORS.text} />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={handleExplain}
              disabled={uploading}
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
              {uploading ? (
                <>
                  <ActivityIndicator color={COLORS.background} size="small" />
                  <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Analyzing...</Text>
                </>
              ) : (
                <>
                  <Zap size={18} color={COLORS.background} />
                  <Text style={{ color: COLORS.background, fontWeight: '700', fontSize: 15 }}>Explain This</Text>
                </>
              )}
            </AnimatedPressable>
          </View>
        </View>

        {/* Close button */}
        <AnimatedPressable
          onPress={() => router.back()}
          style={{
            position: 'absolute',
            top: insets.top + 12,
            right: 16,
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: 'rgba(0,0,0,0.6)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={20} color="#fff" />
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />

      {/* Top bar */}
      <View style={{ position: 'absolute', top: insets.top + 12, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <AnimatedPressable
          onPress={() => router.back()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
        >
          <X size={20} color="#fff" />
        </AnimatedPressable>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Ask a Question</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Instruction */}
      <View style={{ position: 'absolute', top: insets.top + 70, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: '#fff', fontSize: 14 }}>Point camera at your question</Text>
        </View>
      </View>

      {/* Shutter */}
      <View style={{ position: 'absolute', bottom: insets.bottom + 40, left: 0, right: 0, alignItems: 'center' }}>
        <AnimatedPressable
          onPress={handleCapture}
          scaleValue={0.93}
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: '#fff',
            borderWidth: 4,
            borderColor: 'rgba(255,255,255,0.5)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', borderWidth: 2, borderColor: '#ddd' }} />
        </AnimatedPressable>
      </View>
    </View>
  );
}
