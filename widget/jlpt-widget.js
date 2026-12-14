// jlpt words. — 홈 화면 위젯 (Scriptable)
// 단어 1개 + 시험 D-day. 앱의 Gist 동기화 데이터를 읽어요.
// 처음 한 번 Scriptable 앱에서 실행해 Gist ID를 입력하세요.

const APP_URL = 'https://hysdllover.github.io/jlpt/';
const FILE = 'jlpt-words.json';
const KEY = 'jlpt.gist', KEY_T = 'jlpt.token';
const REFRESH_MIN = 30;

// 색: [라이트, 다크]
const PAL = {
  bg: ['#f2f1ed', '#23262c'], ink: ['#3a404c', '#e3e5e9'], sub: ['#7d8594', '#9aa1ad'],
  faint: ['#a9afba', '#6b7280'], blue: ['#5f6f86', '#9fb0c7'], line: ['#d6d9df', '#3a3f48']
};
const HEX = new Map();
const C = { dont: new Color('#8a525c'), unsure: new Color('#9a8762'), know: new Color('#5d7d84') };
for (const [k, [l, d]] of Object.entries(PAL)) { C[k] = Color.dynamic(new Color(l), new Color(d)); HEX.set(C[k], l); }

// 글꼴: 앱과 같은 그리운 묘은흘림(한글) · BIZ UDMincho(일본어)
// Scriptable은 글꼴 파일을 못 써서 WebView에서 글자를 그림으로 그려 넣어요. 실패하면 시스템 글꼴.
const JP = (s, mw) => ({ fam: 'jp', size: s, maxW: mw });
const KR = (s, mw) => ({ fam: 'kr', size: s, maxW: mw });
const sysFont = f => f.fam === 'jp' ? new Font('HiraMinProN-W3', f.size) : f.fam === 'kr' ? Font.lightSystemFont(f.size) : f;
let MODE = 'live', MAXW = 300, NEED = [], R = {};

// ---------- Gist ID · 토큰 ----------
const kget = k => Keychain.contains(k) ? Keychain.get(k) : '';
const cleanId = v => { v = (v || '').trim(); const m = v.match(/[0-9a-f]{20,}/i); return m ? m[0] : v; };

async function creds() {
  if (config.runsInApp) {
    const a = new Alert();
    a.title = '단어장 연결';
    a.message = '단어장 앱 [설정 → 동기화]의 Gist ID와 토큰을 붙여넣으세요. 토큰은 비워도 되지만 넣으면 더 안정적이에요.';
    a.addTextField('Gist ID', kget(KEY));
    a.addSecureTextField('토큰 ghp_… (선택)', kget(KEY_T));
    a.addAction('저장');
    a.addCancelAction('취소');
    if ((await a.present()) === 0) {
      const id = cleanId(a.textFieldValue(0)), tok = a.textFieldValue(1).trim();
      if (id) Keychain.set(KEY, id);
      if (tok) Keychain.set(KEY_T, tok); else if (Keychain.contains(KEY_T)) Keychain.remove(KEY_T);
    }
  }
  return { id: cleanId(args.widgetParameter) || kget(KEY), tok: kget(KEY_T) };
}

// ---------- 데이터 (실패하면 마지막 캐시) ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'jlpt-widget-cache.json');
const REASON = { 401: '토큰이 맞지 않아요', 403: 'GitHub 요청 제한이에요. 토큰을 넣어주세요', 404: 'Gist ID를 찾을 수 없어요' };

async function loadData({ id, tok }) {
  try {
    const req = new Request('https://api.github.com/gists/' + id);
    req.headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'jlpt-words-widget' };
    if (tok) req.headers.Authorization = 'Bearer ' + tok;
    const g = await req.loadJSON();
    const code = req.response && req.response.statusCode;
    if (code && code !== 200) throw new Error(REASON[code] || ('오류 ' + code));
    const f = g.files && g.files[FILE];
    if (!f) throw new Error('Gist에 단어장 파일이 없어요');
    let txt = f.content;
    if (f.truncated) txt = await new Request(f.raw_url).loadString();
    const d = JSON.parse(txt);
    fm.writeString(cachePath, JSON.stringify(d));
    return d;
  } catch (e) {
    if (fm.fileExists(cachePath)) return JSON.parse(fm.readString(cachePath));
    return { error: e.message || String(e) };
  }
}

