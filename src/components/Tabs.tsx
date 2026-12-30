import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';

type Tab = 'today' | 'back';

/** The two places in Needle, at the foot of both. */
export function Tabs({ current }: { current: Tab }): ReactElement {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const tab = (id: Tab, label: string, open: () => void): ReactElement => {
    const here = id === current;
    return (
      <PressableFade
        onPress={here ? undefined : open}
        accessibilityRole="tab"
        accessibilityState={{ selected: here }}
        style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' }}
      >
        <View style={{ borderBottomWidth: 1, borderBottomColor: here ? colors.stone : 'transparent', paddingBottom: 3 }}>
          <AppText variant="label" ink={here ? 'stone' : 'quiet'}>
            {label}
          </AppText>
        </View>
      </PressableFade>
    );
  };
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
        paddingBottom: insets.bottom,
        backgroundColor: colors.linen,
      }}
    >
      {tab('today', 'Today', () => router.dismissTo('/'))}
      {tab('back', 'Look back', () => router.navigate('/look-back'))}
    </View>
  );
}
