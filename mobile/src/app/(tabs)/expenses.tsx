import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { Card, Empty, ErrorBox, Header, Loading } from '../../components/ui';
import { can, date, EXPENSE_COLORS, money } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Expense = { id: number; category: string; vendor: string; amount: number; spent_on: string };

export default function Expenses() {
  const { me } = useSession();
  const { data, error, loading, reload } = useCompanyApi<{
    expenses: Expense[];
    byCategory: { category: string; amount: number }[];
    reports: boolean;
  }>('/api/expenses');
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const total = data.byCategory.reduce((s, c) => s + c.amount, 0);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Expenses"
        subtitle="What the business spends"
        right={
          can(me?.role, 'member') ? (
            <Pressable
              accessibilityLabel="Record expense"
              onPress={() => router.push('/expense/new')}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </Pressable>
          ) : undefined
        }
      />
      <FlatList
        focusable
        accessibilityLabel="Expenses"
        data={data.expenses}
        keyExtractor={(x) => String(x.id)}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}
        ListHeaderComponent={
          <Card style={{ marginBottom: 14, gap: 10 }}>
            <Text style={{ color: colors.textDim, fontWeight: '600' }}>Last 90 days</Text>
            {data.reports ? (
              <>
                <Text style={{ fontSize: 26, fontWeight: '900', color: colors.text }}>{money(total)}</Text>
                <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' }}>
                  {data.byCategory.map((c) => (
                    <View
                      key={c.category}
                      style={{ width: `${(c.amount / total) * 100}%`, backgroundColor: EXPENSE_COLORS[c.category] }}
                    />
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {data.byCategory.map((c) => (
                    <View key={c.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <View
                        style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: EXPENSE_COLORS[c.category] }}
                      />
                      <Text style={{ fontSize: 12, color: colors.textDim }}>
                        {c.category} {Math.round((c.amount / total) * 100)}%
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <View
                style={{
                  flexDirection: 'row',
                  gap: 8,
                  alignItems: 'center',
                  backgroundColor: colors.amberSoft,
                  padding: 12,
                  borderRadius: 7,
                }}
              >
                <Ionicons name="lock-closed" size={16} color={colors.amber} />
                <Text style={{ color: colors.amber, flex: 1, fontWeight: '600' }}>
                  Expense reports come with the Growth plan.
                </Text>
              </View>
            )}
          </Card>
        }
        renderItem={({ item: x }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 7,
                backgroundColor: EXPENSE_COLORS[x.category] + '22',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: EXPENSE_COLORS[x.category] }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.text }} numberOfLines={1}>
                {x.vendor}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>
                {x.category} · {date(x.spent_on)}
              </Text>
            </View>
            <Text style={{ fontWeight: '800', color: colors.text }}>{money(x.amount)}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Empty
            icon="receipt-outline"
            title="No expenses yet"
            body="Record rent, supplies and bills to see where the money goes."
          />
        }
      />
    </View>
  );
}