// ---------- 단어 고르기: 몰라요 > 헷갈려요 > 새 단어 > 알아요 ----------
const WEIGHT = { dont: 6, unsure: 4, new: 2, know: 1 };
function pick(words) {
  const ws = words.filter(w => w && w.w && w.m);
  if (!ws.length) return null;
  const total = ws.reduce((s, w) => s + WEIGHT[w.st || 'new'], 0);
  let r = Math.random() * total;
  for (const w of ws) { r -= WEIGHT[w.st || 'new']; if (r <= 0) return w; }
  return ws[ws.length - 1];
}

function dday(exam) {
  if (!exam) return '';
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const d = Math.round((new Date(exam + 'T00:00:00').getTime() - t.getTime()) / 864e5);
  if (isNaN(d)) return '';
  return d > 0 ? 'D-' + d : d === 0 ? 'D-day' : 'D+' + (-d);
}

const wordSize = (s, big) => {
  const n = [...s].length;
  if (big) return n <= 2 ? 46 : n <= 3 ? 40 : n <= 4 ? 34 : 26;
  return n <= 2 ? 36 : n <= 3 ? 30 : n <= 4 ? 26 : 20;
};

// ---------- 공통 ----------
function txt(parent, s, font, color, lines = 1) {
  s = String(s);
  if (font && font.fam) {
    const mw = font.maxW || MAXW, hex = HEX.get(color) || '#3a404c';
    const k = [font.fam, font.size, mw, lines, hex, s].join('|');
    if (MODE === 'collect') { NEED.push({ k, t: s, fam: font.fam, size: font.size, maxW: mw, lines, hex }); return parent.addText(s); }
    const r = R[k];
    if (r) {
      const i = parent.addImage(r.img);
      i.imageSize = new Size(r.w, r.h);
      i.tintColor = color;
      return i;
    }
  }
  const t = parent.addText(s);
  t.font = sysFont(font); t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.6;
  return t;
}

// 1차 실행에서 필요한 글자만 모으는 가짜 위젯
function recorder() {
  const o = {};
  return new Proxy(o, {
    get: (t, p) => {
      if (p === 'addText') return () => ({ centerAlignText() {}, leftAlignText() {}, rightAlignText() {} });
      if (p === 'addStack') return () => recorder();
      if (typeof p === 'string' && /^(add|layout|center|top|bottom|set)/.test(p)) return () => {};
      return t[p];
    },
    set: (t, p, v) => { t[p] = v; return true; }
  });
}

function withTimeout(p, ms) {
  return new Promise(res => {
    const t = new Timer(); t.timeInterval = ms; t.repeats = false;
    t.schedule(() => res(null));
    p.then(v => { t.invalidate(); res(v); }).catch(() => { t.invalidate(); res(null); });
  });
}

async function krFont() {
  const path = fm.joinPath(fm.documentsDirectory(), 'jlpt-kr.woff2');
  try {
    if (!fm.fileExists(path)) fm.write(path, await new Request(APP_URL + 'fonts/kr.woff2').load());
    return fm.read(path).toBase64String();
  } catch (e) { return ''; }
}

