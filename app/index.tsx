import { Redirect } from 'expo-router';
import { useEffect, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { AreaGlyph } from '../src/components/AreaGlyph';
import { formatDayLabel } from '../src/logic/dates';
import { nowSentence, pickNowEffort } from '../src/logic/now';
import { useCheckinStore } from '../src/store/useCheckinStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { colors, screenPadding, spacing } from '../src/theme/tokens';

// Placeholder; the real Now screen is designed in step 4.
export default function NowScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const onboarded = useSettingsStore(s => s.settings.onboarded);
  const efforts = useEffortStore(s => s.efforts);
  const loadEfforts = useEffortStore(s => s.load);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const loadToday = useCheckinStore(s => s.loadToday);

  useEffect(() => {
    loadEfforts();
    loadToday();
  }, [loadEfforts, loadToday]);

  if (!onboarded) return <Redirect href="/onboarding" />;

  const now = new Date();
  const effort = pickNowEffort(efforts, todayCheckins, now.getHours() * 60 + now.getMinutes());

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.linen,
        paddingTop: insets.top + spacing.xxl,
        paddingBottom: insets.bottom,
        paddingHorizontal: screenPadding,
      }}
    >
      <AppText variant="label">{formatDayLabel(now)}</AppText>
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.xl }}>
        {effort ? (
          <>
            <AreaGlyph area={effort.areaId} size={14} />
            <AppText variant="display">{nowSentence(effort).floor}</AppText>
          </>
        ) : (
          <AppText variant="body">No efforts yet.</AppText>
        )}
      </View>
    </View>
  );
}
