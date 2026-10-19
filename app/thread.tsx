import type { ReactElement } from 'react';
import { View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { colors, screenPadding } from '../src/theme/tokens';

export default function ThreadScreen(): ReactElement {
  return (
    <View style={{ flex: 1, backgroundColor: colors.linen, padding: screenPadding, justifyContent: 'center' }}>
      <AppText variant="display">Thread</AppText>
    </View>
  );
}
