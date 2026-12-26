import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InvoiceItem } from '../../components/InvoiceItem';
import { Card, CompanyMark, ErrorBox, Loading, styles as ui } from '../../components/ui';
import { can, money, short, type InvoiceRow } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Dash = {
  kpis: {
    revenue: number;
    outstanding: number;
    open_count: number;
    overdue: number;
    overdue_count: number;
    spent: number;
    profit: number;
  };
  months: { month: string; revenue: number; expenses: number }[];
  recent: InvoiceRow[];
  top: { id: number; name: string; paid: number }[];
  counts: { customers: number; invoices: number; expenses: number; team: number };
};

export default function Home() {
  const insets = useSafeAreaInsets();
  const { me } = useSession();
  const { data, error, loading, reload } = useCompanyApi<Dash>('/api/dashboard');
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const k = data.kpis;
  const max = Math.max(1, ...data.months.map((m) => Math.max(m.revenue, m.expenses)));
  const c = me!.company!;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
    >
      <LinearGradient
        colors={['#312E81', '#4F46E5']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 20,
          paddingBottom: 22,
          borderBottomLeftRadius: 14,
          borderBottomRightRadius: 14,
        }}
      >
        <Pressable
          onPress={() => router.push('/account')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <CompanyMark name={c.name} color={c.color} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }} numberOfLines={1}>
              {c.name}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>
              {me!.plan?.name} plan · {me!.role ? me!.role[0].toUpperCase() + me!.role.slice(1) : ''}
            </Text>
          </View>
          <Ionicons name="swap-horizontal" size={20} color="rgba(255,255,255,0.85)" />
        </Pressable>
        <Text style={{ color: 'rgba(255,255,255,0.8)', marginTop: 20, fontSize: 14 }}>Paid this month</Text>
        <Text style={{ color: '#fff', fontSize: 34, fontWeight: '900', letterSpacing: -0.8 }}>{money(k.revenue)}</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {[
            ['Owed to you', money(k.outstanding)],
            ['Spent', money(k.spent)],
          ].map(([l, v]) => (
            <View key={l} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 8, padding: 12 }}>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{l}</Text>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }} numberOfLines={1} adjustsFontSizeToFit>
                {v}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      <View style={{ padding: 18, gap: 14 }}>
        {k.overdue_count ? (
          <Pressable
            onPress={() => router.push({ pathname: '/invoices', params: { status: 'overdue' } })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: colors.dangerSoft,
              borderRadius: 8,
              padding: 14,
            }}
          >
            <Ionicons name="alert-circle" size={20} color={colors.danger} />
            <Text style={{ flex: 1, color: colors.danger, fontWeight: '700' }}>
              {k.overdue_count} overdue, {money(k.overdue)} in total
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.danger} />
          </Pressable>
        ) : null}

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={ui.h2}>Money in and out</Text>
            <Text style={{ color: k.profit < 0 ? colors.danger : colors.green, fontWeight: '800' }}>
              {short(k.profit)} this month
            </Text>
          </View>
          <View style={{ flexDirection: 'row', height: 150, alignItems: 'flex-end', gap: 8 }}>
            {data.months.map((m, i) => (
              <View key={m.month} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', gap: 6 }}>
                <View
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3 }}
                >
                  <View
                    style={{
                      width: '42%',
                      height: `${(m.revenue / max) * 100}%`,
                      backgroundColor: i === data.months.length - 1 ? '#818CF8' : colors.accent,
                      borderTopLeftRadius: 5,
                      borderTopRightRadius: 5,
                    }}
                  />
                  <View
                    style={{
                      width: '42%',
                      height: `${(m.expenses / max) * 100}%`,
                      backgroundColor: '#CBD5E1',
                      borderTopLeftRadius: 5,
                      borderTopRightRadius: 5,
                    }}
                  />
                </View>
                <Text style={{ textAlign: 'center', fontSize: 11, color: colors.textDim, fontWeight: '600' }}>
                  {m.month}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Legend color={colors.accent} label="Paid in" />
            <Legend color="#CBD5E1" label="Spent" />
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Quick icon="people" label={`${data.counts.customers} customers`} onPress={() => router.push('/customers')} />
          <Quick icon="receipt" label={`${data.counts.expenses} expenses`} onPress={() => router.push('/expenses')} />
          {can(me!.role, 'member') ? (
            <Quick icon="add-circle" label="New invoice" onPress={() => router.push('/invoice/new')} accent />
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
          <Text style={ui.h2}>Latest invoices</Text>
          <Pressable
            style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}
            onPress={() => router.push('/invoices')}
          >
            <Text style={{ color: colors.accent, fontWeight: '700' }}>See all</Text>
          </Pressable>
        </View>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {data.recent.length === 0 ? (
            <Text style={{ padding: 16, color: colors.textDim }}>No invoices yet.</Text>
          ) : (
            data.recent.map((r, i) => <InvoiceItem index={i} key={r.id} r={r} last={i === data.recent.length - 1} />)
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ color: colors.textDim, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function Quick({
  icon,
  label,
  onPress,
  accent,
}:
  | { icon: 'people'; label: string; onPress: () => void; accent?: boolean }
  | { icon: 'receipt' | 'add-circle'; label: string; onPress: () => void; accent?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: accent ? colors.accent : colors.surface,
        borderRadius: 9,
        padding: 12,
        gap: 6,
        borderWidth: accent ? 0 : 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={20} color={accent ? '#fff' : colors.accent} />
      <Text style={{ fontWeight: '700', color: accent ? '#fff' : colors.text, fontSize: 13 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
