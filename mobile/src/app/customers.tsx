import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Avatar, Button, Card, Empty, ErrorBox, Field, Header, Loading } from '../components/ui';
import { api } from '../lib/api';
import { can, money } from '../lib/data';
import { useCompanyApi } from '../lib/hooks';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';

type Customer = {
  id: number;
  name: string;
  email: string;
  phone: string;
  invoices: number;
  paid: number;
  owing: number;
};

export default function Customers() {
  const { me, say } = useSession();
  const { data, error, loading, reload } = useCompanyApi<{ customers: Customer[] }>('/api/customers');
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', email: '', phone: '' });
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const save = async () => {
    try {
      await api('/api/customers', { body: f });
      say(`${f.name} added`);
      setAdding(false);
      setF({ name: '', email: '', phone: '' });
      reload(true);
    } catch (e) {
      say((e as Error).message);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header back title="Customers" subtitle={`${data.customers.length} customers`} />
      <FlatList
        data={data.customers}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 30, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          can(me?.role, 'member') ? (
            adding ? (
              <Card style={{ gap: 10, marginBottom: 6 }}>
                <Field label="Name" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
                <Field
                  label="Email"
                  value={f.email}
                  onChangeText={(email) => setF({ ...f, email })}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <Field
                  label="Phone"
                  value={f.phone}
                  onChangeText={(phone) => setF({ ...f, phone })}
                  keyboardType="phone-pad"
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button title="Cancel" kind="ghost" onPress={() => setAdding(false)} style={{ flex: 1 }} />
                  <Button title="Save" onPress={save} style={{ flex: 2 }} />
                </View>
              </Card>
            ) : (
              <Button
                title="Add customer"
                icon="person-add"
                onPress={() => setAdding(true)}
                style={{ marginBottom: 6 }}
              />
            )
          ) : undefined
        }
        renderItem={({ item: c }) => (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
            <Avatar name={c.name} color={colors.accent} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.text }} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                {c.invoices} invoices · {money(c.paid)} paid
              </Text>
            </View>
            {c.owing ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.amber, fontWeight: '800' }}>{money(c.owing)}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>owing</Text>
              </View>
            ) : null}
          </Card>
        )}
        ListEmptyComponent={
          <Empty icon="people-outline" title="No customers yet" body="Add the people and businesses you bill." />
        }
      />
    </View>
  );
}
