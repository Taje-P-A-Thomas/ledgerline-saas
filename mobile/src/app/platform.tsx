import { PlatformConsole } from '../components/PlatformConsole';
import { Empty, Header } from '../components/ui';
import { useSession } from '../lib/session';
import { View } from 'react-native';
import { colors } from '../lib/theme';

export default function Platform() {
  const { me } = useSession();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header back title="Platform console" subtitle="Every company on Ledgerline" />
      {me?.platform ? (
        <PlatformConsole demo={me.platform === 'demo_operator'} />
      ) : (
        <Empty icon="lock-closed-outline" title="For the people who run Ledgerline" />
      )}
    </View>
  );
}