// 캔버스에 글자를 그려 PNG로 돌려받음 (WebView 안에서 실행)
function drawJS(items) {
  return `(async()=>{try{
const items=${JSON.stringify(items)},S=3,out=[];
const kr=items.filter(i=>i.fam==='kr').map(i=>i.t).join(''),jp=items.filter(i=>i.fam==='jp').map(i=>i.t).join('');
await Promise.all([kr&&document.fonts.load('40px KR',kr),jp&&document.fonts.load('40px "BIZ UDMincho"',jp)].map(p=>Promise.resolve(p).catch(()=>0)));
function wrap(x,t,mw,max){const res=[];let cur='';for(const ch of t){if(cur&&x.measureText(cur+ch).width>mw){const i=cur.lastIndexOf(' ');if(i>0){res.push(cur.slice(0,i));cur=cur.slice(i+1)+ch}else{res.push(cur);cur=ch}}else cur+=ch}if(cur)res.push(cur);
 if(res.length>max){res.length=max;let l=res[max-1];while(l&&x.measureText(l+'…').width>mw)l=l.slice(0,-1);res[max-1]=l+'…'}return res}
for(const it of items){
 const fam=it.fam==='jp'?'"BIZ UDMincho","Hiragino Mincho ProN",serif':'KR,sans-serif';
 const c=document.createElement('canvas'),x=c.getContext('2d'),mw=it.maxW*S;let size=it.size;
 const F=()=>{x.font=(size*S)+'px '+fam};F();
 let lines;
 if(it.lines===1){while(x.measureText(it.t).width>mw&&size>it.size*0.6){size-=0.5;F()}lines=[it.t]}else lines=wrap(x,it.t,mw,it.lines);
 const lh=Math.ceil(size*S*1.42),w=Math.min(mw,Math.max(1,...lines.map(l=>x.measureText(l).width)));
 c.width=Math.ceil(w)+S*2;c.height=lh*lines.length;F();x.fillStyle=it.hex;x.textBaseline='middle';
 lines.forEach((l,i)=>x.fillText(l,0,lh*i+lh/2));
 out.push({k:it.k,d:c.toDataURL('image/png').split(',')[1],w:c.width/S,h:c.height/S})}
completion(out)}catch(e){completion(null)}})()`;
}

