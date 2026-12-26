import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { InvoiceItem } from '../../components/InvoiceItem';
import { Empty, ErrorBox, Header, Loading } from '../../components/ui';
import { can, money, type InvoiceRow } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

const TABS = [
  ['', 'All'],
  ['overdue', 'Overdue'],
  ['sent', 'Sent'],
  ['draft', 'Drafts'],
  ['paid', 'Paid'],
];

export default function Invoices() {
  const p = useLocalSearchParams<{ status?: string }>();
  const { me } = useSession();
  const [status, setStatus] = useState(p.status ?? '');
  useEffect(() => {
    if (p.status !== undefined) setStatus(p.status);
  }, [p.status]);
  const { data, error, loading, reload } = useCompanyApi<{ invoices: InvoiceRow[] }>(
    `/api/invoices${status ? `?status=${status}` : ''}`,
  );
  const rows = data?.invoices ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Invoices"
        subtitle={data ? `${rows.length} · ${money(rows.reduce((s, r) => s + r.total, 0))}` : undefined}
        right={
          can(me?.role, 'member') ? (
            <Pressable
              accessibilityLabel="New invoice"
              onPress={() => router.push('/invoice/new')}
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
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, gap: 8, paddingBottom: 10 }}
        >
          {TABS.map(([id, label]) => (
            <Pressable
              key={id}
              onPress={() => setStatus(id)}
              style={{
                paddingHorizontal: 14,
                height: 34,
                borderRadius: 999,
                justifyContent: 'center',
                backgroundColor: status === id ? colors.ink : colors.surface,
                borderWidth: 1,
                borderColor: status === id ? colors.ink : colors.border,
              }}
            >
              <Text style={{ color: status === id ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>
                {label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => reload()} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => String(r.id)}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
          style={{
            marginHorizontal: 18,
            marginBottom: 12,
            backgroundColor: colors.surface,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
          renderItem={({ item, index }) => <InvoiceItem index={index} r={item} last={index === rows.length - 1} />}
          ListEmptyComponent={
            <Empty
              icon="document-text-outline"
              title={status === 'overdue' ? 'Nothing overdue' : 'No invoices here'}
              body={status === 'overdue' ? 'Every invoice is paid on time.' : 'Create an invoice to bill a customer.'}
            />
          }
        />
      )}
    </View>
  );
}
