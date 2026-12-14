// Runs Kokoro (82M, int8) on the device. Messages:
//  in : {type:'load'} | {type:'gen', id, text, voice:'af_heart'|'am_michael', speed}
//  out: {type:'progress', loaded, total} | {type:'ready', backend} | {type:'error', msg}
//       {type:'audio', id, pcm(Float32Array 24k), ms}
//  load may ask for ep:'webgpu' (the graphics chip) and measure:true (time a test sentence and report it).
import { phonemize, tokenize } from './kokoro-core.mjs';

const BASE = new URL('./', import.meta.url).href;
const MODEL_URL = BASE + 'kokoro-int8.onnx';
const MODEL_CACHE = 'kokoro-model-v1';
let ort = null;
const TEST = 'She looked around the quiet room, then picked up the book and began to read the first page aloud.';

let session = null, vocab = null, backend = '';
const voices = {};
let chain = Promise.resolve(), curTok = 0;

async function fetchModel(MODEL_URL, parts) {
  let cache = null;
  try { cache = await caches.open(MODEL_CACHE); const hit = await cache.match(MODEL_URL);
    if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); post({type:'progress', loaded:b.length, total:b.length, cached:true}); return b; } } catch (e) {}
  const urls = parts ? parts.map(x => BASE + x) : [MODEL_URL];
  const chunks = []; let loaded = 0, lastPost = 0, total = 0;
  for (const u of urls) {
    const res = await fetch(u);
    if (!res.ok) throw new Error('Voice download failed (' + res.status + ')');
    total += +res.headers.get('content-length') || 92361271;
    const reader = res.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); loaded += value.length;
      const now = Date.now(); if (now - lastPost > 150) { lastPost = now; post({type:'progress', loaded, total}); } }
  }
  const parts2 = chunks;
  const buf = new Uint8Array(loaded); let o = 0; for (const p of parts2) { buf.set(p, o); o += p.length; }
  post({type:'progress', loaded, total});
  if (cache) { try { await cache.put(MODEL_URL, new Response(buf, {headers:{'content-type':'application/octet-stream'}})); } catch (e) {} }
  return buf;
}

async function getVoice(name) {
  if (!voices[name]) voices[name] = new Float32Array(await (await fetch(BASE + name + '.bin')).arrayBuffer());
  return voices[name];
}

async function load(ep, measure) {
  ep = ep === 'webgpu' ? 'webgpu' : 'wasm';
  if (ep === 'webgpu' && !(self.navigator && navigator.gpu)) throw new Error('no-gpu');
  ort = await import(ep === 'webgpu' ? './ort/ort.webgpu.min.mjs' : './ort/ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = BASE + 'ort/';
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ort.env.wasm.proxy = false;
  vocab = await (await fetch(BASE + 'vocab.json')).json();
  const [modelBuf] = await Promise.all([fetchModel(MODEL_URL), getVoice('af_heart'), getVoice('am_michael')]);
  session = await ort.InferenceSession.create(modelBuf, { executionProviders: [ep], graphOptimizationLevel: 'all' });
  backend = ep;
  // warm up: the first full-length sentence runs several times slower than later ones, so pay that before reading
  await run('Hi.', 'af_heart', 1);
  const w = await run(TEST, 'af_heart', 1);
  // a broken build gives silence or far too much audio for this sentence (about 5 to 7 seconds)
  const sec = w.length / 24000;
  let bad = !(sec > 2.5 && sec < 14), peak = 0;
  for (let i = 0; i < w.length; i += 7) { const x = Math.abs(w[i]); if (!(x <= 4)) { bad = true; break; } if (x > peak) peak = x; }
  if (bad || peak < 0.02) throw new Error('bad-audio');
  let ratio = 0;
  if (measure) { const t0 = performance.now(); const a = await run(TEST, 'af_heart', 1); ratio = (performance.now() - t0) / 1000 / (a.length / 24000); }
  post({ type: 'ready', backend, threads: ep === 'wasm' ? ort.env.wasm.numThreads : 0, coi: self.crossOriginIsolated,
    cores: navigator.hardwareConcurrency || 0, ratio });
}

async function run(text, voice, speed) {
  const ph = await phonemize(text, 'a');
  const ids = tokenize(ph, vocab);
  if (!ids.length) return new Float32Array(0);
  const v = await getVoice(voice);
  const row = Math.min(ids.length, 509) * 256;
  const toks = new BigInt64Array(ids.length + 2); ids.forEach((x, i) => toks[i + 1] = BigInt(x));
  const out = await session.run({
    tokens: new ort.Tensor('int64', toks, [1, toks.length]),
    style: new ort.Tensor('float32', v.slice(row, row + 256), [1, 256]),
    speed: new ort.Tensor('float32', new Float32Array([speed]), [1]),
  });
  return out.audio.data;
}

function post(m, t) { self.postMessage(m, t || []); }

self.onmessage = (ev) => {
  const m = ev.data;
  if (m.type === 'load') {
    chain = chain.then(() => load(m.ep, m.measure)).catch(e => post({ type: 'error', msg: String(e && e.message || e) }));
  } else if (m.type === 'tok') {
    curTok = m.tok;
  } else if (m.type === 'gen') {
    chain = chain.then(async () => {
      if (m.tok !== undefined && m.tok < curTok) { post({ type: 'audio', id: m.id, error: 'skipped' }); return; }
      if (!session) throw new Error('not loaded');
      const t0 = performance.now();
      const pcm = new Float32Array(await run(m.text, m.voice, m.speed || 1));
      post({ type: 'audio', id: m.id, pcm, ms: performance.now() - t0 }, [pcm.buffer]);
    }).catch(e => post({ type: 'audio', id: m.id, error: String(e && e.message || e) }));
  }
};
