import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { DataExport, InviteList, PlatformLink } from '../../components/AccountExtras';
import { DemoList } from '../../components/SignIn';
import { Avatar, Badge, Button, Card, CompanyMark, Header, StatusBadge, styles as ui } from '../../components/ui';
import { API_URL } from '../../lib/api';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

export default function Account() {
  const { me, switchCompany, logout, say } = useSession();
  const [busy, setBusy] = useState<number | null>(null);
  if (!me) return null;
  const go = async (id: number) => {
    setBusy(id);
    try {
      await switchCompany(id);
      say('Switched company');
      router.navigate('/');
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Account" />
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 16, paddingBottom: 40 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={me.user.name} color={me.user.color} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: colors.text }}>{me.user.name}</Text>
            <Text style={{ color: colors.textDim }}>{me.user.email}</Text>
          </View>
        </Card>

        <InviteList />
        <PlatformLink />

        <View style={{ gap: 10 }}>
          <Text style={ui.h2}>Your companies</Text>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {me.companies.map((c, i) => (
              <Pressable
                key={c.id}
                onPress={() => c.id !== me.company?.id && go(c.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderBottomWidth: i === me.companies.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <CompanyMark name={c.name} color={c.color} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800', color: colors.text }}>{c.name}</Text>
                  <Text style={{ color: colors.textDim, fontSize: 13, textTransform: 'capitalize' }}>
                    {c.plan} plan
                  </Text>
                </View>
                {busy === c.id ? (
                  <Text style={{ color: colors.accent }}>...</Text>
                ) : c.id === me.company?.id ? (
                  <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
                ) : (
                  <StatusBadge status={c.role} />
                )}
              </Pressable>
            ))}
          </Card>
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            Each company's data is kept separate. Switching shows only that company's records.
          </Text>
        </View>

        <Pressable onPress={() => router.push('/billing')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 7,
                backgroundColor: colors.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="card" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', color: colors.text }}>Plan and billing</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>
                {me.plan?.name} plan · {me.plan?.seats} seats
              </Text>
            </View>
            {me.role === 'owner' ? null : <Badge label="Owner only" tone="gray" />}
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        </Pressable>

        <DataExport />

        <View style={{ gap: 10 }}>
          <Text style={ui.h2}>Switch demo account</Text>
          <DemoList current={me.user.name} />
        </View>

        <Button title="Sign out" kind="ghost" icon="log-out-outline" onPress={logout} />
        <Card style={{ gap: 8 }}>
          <Text style={ui.h2}>About Ledgerline</Text>
          <Text style={{ color: colors.textDim, lineHeight: 20 }}>
            A portfolio concept of a small-business dashboard. Designed and Developed by Tajé Pierre André Thomas. The
            companies, people and figures are made up, and plan charges go to demo cards only.
          </Text>
          <Pressable
            onPress={() => Linking.openURL(API_URL)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 32 }}
          >
            <Ionicons name="globe-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '700' }}>Open Ledgerline on the web</Text>
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}
