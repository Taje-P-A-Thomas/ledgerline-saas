import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  Card,
  CompanyMark,
  ErrorBox,
  Header,
  Loading,
  Row,
  StatusBadge,
  styles as ui,
} from '../../components/ui';
import { api } from '../../lib/api';
import { can, date, money } from '../../lib/data';
import { useCompanyApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Invoice = {
  id: number;
  label: string;
  status: string;
  total: number;
  issued_on: string;
  due_on: string;
  paid_on: string | null;
  customer_name: string;
  customer_email: string;
  created_by_name: string | null;
  items: { desc: string; qty: number; price: number }[];
};

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, say, bump } = useSession();
  const { data, error, loading, reload, setData } = useCompanyApi<{ invoice: Invoice }>(`/api/invoices/${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const inv = data.invoice;
  const edit = can(me?.role, 'member');
  const act = async (action: string, done: string) => {
    setBusy(action);
    try {
      const r = await api<{ invoice: Invoice | null }>(`/api/invoices/${inv.id}`, { body: { action } });
      say(done);
      bump();
      if (!r.invoice) router.back();
      else setData({ invoice: r.invoice });
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const c = me!.company!;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header back title={inv.label} subtitle={inv.customer_name} right={<StatusBadge status={inv.status} />} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 14, paddingBottom: 40 }}>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <CompanyMark name={c.name} color={c.color} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', color: colors.text }}>{c.name}</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>{c.city}, Jamaica</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Meta label="Billed to" value={inv.customer_name} />
            <Meta label="Issued" value={date(inv.issued_on)} />
            <Meta
              label={inv.paid_on ? 'Paid' : 'Due'}
              value={date(inv.paid_on || inv.due_on)}
              tone={inv.status === 'overdue' ? colors.danger : undefined}
            />
          </View>
          <View style={{ height: 1, backgroundColor: colors.border }} />
          {inv.items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>{it.desc}</Text>
                <Text style={{ color: colors.textDim, fontSize: 13 }}>
                  {it.qty} × {money(it.price)}
                </Text>
              </View>
              <Text style={{ fontWeight: '700', color: colors.text }}>{money(it.qty * it.price)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <Row label="Total" value={money(inv.total)} strong />
        </Card>
        {edit && inv.status === 'draft' ? (
          <Button
            title="Send to customer"
            icon="paper-plane"
            onPress={() => act('send', 'Invoice sent')}
            busy={busy === 'send'}
          />
        ) : null}
        {edit && (inv.status === 'sent' || inv.status === 'overdue') ? (
          <Button
            title="Mark as paid"
            icon="checkmark-circle"
            onPress={() => act('paid', 'Marked as paid')}
            busy={busy === 'paid'}
          />
        ) : null}
        {edit && inv.status === 'draft' ? (
          <Button
            title="Delete draft"
            kind="danger"
            onPress={() => act('delete', 'Draft deleted')}
            busy={busy === 'delete'}
          />
        ) : null}
        {!edit ? (
          <Text style={{ color: colors.textDim, textAlign: 'center' }}>Viewers can look but not change anything.</Text>
        ) : null}
        {inv.created_by_name ? (
          <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
            Created by {inv.created_by_name}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Meta({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={[ui.label, { fontSize: 11, textTransform: 'uppercase' }]}>{label}</Text>
      <Text style={{ fontWeight: '700', color: tone ?? colors.text, fontSize: 14 }} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}
