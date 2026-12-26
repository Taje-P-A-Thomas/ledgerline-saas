import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { date, money, type InvoiceRow } from '../lib/data';
import { colors } from '../lib/theme';
import { StatusBadge } from './ui';
import { FadeIn } from './Motion';

export function InvoiceItem({ r, last, index = 0 }: { r: InvoiceRow; last?: boolean; index?: number }) {
  return (
    <FadeIn index={index}>
      <Pressable
        onPress={() => router.push(`/invoice/${r.id}`)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 16,
          paddingVertical: 13,
          borderBottomWidth: last ? 0 : 1,
          borderBottomColor: colors.border,
          backgroundColor: pressed ? colors.surface2 : 'transparent',
        })}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 }} numberOfLines={1}>
            {r.customer_name}
          </Text>
          <Text style={{ color: colors.textDim, fontSize: 13 }}>
            {r.label} · {r.status === 'paid' && r.paid_on ? `paid ${date(r.paid_on)}` : `due ${date(r.due_on)}`}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={{ fontWeight: '800', color: colors.text }}>{money(r.total)}</Text>
          <StatusBadge status={r.status} />
        </View>
      </Pressable>
    </FadeIn>
  );
}
