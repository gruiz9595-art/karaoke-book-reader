// Runs Kokoro (82M, int8) on the device. Messages:
//  in : {type:'load'} | {type:'gen', id, text, voice:'af_heart'|'am_michael', speed}
//  out: {type:'progress', loaded, total} | {type:'ready', backend} | {type:'error', msg}
//       {type:'audio', id, pcm(Float32Array 24k), ms}
import * as ort from './ort/ort.wasm.min.mjs';
import { phonemize, tokenize } from './kokoro-core.mjs';

const BASE = new URL('./', import.meta.url).href;
const MODEL_URL = BASE + 'kokoro-int8.onnx';
const MODEL_CACHE = 'kokoro-model-v1';
ort.env.wasm.wasmPaths = BASE + 'ort/';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
ort.env.wasm.proxy = false;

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

async function load(prefer, model) {
  vocab = await (await fetch(BASE + 'vocab.json')).json();
  const [modelBuf] = await Promise.all([model ? fetchModel(BASE + model.name, model.parts) : fetchModel(MODEL_URL), getVoice('af_heart'), getVoice('am_michael')]);
  // WebGPU runs this int8 model about 8x slower than the CPU path (measured in Chrome), so use wasm.
  const tries = ['wasm']; // measured: the graphics-chip path is no faster for this model, and fp16 breaks it
  let err;
  for (const ep of tries) {
    try { session = await ort.InferenceSession.create(modelBuf, { executionProviders: [ep], graphOptimizationLevel: 'all' });
      backend = ep; break; } catch (e) { err = e; session = null; }
  }
  if (!session) throw err || new Error('Could not start the voice');
  // warm up with a tiny input so the first real sentence isn't slow to start
  // warm up: the first full-length sentence runs several times slower than later ones, so pay that before reading
  await run('Hi.', 'af_heart', 1).catch(() => {});
  await run('She looked around the quiet room, then picked up the book and began to read the first page aloud.', 'af_heart', 1).catch(() => {});
  post({ type: 'ready', backend, threads: ort.env.wasm.numThreads, coi: self.crossOriginIsolated });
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
    chain = chain.then(() => load(m.prefer, m.model)).catch(e => post({ type: 'error', msg: String(e && e.message || e) }));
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
