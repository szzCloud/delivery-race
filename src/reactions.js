// The build inlines the MP3s so a shared HTML file works without a media server.
import cues from './reactions/cues.json';
const audio = __MEME_AUDIO__;
export const defaults = {};
const last = new Map();

// Keep decoding off the render loop. Prioritize the start line on slower devices.
export async function loadReactions() {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Off) return;
  const context = new Off(1, 1, 24000);
  for (const key of ['go', ...Object.keys(cues).filter(k => k !== 'go')]) {
    const list = [];
    for (const [id, name] of cues[key]) {
      try {
        const bytes = Uint8Array.from(atob(audio[id]), c => c.charCodeAt(0));
        const buf = await context.decodeAudioData(bytes.buffer);
        list.push({ buf, name, vol: 1 });
      } catch { /* A missing decoder should never prevent a race. */ }
    }
    if (list.length) defaults[key] = list;
  }
}

export function nextReaction(key) {
  const list = defaults[key];
  if (!list) return;
  const choices = list.length > 1 ? list.filter(c => c !== last.get(key)) : list;
  const next = choices[Math.floor(Math.random() * choices.length)];
  last.set(key, next);
  return next;
}
