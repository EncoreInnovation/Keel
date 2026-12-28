/**
 * Voice coach — the phone says each segment and move out loud ("Push. Level
 * 9. One minute.") so the screen can stay in a pocket or on the console.
 *
 * Uses the browser's built-in speech (no network, no key). iOS only lets
 * speech start from a tap, so `primeVoice` runs on Start; after that cues
 * play on their own while the app is in front. When iOS pauses speech on a
 * locked screen, the beeps still mark every change.
 */

const KEY = 'colossus.voice';

export function voiceOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setVoiceOn(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: the toggle lasts until the app closes.
  }
  if (!on) synth()?.cancel();
}

function synth(): SpeechSynthesis | undefined {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;
}

export function speak(text: string): void {
  const s = synth();
  if (!s || !voiceOn() || !text) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.05;
  u.lang = 'en-US';
  s.speak(u);
}

/** Call from the Start tap so iOS allows the cues that follow. */
export function primeVoice(firstLine?: string): void {
  const s = synth();
  if (!s || !voiceOn()) return;
  if (firstLine) speak(firstLine);
  else s.speak(new SpeechSynthesisUtterance(''));
}

const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** "One minute", "30 seconds", "2 minutes 30", "45 minutes". */
export function spokenDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} seconds`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  const mins = m <= 10 ? WORDS[m]! : String(m);
  if (rest) return `${mins} minute${m === 1 ? '' : 's'} ${rest}`;
  return `${mins} minute${m === 1 ? '' : 's'}`;
}

/** What to say at the start of a timer segment. */
export function spokenSegment(seg: { label: string; seconds: number; level?: number; rate?: number }): string {
  const base = seg.label.replace(/\s*\d+\/\d+$/, '');
  const name = base.startsWith('Drill: ') ? `${base[7]!.toUpperCase()}${base.slice(8)} drill` : base;
  return [name, seg.level !== undefined ? `Level ${seg.level}` : '', seg.rate !== undefined ? `Rate ${seg.rate}` : '', spokenDuration(seg.seconds)].filter(Boolean).join('. ') + '.';
}

/** The 10-second warning, naming what comes next. */
export function spokenWarning(next?: { label: string; level?: number; rate?: number }): string {
  if (!next) return 'Ten seconds left.';
  const name = next.label.replace(/\s*\d+\/\d+$/, '').replace(/^Drill: /, '');
  return `Ten seconds. Then ${name.toLowerCase()}${next.level !== undefined ? `, level ${next.level}` : ''}${next.rate !== undefined ? `, rate ${next.rate}` : ''}.`;
}
