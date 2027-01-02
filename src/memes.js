// What shows on screen at each funny moment. Players can add a clip of their own to any of them; it stays on their device.
// name for the clips panel, how much it matters (3 beats 1), the game's own sound for it if there is one, lines
export const MEMES = {
  shoe: ['80K shoes', 3, '', ['80 hazaar ke shoes hai isme, tera ghar jayega!']],
  shoehit: ['The shoes hit someone', 3, '', ['Gaya tera ghar!', 'EMI pe liya tha bhai!']],
  paisa: ['Paisaaan! scooter upgrade', 3, 'coin', ['Paisaaan! Money follows my brother!']],
  nariyal: ['Nariyal', 1, '', ['Nariyal pani pila dunga!']],
  nariyal3: ['3 nariyals', 1, '', ['Nariyal security on duty!']],
  bomb: ['Sutli bomb', 2, '', ['Side ho ja, phatega!']],
  kela: ['Banana peels', 1, '', ['Kela kha lo bhai!']],
  gulaal: ['Gulaal', 2, '', ['Bura na maano, Holi hai!']],
  challan: ['Challan', 2, '', ['Challan katega!']],
  jhadu: ['Jhadu', 2, '', ['Safai shuru!']],
  vip: ['VIP convoy', 2, '', ['Raasta do, VIP hai!']],
  aloo: ['Giga aloo', 2, '', ['Aloo le lo, aloo!']],
  dj: ['DJ speaker', 2, '', ['Bass badha de!']],
  nazar: ['Nazar', 2, '', ['Buri nazar laga di!']],
  bhutni: ['Bengali Bhutni', 3, '', ['Bhutni, pakad inko!']],
  frozen: ['The Bhutni freezes you', 3, '', ['Maachh de! Warna freeze!', 'Ami tomake bhalobashi!']],
  poor: ['The gold wears off', 1, 'nope', ['Paisa khatam!']],
  block: ['Your armour takes a hit', 2, 'boing', ['Aapke maarne se nahi girunga!']],
  punch: ['You punch someone', 1, '', ['Bachcha hai tu mera!', 'Bhai, apna dekh le!', 'Side ho ja re!']],
  punched: ['Someone punches you', 2, '', ['Teri chachi thodi hai!', 'Arre bhai bhai bhai!']],
  ko: ['You knock someone off', 2, '', ['Khatam! Tata! Bye bye!', 'Systumm!']],
  down: ['You fall off', 2, '', ['Yeh kya ho gaya re!', 'Meri scooty!', 'Mummyyy!']],
  hole: ['You hit a pothole', 1, '', ['Grout bhar denge!', 'Khadde mein road hai!']],
  jcb: ['A JCB scoops you', 3, '', ['JCB ki khudai!']],
  traffic: ['You crash into traffic', 1, '', ['Andha hai kya?', 'Dekh ke chala na bhai!']],
  cow: ['You meet a cow', 2, '', ['Just looking like a cow!']],
  train: ['The local train hits you', 3, '', ['Agla station, aspataal!']],
  wall: ['You hit a wall', 1, '', ['Deewar dikhti nahi kya?']],
  flat: ['You get squashed', 2, '', ['Papad ban gaya!']],
  jump: ['A giant jump', 1, '', ['Ud gaya re baba!', 'Hawa mein parcel!']],
  trick: ['You land a big trick', 2, '', ['Ekdum jhakaas!']],
  boost: ['Turbo', 1, '', ['Hatt jaaa!', 'Rasta do!']],
  vada: ['Mirchi vada pav', 2, 'seeti', ['Mirchi lagi kya?']],
  ghee: ['Desi ghee', 2, 'seeti', ['Asli ghee ki taaqat!']],
  gheeout: ['The ghee runs out', 2, '', ['Ghee khatam!']],
  tiny: ['Nazar shrinks you', 2, '', ['Nazar lag gayi!']],
  naacho: ['You have to dance', 2, '', ['Naacho sab log, naacho!']],
  rocket: ['Diwali rocket', 2, 'whee', ['Aaj toh Diwali hai!']],
  chappal: ['Chappal', 2, 'whoosh', ['Mummy ka brahmastra!']],
  police: ['Police stop you', 3, '', ['Sir, galti ho gayi!']],
  late: ['A VIP convoy picks you up', 3, '', ['Jaldi the late!']],
  pass: ['You overtake someone', 0, '', ['Chal, side mein chala!', 'Tata!']],
  pick: ['You grab the parcel', 2, '', ['Mera parcel!']],
  deliver: ['You deliver the parcel', 3, '', ['Paanch star!']],
  go: ['The race starts', 2, '', ['Bhaago! Order late hai!']],
  win: ['You win', 3, 'holed', ['It’s done, bro!']],
  last: ['You come last', 3, 'holed', ['Moye moye!']],
};
export const CLIP_MAX = { bytes: 25e6, secs: 5 };
// Clips are kept in the browser's own storage, so they are still there next time
const db = new Promise((ok, no) => { try { const r = indexedDB.open('panga-clips', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }); db.catch(() => {});
const run = async (mode, fn) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('c', mode), q = fn(t.objectStore('c')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
export const clips = {}; // moment: { name, buf, vol, size, data }
const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, decode = a => new Off(1, 1, 48000).decodeAudioData(a);
export async function loadClips() { try { for (const k of await run('readonly', s => s.getAllKeys())) { const c = await run('readonly', s => s.get(k)); if (MEMES[k] && c) try { clips[k] = { ...c, size: c.data.byteLength, buf: await decode(c.data.slice(0)) }; } catch {} } } catch {} }
export async function readClip(file) { if (file.size > CLIP_MAX.bytes) throw Error('That file is over 25 MB. Pick a shorter one.'); let b; try { b = await decode(await file.arrayBuffer()); } catch { throw Error('This browser can’t read that file. Try an MP3, M4A or WAV.'); } if (b.duration < 0.05) throw Error('That clip is empty.'); return b; }
// Only the chosen part is kept, in mono: Opus at 24 kbps where the browser can make it, else AAC, else a small plain recording. The browser records in real time, so five seconds take five seconds
const cut = async (buf, at, len, rate) => { const o = new Off(1, Math.max(1, Math.ceil(len * rate)), rate), s = o.createBufferSource(), g = o.createGain(); s.buffer = buf; g.gain.setValueAtTime(1, Math.max(0, len - 0.03)); g.gain.linearRampToValueAtTime(0, len); s.connect(g).connect(o.destination); s.start(0, at, len); return o.startRendering(); };
async function shrink(b) {
  const type = window.MediaRecorder && ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) return null; const c = new (window.AudioContext || window.webkitAudioContext)();
  try { await c.resume(); const d = c.createMediaStreamDestination(); d.channelCount = 1; const r = new MediaRecorder(d.stream, { mimeType: type, audioBitsPerSecond: type.includes('opus') ? 24000 : 48000 }), P = [], s = c.createBufferSource(); s.buffer = b; s.connect(d); r.ondataavailable = e => P.push(e.data); const done = new Promise((ok, no) => { r.onstop = ok; r.onerror = no; setTimeout(no, b.duration * 1000 + 4000); }); await new Promise(ok => { r.onstart = ok; r.start(); setTimeout(ok, 500); }); s.onended = () => setTimeout(() => r.state !== 'inactive' && r.stop(), 120); s.start(); await done; const data = await new Blob(P).arrayBuffer(), back = await decode(data.slice(0)); return back.duration > b.duration * 0.7 ? { data, buf: back } : null; } catch { return null; } finally { c.close().catch(() => {}); }
}
function plain(b) { const x = b.getChannelData(0), n = x.length, a = new ArrayBuffer(44 + n * 2), v = new DataView(a), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return a; }
export async function saveClip({ k, name, buf, at, len, vol, old }) { // returns what went wrong, or an empty string
  let c; if (old && at < 0.01 && len > buf.duration - 0.06) c = { data: old.data, buf: old.buf }; // only the volume changed
  else { c = await shrink(await cut(buf, at, len, 48000)); if (!c) { const b = await cut(buf, at, len, 16000); c = { data: plain(b), buf: b }; } }
  clips[k] = { name, vol, data: c.data, buf: c.buf, size: c.data.byteLength }; try { await run('readwrite', s => s.put({ name, vol, data: c.data }, k)); } catch { return 'It works for now, but this browser won’t remember it.'; } return '';
}
export async function dropClip(k) { delete clips[k]; try { await run('readwrite', s => s.delete(k)); } catch {} }
