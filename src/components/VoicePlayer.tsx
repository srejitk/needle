import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { VoiceNote } from '../db/types';
import { formatSeconds } from '../logic/voice';
import { usePlayback } from '../voice/usePlayback';
import { AppText } from './AppText';
import { RoundButton } from './RoundButton';
import { Wave } from './Wave';

interface Props {
  voice: VoiceNote;
  autoPlay?: boolean;
  onEnd?: () => void;
}

/** A voice note: the button, the voice as thread, and how far along it is. */
export function VoicePlayer({ voice, autoPlay, onEnd }: Props): ReactElement {
  const { playing, at, missing, toggle } = usePlayback(voice, { autoPlay, onEnd });
  const length = formatSeconds(voice.seconds);
  if (missing) {
    return (
      <View style={{ gap: 4 }}>
        <Wave peaks={voice.peaks} />
        <AppText variant="caption">{`A voice note, ${length}. Its sound isn't on this phone.`}</AppText>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <RoundButton
        icon={playing ? 'pause' : 'play'}
        label={playing ? 'Pause' : `Play the voice note, ${length}`}
        onPress={toggle}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Wave peaks={voice.peaks} heard={at / voice.seconds} />
        <AppText variant="caption">{at > 0 ? `${formatSeconds(at)} of ${length}` : length}</AppText>
      </View>
    </View>
  );
}
