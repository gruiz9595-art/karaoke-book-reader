// Kokoro text prep, ported from kokoro-js 1.2.1 (Apache-2.0, hexgrad/xenova).
import { phonemize as espeak } from './phonemizer.js';

function splitNum(e){if(e.includes("."))return e;if(e.includes(":")){let[a,t]=e.split(":").map(Number);return 0===t?`${a} o'clock`:t<10?`${a} oh ${t}`:`${a} ${t}`}let a=parseInt(e.slice(0,4),10);if(a<1100||a%1e3<10)return e;let t=e.slice(0,2),r=parseInt(e.slice(2,4),10),n=e.endsWith("s")?"s":"";if(a%1e3>=100&&a%1e3<=999){if(0===r)return`${t} hundred${n}`;if(r<10)return`${t} oh ${r}${n}`}return`${t} ${r}${n}`}
function money(e){const a="$"===e[0]?"dollar":"pound";if(isNaN(Number(e.slice(1))))return`${e.slice(1)} ${a}s`;if(!e.includes(".")){let t="1"===e.slice(1)?"":"s";return`${e.slice(1)} ${a}${t}`}const[t,r]=e.slice(1).split("."),n=parseInt(r.padEnd(2,"0"),10);return`${t} ${a}${"1"===t?"":"s"} and ${n} ${"$"===e[0]?1===n?"cent":"cents":1===n?"penny":"pence"}`}
function point(e){let[a,t]=e.split(".");return`${a} point ${t.split("").join(" ")}`}
const PUNCT=';:,.!?¡¿—…"«»“”(){}[]';
const PUNCT_RE=new RegExp(`(\\s*[${PUNCT.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}]+\\s*)+`,"g");

export function normalize(e){return e.replace(/[‘’]/g,"'").replace(/«/g,"“").replace(/»/g,"”").replace(/[“”]/g,'"').replace(/\(/g,"«").replace(/\)/g,"»").replace(/[^\S \n]/g," ").replace(/  +/g," ").replace(/(?<=\n) +(?=\n)/g,"").replace(/\bD[Rr]\.(?= [A-Z])/g,"Doctor").replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g,"Mister").replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g,"Miss").replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g,"Mrs").replace(/\betc\.(?! [A-Z])/gi,"etc").replace(/\b(y)eah?\b/gi,"$1e'a").replace(/\d*\.\d+|\b\d{4}s?\b|(?<!:)\b(?:[1-9]|1[0-2]):[0-5]\d\b(?!:)/g,splitNum).replace(/(?<=\d),(?=\d)/g,"").replace(/[$£]\d+(?:\.\d+)?(?: hundred| thousand| (?:[bm]|tr)illion)*\b|[$£]\d+\.\d\d?\b/gi,money).replace(/\d*\.\d+/g,point).replace(/(?<=\d)-(?=\d)/g," to ").replace(/(?<=\d)S/g," S").replace(/(?<=[BCDFGHJ-NP-TV-Z])'?s\b/g,"'S").replace(/(?<=X')S\b/g,"s").replace(/(?:[A-Za-z]\.){2,} [a-z]/g,(e=>e.replace(/\./g,"-"))).replace(/(?<=[A-Z])\.(?=[A-Z])/gi,"-").trim()}

export async function phonemize(text, lang='a'){
  text=normalize(text);
  const parts=[];let last=0;
  for(const m of text.matchAll(PUNCT_RE)){if(last<m.index)parts.push({p:false,t:text.slice(last,m.index)});if(m[0].length)parts.push({p:true,t:m[0]});last=m.index+m[0].length}
  if(last<text.length)parts.push({p:false,t:text.slice(last)});
  const v=lang==='a'?'en-us':'en';
  let s=(await Promise.all(parts.map(async({p,t})=>p?t:(await espeak(t,v)).join(' ')))).join('');
  s=s.replace(/kəkˈoːɹoʊ/g,"kˈoʊkəɹoʊ").replace(/kəkˈɔːɹəʊ/g,"kˈəʊkəɹəʊ").replace(/ʲ/g,"j").replace(/r/g,"ɹ").replace(/x/g,"k").replace(/ɬ/g,"l").replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g," ").replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g,"z");
  if(lang==='a')s=s.replace(/(?<=nˈaɪn)ti(?!ː)/g,"di");
  return s.trim();
}

export function tokenize(ph, vocab){
  const ids=[];for(const ch of ph){const id=vocab[ch];if(id!==undefined)ids.push(id)}
  return ids.slice(0,510);
}
