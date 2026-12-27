import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorBox, Header, Loading, styles as ui } from '../components/ui';
import { api } from '../lib/api';
import { date, money, type Plan, type PlanId } from '../lib/data';
import { useCompanyApi } from '../lib/hooks';
import { openPaypalCheckout, useOnReturnToApp, usePaypal } from '../lib/paypal';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';

type Billing = {
  plan: PlanId;
  plans: Record<PlanId, Plan>;
  cards: { brand: string; last4: string }[];
  card: { brand: string; last4: string } | null;
  renews_on: string | null;
  usage: { seats: number; seatLimit: number; invoices: number; invoiceLimit: number | null };
  history: { id: number; amount: number; note: string; created_at: string }[];
};

export default function BillingScreen() {
  const { me, refresh, say } = useSession();
  const { data, error, loading, reload, setData } = useCompanyApi<Billing>('/api/billing');
  const [confirm, setConfirm] = useState<PlanId | null>(null);
  const [busy, setBusy] = useState(false);
  const paypal = usePaypal();
  // Coming back from the PayPal test checkout in the browser: show the new plan at once.
  useOnReturnToApp(() => {
    reload(true);
    refresh();
  });
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const owner = me?.role === 'owner';
  const cur = data.plans[data.plan];
  const post = async (body: object, done: string) => {
    setBusy(true);
    try {
      setData(await api<Billing>('/api/billing', { body }));
      await refresh();
      say(done);
      setConfirm(null);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const payWithPaypal = async (plan: PlanId) => {
    setBusy(true);
    try {
      await openPaypalCheckout(plan);
      setConfirm(null);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header back title="Plan and billing" subtitle={me?.company?.name} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 14, paddingBottom: 40 }}>
        {!owner ? (
          <View
            style={{
              flexDirection: 'row',
              gap: 8,
              alignItems: 'center',
              backgroundColor: colors.surface2,
              padding: 12,
              borderRadius: 7,
            }}
          >
            <Ionicons name="lock-closed" size={16} color={colors.textDim} />
            <Text style={{ color: colors.textDim, flex: 1 }}>
              Only the company owner can change the plan or the card.
            </Text>
          </View>
        ) : null}
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ color: colors.textDim }}>Current plan</Text>
              <Text style={{ fontSize: 24, fontWeight: '900', color: colors.text }}>{cur.name}</Text>
            </View>
            <Text style={{ color: colors.textDim, textAlign: 'right' }}>
              {cur.price
                ? `${money(cur.price)}/month${data.renews_on ? `\nrenews ${date(data.renews_on)}` : ''}`
                : 'Free'}
            </Text>
          </View>
          <Meter label="Team seats" used={data.usage.seats} limit={data.usage.seatLimit} />
          <Meter label="Invoices this month" used={data.usage.invoices} limit={data.usage.invoiceLimit} />
        </Card>

        {(Object.keys(data.plans) as PlanId[]).map((id) => {
          const p = data.plans[id];
          const isCur = id === data.plan;
          return (
            <Card
              key={id}
              style={{ gap: 8, borderColor: isCur ? colors.accent : colors.border, borderWidth: isCur ? 2 : 1 }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: colors.text }}>{p.name}</Text>
                <Text style={{ fontWeight: '800', color: colors.text }}>
                  {p.price ? `${money(p.price)}/mo` : 'Free'}
                </Text>
              </View>
              {p.features.map((f) => (
                <View key={f} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Ionicons name="checkmark" size={16} color={colors.accent} />
                  <Text style={{ color: colors.textDim }}>{f}</Text>
                </View>
              ))}
              {isCur ? (
                <Text style={{ color: colors.accent, fontWeight: '800', marginTop: 4 }}>Your current plan</Text>
              ) : owner ? (
                confirm === id ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <Text style={{ color: colors.text, lineHeight: 20 }}>
                      {p.price
                        ? `${money(p.price)} is charged to ${data.card ? `${data.card.brand} ending ${data.card.last4}` : 'your card'} today and every month. Demo charge only.`
                        : `You'll be limited to ${p.seats} seats and ${p.invoices} invoices a month.`}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button title="Back" kind="ghost" onPress={() => setConfirm(null)} style={{ flex: 1 }} />
                      <Button
                        title={`Switch to ${p.name}`}
                        onPress={() => post({ plan: id }, `You're on ${p.name} now`)}
                        busy={busy}
                        style={{ flex: 2 }}
                      />
                    </View>
                    {paypal && p.price > 0 ? (
                      <>
                        <Button
                          title="Pay with PayPal (test)"
                          icon="logo-paypal"
                          kind="ghost"
                          onPress={() => payWithPaypal(id)}
                          busy={busy}
                        />
                        <Text style={{ color: colors.textDim, fontSize: 13, lineHeight: 18 }}>
                          PayPal sandbox test, no real money. Opens in your browser; this screen updates when you come
                          back. {paypal.rateText}.
                        </Text>
                      </>
                    ) : null}
                  </View>
                ) : (
                  <Button
                    title={p.price > cur.price ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                    kind={p.price > cur.price ? 'primary' : 'ghost'}
                    onPress={() => setConfirm(id)}
                    style={{ marginTop: 4 }}
                  />
                )
              ) : null}
            </Card>
          );
        })}

        <Card style={{ gap: 10 }}>
          <Text style={ui.h2}>Payment card</Text>
          {owner ? (
            data.cards.map((c) => (
              <Pressable
                key={c.last4}
                disabled={busy}
                onPress={() => post({ card: c.last4 }, `${c.brand} ending ${c.last4} is on file`)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  padding: 12,
                  borderRadius: 7,
                  borderWidth: 2,
                  borderColor: data.card?.last4 === c.last4 ? colors.accent : colors.border,
                }}
              >
                <Ionicons name="card" size={20} color={colors.accent} />
                <Text style={{ flex: 1, fontWeight: '700', color: colors.text }}>
                  {c.brand} ending {c.last4}
                </Text>
                {data.card?.last4 === c.last4 ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                ) : null}
              </Pressable>
            ))
          ) : (
            <Text style={{ color: colors.textDim }}>
              {data.card ? `${data.card.brand} ending ${data.card.last4}` : 'No card on file'}
            </Text>
          )}
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            Demo cards only. This concept never asks for real card numbers.
          </Text>
        </Card>

        {data.history.length ? (
          <Card style={{ gap: 8 }}>
            <Text style={ui.h2}>Billing history</Text>
            {data.history.slice(0, 8).map((h) => (
              <View key={h.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <Text style={{ color: colors.textDim, flex: 1 }} numberOfLines={1}>
                  {date(h.created_at)} · {h.note}
                </Text>
                <Text style={{ fontWeight: '700', color: colors.text }}>{money(h.amount)}</Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.textDim }}>{label}</Text>
        <Text style={{ fontWeight: '700', color: colors.text }}>
          {used} / {limit ?? 'unlimited'}
        </Text>
      </View>
      <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden' }}>
        <View
          style={{
            height: 7,
            width: `${limit ? Math.min(100, (used / limit) * 100) : 10}%`,
            backgroundColor: limit && used >= limit ? colors.amber : colors.accent,
          }}
        />
      </View>
    </View>
  );
}
