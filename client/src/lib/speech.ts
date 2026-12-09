/**
 * Mobile Safari / Chrome only allow speech after a user gesture. Call this
 * synchronously inside the join/create button handler so later auto-reading
 * of race questions is unlocked for the whole match.
 */
export function unlockSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance('');
    utterance.volume = 0;
    setEnglishLang(utterance);
    synth.speak(utterance);
  } catch {
    // Audio unlock is best effort; the HUD still shows the question text.
  }
}

/** Keeps the unlock utterance from being pronounced as another language. */
function setEnglishLang(utterance: SpeechSynthesisUtterance): void {
  utterance.lang = 'en-US';
}
