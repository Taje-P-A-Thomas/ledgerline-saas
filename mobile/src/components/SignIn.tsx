import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Button, Card, Field, styles as ui } from './ui';

export const DEMOS = [
  { role: 'owner', name: 'Alicia Brown', what: 'Owner. Billing, team and everything else.', icon: 'ribbon' as const },
  {
    role: 'admin',
    name: 'Tasha Green',
    what: 'Admin. Runs the team and books, not billing.',
    icon: 'shield-checkmark' as const,
  },
  { role: 'member', name: 'Andre Lewis', what: 'Member. Creates invoices and expenses.', icon: 'person' as const },
  { role: 'viewer', name: 'Grace Clarke', what: 'Viewer. The accountant: looks, never changes.', icon: 'eye' as const },
  { role: 'other', name: 'Kemar Reid', what: 'Owner of Kingston Fix-It, another company.', icon: 'construct' as const },
  {
    role: 'ops',
    name: 'Jordan Ellis',
    what: 'Runs Ledgerline. Read-only console of every company.',
    icon: 'speedometer' as const,
  },
];

export function DemoList({ current }: { current?: string }) {
  const { demo, say } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (role: string) => {
    setBusy(role);
    try {
      await demo(role);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      {DEMOS.map((d) => (
        <Pressable key={d.role} onPress={() => go(d.role)} disabled={!!busy}>
          <Card
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderColor: current === d.name ? colors.accent : colors.border,
            }}
          >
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
              <Ionicons name={d.icon} size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', color: colors.text }}>{d.name}</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>{d.what}</Text>
            </View>
            {busy === d.role ? (
              <Text style={{ color: colors.accent, fontWeight: '700' }}>...</Text>
            ) : current === d.name ? (
              <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </Card>
        </Pressable>
      ))}
    </View>
  );
}

export function SignInScreen() {
  const { login, say } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12 }}>
        <Text style={ui.h2}>Sign in</Text>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@company.com"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Your password"
        />
        <Button
          title="Sign in"
          busy={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await login(email, password);
            } catch (e) {
              say((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
        <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
          New company? Sign up on the Ledgerline website.
        </Text>
      </Card>
      <Text style={ui.h2}>Or try a demo account</Text>
      <DemoList />
      <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
        Sample companies with made-up data. No real money moves.
      </Text>
    </View>
  );
}
