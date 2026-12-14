// jlpt words. — 홈 화면 위젯 (Scriptable)
// 단어 1개 + 시험 D-day. 앱의 Gist 동기화 데이터를 읽어요.
// 처음 한 번 Scriptable 앱에서 실행해 Gist ID를 입력하세요.

const APP_URL = 'https://hysdllover.github.io/jlpt/';
const FILE = 'jlpt-words.json';
const KEY = 'jlpt.gist';
const REFRESH_MIN = 30;

const C = {
  bg: Color.dynamic(new Color('#f2f1ed'), new Color('#23262c')),
  ink: Color.dynamic(new Color('#3a404c'), new Color('#e3e5e9')),
  sub: Color.dynamic(new Color('#7d8594'), new Color('#9aa1ad')),
  faint: Color.dynamic(new Color('#a9afba'), new Color('#6b7280')),
  blue: Color.dynamic(new Color('#5f6f86'), new Color('#9fb0c7')),
  line: Color.dynamic(new Color('#d6d9df'), new Color('#3a3f48')),
  dont: new Color('#8a525c'), unsure: new Color('#9a8762'), know: new Color('#5d7d84')
};
const JP = s => Font.custom('HiraMinProN-W3', s);
const KR = s => Font.lightSystemFont(s);

// ---------- Gist ID ----------
async function gistId() {
  const p = (args.widgetParameter || '').trim();
  if (p) return p;
  if (Keychain.contains(KEY) && !config.runsInApp) return Keychain.get(KEY);
  if (config.runsInApp) {
    const a = new Alert();
    a.title = 'Gist ID';
    a.message = '단어장 앱 [설정 → 동기화]의 Gist ID를 붙여넣으세요.';
    a.addTextField('Gist ID', Keychain.contains(KEY) ? Keychain.get(KEY) : '');
    a.addAction('저장');
    a.addCancelAction('취소');
    if ((await a.present()) === 0) {
      const v = a.textFieldValue(0).trim();
      if (v) { Keychain.set(KEY, v); return v; }
    }
    return Keychain.contains(KEY) ? Keychain.get(KEY) : '';
  }
  return '';
}

// ---------- 데이터 (실패하면 마지막 캐시) ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'jlpt-widget-cache.json');

async function loadData(id) {
  try {
    const req = new Request('https://api.github.com/gists/' + id);
    req.headers = { Accept: 'application/vnd.github+json' };
    const g = await req.loadJSON();
    const f = g.files && g.files[FILE];
    if (!f) throw new Error('no file');
    let txt = f.content;
    if (f.truncated) txt = await new Request(f.raw_url).loadString();
    const d = JSON.parse(txt);
    fm.writeString(cachePath, JSON.stringify(d));
    return d;
  } catch (e) {
    if (fm.fileExists(cachePath)) return JSON.parse(fm.readString(cachePath));
    return null;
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
  const t = parent.addText(s);
  t.font = font; t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.6;
  return t;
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
  txt(m, word.m, KR(12), C.ink, 2);
  w.addSpacer();
}

function medium(w, word, dd) {
  header(w, dd);
  w.addSpacer();
  const row = w.addStack();
  row.layoutHorizontally(); row.centerAlignContent();
  const l = row.addStack(); l.layoutVertically();
  txt(l, word.w, JP(wordSize(word.w, true)), C.ink);
  if (word.r && word.r !== word.w) { l.addSpacer(2); txt(l, word.r, JP(12), C.sub); }
  row.addSpacer(18);
  const bar = row.addStack(); bar.size = new Size(1, 64); bar.backgroundColor = C.line;
  row.addSpacer(18);
  const r = row.addStack(); r.layoutVertically();
  const m = r.addStack(); m.layoutHorizontally(); m.centerAlignContent();
  statusDot(m, word); m.addSpacer(6);
  txt(m, word.m, KR(14), C.ink, 2);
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
  txt(m, word.m, KR(17), C.ink, 2);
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

const id = await gistId();
const data = id ? await loadData(id) : null;
const word = data && Array.isArray(data.words) ? pick(data.words) : null;
const dd = data ? dday(data.exam) : '';

if (fam.startsWith('accessory')) {
  accessory(w, fam, word, dd);
} else {
  w.backgroundColor = C.bg;
  w.setPadding(14, 16, 14, 16);
  if (!id) message(w, 'Scriptable 앱에서 이 스크립트를 한 번 실행해 Gist ID를 입력하세요.');
  else if (!data) message(w, '단어장을 불러오지 못했어요. Gist ID와 인터넷 연결을 확인하세요.');
  else if (!word) message(w, '아직 단어가 없어요.');
  else if (fam === 'small') small(w, word, dd);
  else if (fam === 'large' || fam === 'extraLarge') large(w, word, dd);
  else medium(w, word, dd);
}

if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
