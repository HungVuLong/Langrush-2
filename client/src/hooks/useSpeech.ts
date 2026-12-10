import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechControls {
  supported: boolean;
  /** An English voice pack is actually installed on this device. */
  voiceAvailable: boolean;
  enabled: boolean;
  speaking: boolean;
  speak: (text: string) => void;
  toggle: () => void;
}

/**
 * Thin wrapper around the native Web Speech API (AGENTS.md: no paid TTS).
 * Auto-speaks prompts in the set language; the HUD exposes a replay button and
 * a mute toggle for classrooms without audio.
 */
export function useSpeech(language = 'en'): SpeechControls {
  const supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const isJapanese = language.toLowerCase().startsWith('ja');
  const languagePrefix = isJapanese ? 'ja' : 'en';
  const speechLang = isJapanese ? 'ja-JP' : 'en-US';

  const [enabled, setEnabled] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  // Optimistic until we know otherwise: Chrome returns an empty voice list
  // until `voiceschanged` fires, which would otherwise flash the fallback badge.
  const [voiceAvailable, setVoiceAvailable] = useState(true);
  const enabledRef = useRef(true);

  useEffect(() => {
    if (!supported) {
      setVoiceAvailable(false);
      return;
    }

    const synth = window.speechSynthesis;
    let graceOver = false;

    const updateVoices = () => {
      const voices = synth.getVoices();

      if (voices.length === 0) {
        if (graceOver) {
          setVoiceAvailable(false);
        }

        return;
      }

      setVoiceAvailable(
        voices.some((voice) =>
          voice.lang.toLowerCase().startsWith(languagePrefix),
        ),
      );
    };

    setVoiceAvailable(true);
    updateVoices();
    synth.addEventListener('voiceschanged', updateVoices);

    const timer = window.setTimeout(() => {
      graceOver = true;
      updateVoices();
    }, 2000);

    return () => {
      window.clearTimeout(timer);
      synth.removeEventListener('voiceschanged', updateVoices);
    };
  }, [supported, languagePrefix]);

  useEffect(() => {
    enabledRef.current = enabled;

    if (!enabled && supported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [enabled, supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported || !enabledRef.current || !text.trim()) {
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = speechLang;
      utterance.rate = 0.92;
      utterance.pitch = 1.05;
      utterance.volume = 1;

      const voices = synth.getVoices();
      const languageVoices = voices.filter((voice) =>
        voice.lang.toLowerCase().startsWith(languagePrefix),
      );
      const preferredVoice =
        languageVoices.find((voice) =>
          /google|samantha|zira|aria|natural|kyoko|otoya|nanami/i.test(
            voice.name,
          ),
        ) ?? languageVoices[0];

      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      synth.speak(utterance);
    },
    [languagePrefix, speechLang, supported],
  );

  const toggle = useCallback(() => {
    setEnabled((current) => !current);
  }, []);

  useEffect(
    () => () => {
      if (supported) {
        window.speechSynthesis.cancel();
      }
    },
    [supported],
  );

  return { supported, voiceAvailable, enabled, speaking, speak, toggle };
}
