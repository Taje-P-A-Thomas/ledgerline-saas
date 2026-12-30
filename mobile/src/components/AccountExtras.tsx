import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Share, Text, View } from 'react-native';
import { API_URL, api, apiText } from '../lib/api';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Button, Card, CompanyMark, styles as ui } from './ui';

/** Team invitations waiting for the signed-in person, each with Join and Decline. */
export function InviteList() {
  const { me, refresh, bump, say } = useSession();
  const [busy, setBusy] = useState(0);
  if (!me?.invites?.length) return null;
  const answer = async (companyId: number, name: string, accept: boolean) => {
    setBusy(companyId);
    try {
      await api('/api/invites', { body: { companyId, accept } });
      await refresh();
      bump();
      say(accept ? `You joined ${name}` : 'Invitation declined');
      if (accept) router.navigate('/');
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(0);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={ui.h2}>Invitations</Text>
      {me.invites.map((inv) => (
        <Card key={inv.company_id} style={{ gap: 12, borderColor: colors.amber }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <CompanyMark name={inv.name} color={inv.color} size={38} />
            <Text style={{ flex: 1, color: colors.text, lineHeight: 20 }}>
              <Text style={{ fontWeight: '800' }}>{inv.name}</Text> invited you to join as{' '}
              {inv.role === 'admin' ? 'an admin' : `a ${inv.role}`}.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Decline"
              kind="ghost"
              disabled={!!busy}
              onPress={() => answer(inv.company_id, inv.name, false)}
              style={{ flex: 1 }}
            />
            <Button
              title="Join the team"
              busy={busy === inv.company_id}
              disabled={!!busy}
              onPress={() => answer(inv.company_id, inv.name, true)}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

const TABLES = [
  { id: 'invoices', label: 'Invoices' },
  { id: 'customers', label: 'Customers' },
  { id: 'expenses', label: 'Expenses' },
] as const;

/** Share one table of the company's data as CSV, or open the full download on the web. */
export function DataExport() {
  const { me, say } = useSession();
  const [busy, setBusy] = useState('');
  if (!me?.company) return null;
  const share = async (table: string, label: string) => {
    setBusy(table);
    try {
      const csv = await apiText(`/api/export?table=${table}`);
      await Share.share({ title: `${me.company!.name} ${label.toLowerCase()} (CSV)`, message: csv });
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={ui.h2}>Your data</Text>
      <Card style={{ gap: 10 }}>
        <Text style={{ color: colors.textDim, lineHeight: 20 }}>
          Share {me.company.name}&apos;s records as CSV, ready for a spreadsheet. Each export is written to the activity
          log.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TABLES.map((t) => (
            <Button
              key={t.id}
              title={t.label}
              kind="ghost"
              icon="share-outline"
              busy={busy === t.id}
              disabled={!!busy}
              onPress={() => share(t.id, t.label)}
              style={{ flexGrow: 1 }}
            />
          ))}
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(`${API_URL}/app/data`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
        >
          <Ionicons name="download-outline" size={16} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '700' }}>Everything as one file, on the web</Text>
        </Pressable>
      </Card>
    </View>
  );
}

/** A way into the platform console for the people who run Ledgerline. */
export function PlatformLink() {
  const { me } = useSession();
  if (!me?.platform) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/platform')}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 7,
            backgroundColor: colors.surface2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="speedometer" size={20} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', color: colors.text }}>Platform console</Text>
          <Text style={{ color: colors.textDim, fontSize: 13 }}>Every company, plan and billing health</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
    </Pressable>
  );
}
