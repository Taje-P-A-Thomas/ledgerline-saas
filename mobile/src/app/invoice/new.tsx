import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Card, Field, Header, Loading, styles as ui } from '../../components/ui';
import { api } from '../../lib/api';
import { money } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Line = { desc: string; qty: string; price: string };

export default function NewInvoice() {
  const { say, bump } = useSession();
  const { data } = useCompanyApi<{ customers: { id: number; name: string }[] }>('/api/customers');
  const [customer, setCustomer] = useState<number | 'new' | null>(null);
  const [newName, setNewName] = useState('');
  const [lines, setLines] = useState<Line[]>([{ desc: '', qty: '1', price: '' }]);
  const [due, setDue] = useState(14);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data?.customers.length && customer === null) setCustomer(data.customers[0].id);
  }, [data, customer]);
  if (!data) return <Loading />;
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const setLine = (i: number, k: keyof Line, v: string) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const save = async (send: boolean) => {
    setBusy(true);
    try {
      let cid = customer as number;
      if (customer === 'new') cid = (await api<{ id: number }>('/api/customers', { body: { name: newName } })).id;
      const { id } = await api<{ id: number }>('/api/invoices', {
        body: {
          customerId: cid,
          dueInDays: due,
          send,
          items: lines.map((l) => ({ desc: l.desc, qty: Number(l.qty), price: Number(l.price) })),
        },
      });
      say(send ? 'Invoice created and sent' : 'Draft saved');
      bump();
      router.replace(`/invoice/${id}`);
    } catch (e) {
      say((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header back title="New invoice" />
      <ScrollView
        contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 8 }}>
          <Text style={ui.h2}>Customer</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {data.customers.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCustomer(c.id)}
                style={{
                  paddingHorizontal: 14,
                  height: 38,
                  borderRadius: 999,
                  justifyContent: 'center',
                  backgroundColor: customer === c.id ? colors.accent : colors.surface,
                  borderWidth: 1,
                  borderColor: customer === c.id ? colors.accent : colors.border,
                }}
              >
                <Text style={{ color: customer === c.id ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setCustomer('new')}
              style={{
                paddingHorizontal: 14,
                height: 38,
                borderRadius: 999,
                justifyContent: 'center',
                backgroundColor: customer === 'new' ? colors.accent : colors.accentSoft,
              }}
            >
              <Text style={{ color: customer === 'new' ? '#fff' : colors.accentDark, fontWeight: '700', fontSize: 13 }}>
                + New
              </Text>
            </Pressable>
          </ScrollView>
          {customer === 'new' ? (
            <Field placeholder="New customer's name" value={newName} onChangeText={setNewName} />
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={ui.h2}>Items</Text>
          {lines.map((l, i) => (
            <Card key={i} style={{ gap: 8, padding: 12 }}>
              <TextInput
                placeholder="What you did or sold"
                placeholderTextColor={colors.textMuted}
                value={l.desc}
                onChangeText={(v) => setLine(i, 'desc', v)}
                style={{ fontSize: 15, color: colors.text, fontWeight: '600', minHeight: 32 }}
                accessibilityLabel="Description"
              />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={{ color: colors.textDim }}>Qty</Text>
                <TextInput
                  value={l.qty}
                  onChangeText={(v) => setLine(i, 'qty', v.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  style={{
                    width: 50,
                    height: 38,
                    borderRadius: 6,
                    backgroundColor: colors.surface2,
                    textAlign: 'center',
                    color: colors.text,
                  }}
                  accessibilityLabel="Quantity"
                />
                <Text style={{ color: colors.textDim, marginLeft: 6 }}>J$</Text>
                <TextInput
                  value={l.price}
                  onChangeText={(v) => setLine(i, 'price', v.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="Price"
                  placeholderTextColor={colors.textMuted}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 6,
                    backgroundColor: colors.surface2,
                    paddingHorizontal: 10,
                    color: colors.text,
                  }}
                  accessibilityLabel="Price"
                />
                {lines.length > 1 ? (
                  <Pressable accessibilityLabel="Remove line" onPress={() => setLines(lines.filter((_, j) => j !== i))}>
                    <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            </Card>
          ))}
          <Pressable
            style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}
            onPress={() => setLines([...lines, { desc: '', qty: '1', price: '' }])}
          >
            <Text style={{ color: colors.accent, fontWeight: '700' }}>+ Add a line</Text>
          </Pressable>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={ui.h2}>Payment due</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              [0, 'On receipt'],
              [7, '7 days'],
              [14, '14 days'],
              [30, '30 days'],
            ].map(([d, label]) => (
              <Pressable
                key={d}
                onPress={() => setDue(d as number)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 7,
                  alignItems: 'center',
                  borderWidth: 2,
                  borderColor: due === d ? colors.accent : colors.border,
                  backgroundColor: due === d ? colors.accentSoft : colors.surface,
                }}
              >
                <Text style={{ fontWeight: '700', fontSize: 12, color: due === d ? colors.accentDark : colors.text }}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.textDim, fontWeight: '700' }}>Total</Text>
          <Text style={{ fontSize: 24, fontWeight: '900', color: colors.text }}>{money(total)}</Text>
        </Card>
        <Button title="Create and send" icon="paper-plane" onPress={() => save(true)} busy={busy} />
        <Button title="Save as draft" kind="ghost" onPress={() => save(false)} disabled={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