async function renderAll(items) {
  if (!items.length) return {};
  const b64 = await krFont();
  if (!b64) return {};
  const jp = [...new Set(items.filter(i => i.fam === 'jp').map(i => i.t).join(''))].join('');
  const html = '<!doctype html><html><head><meta charset="utf-8">'
    + `<style>@font-face{font-family:KR;src:url(data:font/woff2;base64,${b64}) format('woff2')}</style>`
    + (jp ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=BIZ+UDMincho&text=${encodeURIComponent(jp)}">` : '')
    + '</head><body></body></html>';
  try {
    const wv = new WebView();
    const ok = await withTimeout(wv.loadHTML(html).then(() => true), 8000);
    if (!ok) return {};
    const out = await withTimeout(wv.evaluateJavaScript(drawJS(items), true), 8000);
    if (!Array.isArray(out)) return {};
    const r = {};
    for (const o of out) r[o.k] = { img: Image.fromData(Data.fromBase64String(o.d)), w: o.w, h: o.h };
    return r;
  } catch (e) { return {}; }
}
function header(w, dd) {
  const h = w.addStack();
  h.layoutHorizontally(); h.centerAlignContent();
  txt(h, 'jlpt words.', KR(10), C.faint);
  h.addSpacer();
  if (dd) txt(h, dd, KR(11), C.blue);
}
function statusDot(parent, w) {
  const s = parent.addStack();
  s.size = new Size(6, 6);
  s.backgroundColor = w.st ? C[w.st] : C.line;
}

// ---------- 크기별 ----------
function small(w, word, dd) {
  header(w, dd);
  w.addSpacer();
  const t = txt(w, word.w, JP(wordSize(word.w, false)), C.ink);
  if (word.r && word.r !== word.w) { w.addSpacer(2); txt(w, word.r, JP(11), C.sub); }
  w.addSpacer(6);
  const m = w.addStack(); m.layoutHorizontally(); m.centerAlignContent();
  statusDot(m, word); m.addSpacer(6);
  txt(m, word.m, KR(12, 122), C.ink, 2);
  w.addSpacer();
}

function medium(w, word, dd) {
  header(w, dd);
  w.addSpacer();
  const row = w.addStack();
  row.layoutHorizontally(); row.centerAlignContent();
  const l = row.addStack(); l.layoutVertically();
  txt(l, word.w, JP(wordSize(word.w, true), 140), C.ink);
  if (word.r && word.r !== word.w) { l.addSpacer(2); txt(l, word.r, JP(12, 140), C.sub); }
  row.addSpacer(18);
  const bar = row.addStack(); bar.size = new Size(1, 64); bar.backgroundColor = C.line;
  row.addSpacer(18);
  const r = row.addStack(); r.layoutVertically();
  const m = r.addStack(); m.layoutHorizontally(); m.centerAlignContent();
  statusDot(m, word); m.addSpacer(6);
  txt(m, word.m, KR(14, 150), C.ink, 2);
  if (word.ko) { r.addSpacer(3); txt(r, word.ko, KR(11), C.blue); }
  if (word.ex) { r.addSpacer(6); txt(r, word.ex, JP(11), C.sub, 2); }
  row.addSpacer();
  w.addSpacer();
}

function large(w, word, dd) {
  header(w, dd);
  w.addSpacer();
  txt(w, word.w, JP(wordSize(word.w, true) + 14), C.ink);
  if (word.r && word.r !== word.w) { w.addSpacer(4); txt(w, word.r, JP(15), C.sub); }
  w.addSpacer(14);
  const m = w.addStack(); m.layoutHorizontally(); m.centerAlignContent();
  statusDot(m, word); m.addSpacer(8);
  txt(m, word.m, KR(17, 305), C.ink, 2);
  if (word.ko) { w.addSpacer(4); txt(w, word.ko, KR(12), C.blue); }
  if (word.ex) {
    w.addSpacer(14);
    txt(w, word.ex, JP(14), C.ink, 3);
    if (word.exm) { w.addSpacer(2); txt(w, word.exm, KR(11), C.sub, 2); }
  }
  w.addSpacer();
}

// 잠금 화면
function accessory(w, fam, word, dd) {
  if (fam === 'accessoryInline') {
    txt(w, [dd, word ? word.w + ' ' + word.m : ''].filter(Boolean).join(' · '), KR(12), Color.white());
    return;
  }
  if (fam === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const n = dd === 'D-day' ? '0' : dd.replace(/^D[-+]/, '');
    const a = txt(w, dd.startsWith('D+') ? 'D+' : 'D-', KR(10), Color.white()); a.centerAlignText();
    const b = txt(w, n || '–', Font.mediumSystemFont(15), Color.white()); b.centerAlignText();
    return;
  }
  // accessoryRectangular
  if (dd) txt(w, dd, Font.mediumSystemFont(12), Color.white());
  if (word) {
    txt(w, word.w + (word.r && word.r !== word.w ? '  ' + word.r : ''), JP(15), Color.white());
    txt(w, word.m, KR(12), Color.white());
  }
}

function message(w, s) {
  header(w, '');
  w.addSpacer();
  txt(w, s, KR(12), C.sub, 4);
  w.addSpacer();
}

// ---------- 실행 ----------
const fam = config.widgetFamily || 'medium';
const w = new ListWidget();
w.url = APP_URL;
w.refreshAfterDate = new Date(Date.now() + REFRESH_MIN * 60e3);

const cr = await creds();
const res = cr.id ? await loadData(cr) : null;
const err = res && res.error;
const data = res && !err ? res : null;
const word = data && Array.isArray(data.words) ? pick(data.words) : null;
const dd = data ? dday(data.exam) : '';

if (fam.startsWith('accessory')) {
  accessory(w, fam, word, dd);
} else {
  w.backgroundColor = C.bg;
  w.setPadding(14, 16, 14, 16);
  if (!cr.id) message(w, 'Scriptable 앱에서 이 스크립트를 한 번 실행해 Gist ID를 입력하세요.');
  else if (!data) message(w, '불러오지 못했어요 · ' + (err || '인터넷 연결을 확인하세요'));
  else if (!word) message(w, '아직 단어가 없어요.');
  else {
    const lay = t => fam === 'small' ? small(t, word, dd) : (fam === 'large' || fam === 'extraLarge') ? large(t, word, dd) : medium(t, word, dd);
    MAXW = fam === 'small' ? 136 : fam === 'medium' ? 160 : 320;
    MODE = 'collect'; lay(recorder());
    MODE = 'live'; R = await renderAll(NEED);
    lay(w);
  }
}

if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
