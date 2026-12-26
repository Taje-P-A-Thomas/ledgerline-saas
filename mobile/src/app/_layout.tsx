import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInScreen } from '../components/SignIn';
import { SessionProvider, useSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Image as RNImage } from 'react-native';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Welcome() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 24, gap: 18, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: 6 }}>
        <RNImage
          source={require('../../assets/logo.png')}
          style={{ width: 56, height: 56, borderRadius: 14 }}
          accessibilityLabel="Ledgerline logo"
        />
        <Text style={{ fontSize: 30, fontWeight: '900', color: colors.text, letterSpacing: -0.6, marginTop: 10 }}>
          Ledgerline
        </Text>
        <Text style={{ fontSize: 16, color: colors.textDim }}>
          The back office for your small business, in your pocket.
        </Text>
      </View>
      <SignInScreen />
    </ScrollView>
  );
}

function Gate() {
  const { ready, me, toast } = useSession();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} />
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {me ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="invoice/[id]" />
          <Stack.Screen name="invoice/new" />
          <Stack.Screen name="expense/new" />
          <Stack.Screen name="customers" />
          <Stack.Screen name="billing" />
        </Stack>
      ) : (
        <Welcome />
      )}
      {toast ? (
        <View pointerEvents="none" style={styles.toastWrap}>
          <View style={styles.toast}>
            <Text style={styles.toastText} numberOfLines={2}>
              {toast}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 110, alignItems: 'center', paddingHorizontal: 24 },
  toast: { backgroundColor: colors.ink, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 11, maxWidth: 420 },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
