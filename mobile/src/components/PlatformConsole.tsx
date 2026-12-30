import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApi } from '../lib/api';
import { money } from '../lib/data';
import { HEALTH, paysLine, platformPath, type Health, type Overview } from '../lib/platform';
import { colors } from '../lib/theme';
import { Badge, Button, Card, Empty, ErrorBox, Loading, styles as ui } from './ui';

/** Ledgerline's own read-only console across every tenant: revenue, plans and billing health. */
export function PlatformConsole({ demo }: { demo: boolean }) {
  const [plan, setPlan] = useState('');
  const [health, setHealth] = useState<Health | ''>('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Overview>(platformPath(page, plan, health));
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!data) return null;
  const t = data.totals;
  const pick = (next: { plan?: string; health?: Health | '' }) => {
    if (next.plan !== undefined) setPlan(next.plan);
    if (next.health !== undefined) setHealth(next.health);
    setPage(1);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 14, paddingBottom: 40 }}>
      {demo ? (
        <Card style={{ backgroundColor: colors.surface2 }}>
          <Text style={{ color: colors.textDim, lineHeight: 20 }}>
            Demo operator view: sample companies show in full; companies real visitors signed up are shown without their
            name, town or owner. Nothing here can be changed.
          </Text>
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat label="Companies" value={String(t.tenants)} sub={`+${t.new_30d} in 30 days`} />
        <Stat label="Paying" value={String(t.paying)} sub={`${t.users} people`} />
        <Stat label="Monthly revenue" value={money(t.mrr)} tone={colors.green} />
        <Stat label="At risk" value={money(t.mrr_at_risk)} tone={t.mrr_at_risk ? colors.amber : colors.text} />
      </View>

      <Text style={ui.h2}>Billing health</Text>
      <Card style={{ padding: 6 }}>
        {(Object.keys(HEALTH) as Health[]).map((h) => (
          <Pressable
            key={h}
            accessibilityRole="button"
            accessibilityState={{ selected: health === h }}
            onPress={() => pick({ health: health === h ? '' : h })}
            style={{
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 10,
              borderRadius: 8,
              backgroundColor: health === h ? colors.accentSoft : 'transparent',
            }}
          >
            <Badge label={HEALTH[h].label} tone={HEALTH[h].tone} />
            <View style={{ flex: 1 }} />
            <Text style={{ fontWeight: '800', color: colors.text }}>{data.health[h]}</Text>
          </Pressable>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[{ id: '', name: 'All plans' }, ...data.plans].map((p) => (
          <Pressable
            key={p.id || 'all'}
            accessibilityRole="button"
            accessibilityState={{ selected: plan === p.id }}
            onPress={() => pick({ plan: p.id })}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: plan === p.id ? colors.accent : colors.border,
              backgroundColor: plan === p.id ? colors.accent : colors.surface,
            }}
          >
            <Text style={{ color: plan === p.id ? '#fff' : colors.text, fontWeight: '700' }}>{p.name}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={ui.h2}>Companies ({data.matching})</Text>
      {!data.tenants.length ? (
        <Empty icon="business-outline" title="No companies match" body="Try another plan or clear the filter." />
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {data.tenants.map((c, i) => (
            <View
              key={c.id}
              style={{
                padding: 14,
                gap: 6,
                borderBottomWidth: i === data.tenants.length - 1 ? 0 : 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontWeight: '800', color: colors.text }}>
                {c.name}
                {c.demo ? <Text style={{ color: colors.textDim, fontWeight: '500' }}> (sample)</Text> : null}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>
                {paysLine(c, money)} · {c.seats}/{c.seat_limit} seats
              </Text>
              {c.owner || c.owner_email ? (
                <Text style={{ color: colors.textDim, fontSize: 13 }}>
                  {[c.owner, c.owner_email].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {c.health.length ? (
                  c.health.map((h) => <Badge key={h} label={HEALTH[h].label} tone={HEALTH[h].tone} />)
                ) : (
                  <Badge label="Healthy" tone="green" />
                )}
              </View>
            </View>
          ))}
        </Card>
      )}
      {data.pages > 1 ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Button
            title="Previous"
            kind="ghost"
            disabled={page <= 1}
            onPress={() => setPage(page - 1)}
            style={{ flex: 1 }}
          />
          <Text style={{ color: colors.textDim }}>
            {data.page} / {data.pages}
          </Text>
          <Button
            title="Next"
            kind="ghost"
            disabled={page >= data.pages}
            onPress={() => setPage(page + 1)}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <Card style={{ flexBasis: '47%', flexGrow: 1, gap: 2 }}>
      <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' }}>
        {label}
      </Text>
      <Text style={{ fontSize: 20, fontWeight: '900', color: tone ?? colors.text, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {sub ? <Text style={{ color: colors.textDim, fontSize: 12 }}>{sub}</Text> : null}
    </Card>
  );
}
