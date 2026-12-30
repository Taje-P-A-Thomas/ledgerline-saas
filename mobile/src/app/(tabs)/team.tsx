import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorBox,
  Field,
  Header,
  Loading,
  StatusBadge,
  styles as ui,
} from '../../components/ui';
import { api } from '../../lib/api';
import { ago, can, type Role } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Member = {
  id: number;
  name: string;
  email: string;
  color: string;
  role: Role;
  status: string;
  title: string;
  created_at: string;
};

export default function Team() {
  const { me, say } = useSession();
  const { data, error, loading, reload } = useCompanyApi<{ members: Member[]; seats: { used: number; limit: number } }>(
    '/api/team',
  );
  const [inviting, setInviting] = useState(false);
  const [f, setF] = useState({ name: '', email: '', role: 'member' as Role });
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const admin = can(me?.role, 'admin');
  const full = data.seats.used >= data.seats.limit;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      say(done);
      setOpen(null);
      reload(true);
      return true;
    } catch (e) {
      say((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const roles: Role[] = me?.role === 'owner' ? ['admin', 'member', 'viewer'] : ['member', 'viewer'];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Team" subtitle={`${data.seats.used} of ${data.seats.limit} seats on ${me?.plan?.name}`} />
      <ScrollView
        contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 12, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden' }}>
          <View
            style={{
              height: 8,
              width: `${Math.min(100, (data.seats.used / data.seats.limit) * 100)}%`,
              backgroundColor: full ? colors.amber : colors.accent,
            }}
          />
        </View>
        {admin ? (
          inviting ? (
            <Card style={{ gap: 10 }}>
              <Text style={ui.h2}>Invite someone</Text>
              <Field label="Name" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
              <Field
                label="Email"
                value={f.email}
                onChangeText={(email) => setF({ ...f, email })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {roles.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setF({ ...f, role: r })}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: 7,
                      alignItems: 'center',
                      borderWidth: 2,
                      borderColor: f.role === r ? colors.accent : colors.border,
                      backgroundColor: f.role === r ? colors.accentSoft : colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: '700',
                        color: f.role === r ? colors.accentDark : colors.text,
                        textTransform: 'capitalize',
                      }}
                    >
                      {r}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Cancel" kind="ghost" onPress={() => setInviting(false)} style={{ flex: 1 }} />
                <Button
                  title="Send invite"
                  busy={busy}
                  onPress={async () => {
                    if (await run(() => api('/api/team', { body: f }), `Invited ${f.name || f.email}`)) {
                      setInviting(false);
                      setF({ name: '', email: '', role: 'member' });
                    }
                  }}
                  style={{ flex: 2 }}
                />
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
                No email is sent in this concept: they join by signing up with this email, or accept in the app if they
                already have an account.
              </Text>
            </Card>
          ) : (
            <Button
              title={full ? 'All seats are used' : 'Invite someone'}
              icon="person-add"
              onPress={() => setInviting(true)}
              disabled={full}
            />
          )
        ) : null}
        {full && admin ? (
          <Text style={{ color: colors.amber, fontSize: 13 }}>Upgrade the plan to add more people.</Text>
        ) : null}

        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {data.members.map((m, i) => {
            const editable =
              admin && m.role !== 'owner' && m.id !== me?.user.id && (me?.role === 'owner' || m.role !== 'admin');
            return (
              <View
                key={m.id}
                style={{ borderBottomWidth: i === data.members.length - 1 ? 0 : 1, borderBottomColor: colors.border }}
              >
                <Pressable
                  disabled={!editable}
                  onPress={() => setOpen(open === m.id ? null : m.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}
                >
                  <Avatar name={m.name} color={m.color} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: colors.text }} numberOfLines={1}>
                      {m.name}
                      {m.id === me?.user.id ? ' (you)' : ''}
                    </Text>
                    <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                      {m.status === 'invited' ? `Invited ${ago(m.created_at)}` : m.title || m.email}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <StatusBadge status={m.role} />
                    {m.status === 'invited' ? <Badge label="Invited" tone="amber" /> : null}
                  </View>
                </Pressable>
                {open === m.id ? (
                  <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {roles.map((r) => (
                        <Pressable
                          key={r}
                          disabled={busy || r === m.role}
                          onPress={() =>
                            run(
                              () => api(`/api/team/${m.id}`, { method: 'PATCH', body: { role: r } }),
                              `${m.name} is now ${r === 'admin' ? 'an' : 'a'} ${r}`,
                            )
                          }
                          style={{
                            flex: 1,
                            paddingVertical: 9,
                            borderRadius: 6,
                            alignItems: 'center',
                            backgroundColor: r === m.role ? colors.accent : colors.surface2,
                          }}
                        >
                          <Text
                            style={{
                              fontWeight: '700',
                              color: r === m.role ? '#fff' : colors.text,
                              textTransform: 'capitalize',
                            }}
                          >
                            {r}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Button
                      title={`Remove ${m.name.split(' ')[0]}`}
                      kind="danger"
                      onPress={() => run(() => api(`/api/team/${m.id}`, { method: 'DELETE' }), `${m.name} was removed`)}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
        {admin ? (
          <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
            Tap a person to change their role.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
