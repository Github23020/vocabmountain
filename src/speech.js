// Reads text aloud. The Android app has its own voice.
const app = window.WordPeakApp;
const browserVoice = "speechSynthesis" in window;
if (browserVoice) window.speechSynthesis.getVoices(); // browsers load the list after the first request

export const canSlowDown = !app && browserVoice;
export const hasVoice = () => Boolean(app) || (browserVoice && window.speechSynthesis.getVoices().some((entry) => entry.lang.startsWith("en")));
export const stopSpeaking = () => { if (browserVoice) window.speechSynthesis.cancel(); };

export function speak(text, rate = 0.82) {
  if (app) { app.speak(text); return; }
  if (!browserVoice) return;
  window.speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = "en-US";
  voice.rate = rate;
  // Some browser voices only work online.
  if (!navigator.onLine) voice.voice = window.speechSynthesis.getVoices().find((entry) => entry.localService && entry.lang.startsWith("en")) ?? null;
  window.speechSynthesis.speak(voice);
}
