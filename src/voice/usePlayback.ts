import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import type { VoiceNote } from '../db/types';
import { voiceExists, voiceUri } from './voiceFiles';

/** One voice at a time, wherever it is on screen. */
let speaking: AudioPlayer | null = null;

export interface Playback {
  playing: boolean;
  /** Seconds heard so far. */
  at: number;
  /** The sound is not on this phone, say after a phone backup that left it out. */
  missing: boolean;
  toggle: () => void;
}

/** Plays one voice note. With `autoPlay` it starts by itself. */
export function usePlayback(voice: VoiceNote, { autoPlay = false, onEnd }: { autoPlay?: boolean; onEnd?: () => void } = {}): Playback {
  const missing = !voiceExists(voice.fileName);
  const player = useAudioPlayer(missing ? null : voiceUri(voice.fileName), { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const ended = useEffectEvent(() => onEnd?.());

  const play = useCallback(() => {
    if (speaking && speaking !== player) {
      try {
        speaking.pause();
      } catch {
        // Its screen is gone, and the player with it.
      }
    }
    speaking = player;
    // Playing a voice note is asking to hear it, also with the ringer off.
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
      .catch(e => console.warn('Could not set up the sound', e))
      .finally(() => {
        if (speaking === player) player.play();
      });
  }, [player]);

  // Back to the start once it is over, ready to be heard again.
  const finished = status.didJustFinish;
  useEffect(() => {
    if (!finished) return;
    player.pause();
    player.seekTo(0).catch(() => {});
    ended();
  }, [finished, player]);

  const started = useRef(false);
  useEffect(() => {
    if (!autoPlay || missing || started.current) return;
    started.current = true;
    play();
  }, [autoPlay, missing, play]);

  useEffect(
    () => () => {
      if (speaking === player) speaking = null;
    },
    [player],
  );

  return {
    playing: status.playing,
    at: finished ? 0 : Math.min(status.currentTime, voice.seconds),
    missing,
    toggle: () => {
      if (!status.playing) {
        play();
        return;
      }
      if (speaking === player) speaking = null;
      player.pause();
    },
  };
}
