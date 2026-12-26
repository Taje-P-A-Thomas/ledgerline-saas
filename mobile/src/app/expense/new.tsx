import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Field, Header, styles as ui } from '../../components/ui';
import { api } from '../../lib/api';
import { EXPENSE_CATEGORIES, EXPENSE_COLORS } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

export default function NewExpense() {
  const { say, bump } = useSession();
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Supplies');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api('/api/expenses', { body: { vendor, amount: Number(amount), category } });
      say('Expense recorded');
      bump();
      router.back();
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
      <Header back title="Record an expense" />
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 2, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Field label="Paid to" value={vendor} onChangeText={setVendor} placeholder="e.g. Island Power and Water" />
        <Field
          label="Amount (J$)"
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
          placeholder="0"
        />
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>Category</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {EXPENSE_CATEGORIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  height: 38,
                  borderRadius: 999,
                  borderWidth: 2,
                  borderColor: category === c ? EXPENSE_COLORS[c] : colors.border,
                  backgroundColor: colors.surface,
                }}
              >
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: EXPENSE_COLORS[c] }} />
                <Text style={{ fontWeight: '700', color: colors.text, fontSize: 13 }}>{c}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>
          Dated today. Change the date on the web if it was earlier.
        </Text>
        <Button title="Save expense" onPress={save} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
