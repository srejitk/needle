import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { MAX_VOICE_SECONDS, WAVE_POINTS, loudness, toPeaks } from '../logic/voice';
import { useDraftStore } from '../store/useDraftStore';
import { VOICE_BITS_PER_SECOND, VOICE_EXTENSION, newRecordingName } from './voiceFiles';

const LISTEN_MS = 90;

const OPTIONS: RecordingOptions = {
  directory: 'document',
  isMeteringEnabled: true,
  extension: VOICE_EXTENSION,
  sampleRate: 44_100,
  numberOfChannels: 1,
  bitRate: VOICE_BITS_PER_SECOND,
  android: { outputFormat: 'aac_adts', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: {},
};

export interface Recording {
  seconds: number;
  /** The last moments, as levels for the wave. */
  levels: number[];
}

export interface VoiceRecorder {
  /** Null when it is not listening. */
  recording: Recording | null;
  trouble: string | null;
  /** The phone won't let Needle listen, and only its own settings can change that. */
  blocked: boolean;
  start: () => Promise<void>;
  /** Stops, and puts the voice note in the draft. */
  stop: () => Promise<void>;
}

/** Records into the draft that is open. Stops by itself after five minutes, or when Needle is left. */
export function useRecorder(): VoiceRecorder {
  const recorder = useAudioRecorder(OPTIONS);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const levels = useRef<number[]>([]);
  const phase = useRef<'idle' | 'starting' | 'listening' | 'stopping'>('idle');

  const stop = useCallback(async () => {
    if (phase.current !== 'listening') return;
    phase.current = 'stopping';
    try {
      const seconds = recorder.getStatus().durationMillis / 1000;
      await recorder.stop();
      if (!(await useDraftStore.getState().finishRecording(toPeaks(levels.current), seconds))) {
        setTrouble('That was too short to keep. Try once more.');
      }
    } catch (e) {
      console.warn('Could not finish the recording', e);
      setTrouble("The recording didn't save. Try again.");
    }
    phase.current = 'idle';
    setRecording(null);
    setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }, [recorder]);

  const start = useCallback(async () => {
    if (phase.current !== 'idle') return;
    phase.current = 'starting';
    setTrouble(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      setBlocked(!permission.granted && !permission.canAskAgain);
      if (!permission.granted) {
        setTrouble('Needle needs the microphone to hear you. You can also write it.');
        phase.current = 'idle';
        return;
      }
      const name = newRecordingName();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync({ ...OPTIONS, fileName: name });
      // On disk first, so a recording the app closes on can be found again.
      await useDraftStore.getState().startRecording(name);
      levels.current = [];
      recorder.record();
      phase.current = 'listening';
      setRecording({ seconds: 0, levels: [] });
    } catch (e) {
      console.warn('Could not start recording', e);
      setTrouble("The microphone didn't start. Another app may be using it.");
      phase.current = 'idle';
    }
  }, [recorder]);

  const listening = recording !== null;
  const listen = useEffectEvent(() => {
    if (phase.current !== 'listening') return;
    const status = recorder.getStatus();
    const seconds = status.durationMillis / 1000;
    levels.current.push(loudness(status.metering));
    setRecording({ seconds, levels: levels.current.slice(-WAVE_POINTS) });
    if (seconds >= MAX_VOICE_SECONDS) stop();
  });
  useEffect(() => {
    if (!listening) return undefined;
    const timer = setInterval(() => listen(), LISTEN_MS);
    // Android stops hearing an app that is not on screen, so end it while it is whole.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') stop();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [listening, stop]);

  return { recording, trouble, blocked, start, stop };
}
