const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const LS='jlpt.data.v1',DAY=864e5,FN='jlpt-words.json';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),1600)}

/* ---------- data ---------- */
function load(){try{const d=JSON.parse(localStorage.getItem(LS));if(d&&Array.isArray(d.words))return Object.assign({deleted:{},exam:'2027-07-04',examU:0},d)}catch(e){}return{words:[],deleted:{},exam:'2027-07-04',examU:0,updatedAt:0}}
let S=load();
function persist(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){toast('저장 공간이 부족해요')}}
function save(){S.updatedAt=Date.now();persist();queueSync()}
const byId=id=>S.words.find(w=>w.id===id);

/* ---------- 가나 → 한글 발음 ---------- */
const KB='あいうえおかきくけこがぎぐげごさしすせそざじずぜぞたちつてとだぢづでどなにぬねのはひふへほばびぶべぼぱぴぷぺぽまみむめもやゆよらりるれろわをゔぁぃぅぇぉゃゅょゎ';
const KH='아이우에오카키쿠케코가기구게고사시스세소자지즈제조타치츠테토다지즈데도나니누네노하히후헤호바비부베보파피푸페포마미무메모야유요라리루레로와오부아이우에오야유요와';
const KM={};[...KB].forEach((k,i)=>KM[k]=[...KH][i]);
const toHira=s=>s.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
const dec=h=>{const c=h.charCodeAt(0)-0xAC00;return[Math.floor(c/588),Math.floor(c%588/28),c%28]};
const com=(a,b,c=0)=>String.fromCharCode(0xAC00+a*588+b*28+c);
/* 예전 표기: 직접 고친 발음인지 가려내는 데만 씀 */
function oldKo(src){
  src=src||'';const s=toHira(src),out=[];
  for(let i=0;i<s.length;i++){
    const ch=s[i],nx=s[i+1];
    if(ch==='っ'||ch==='ん'){
      const j=ch==='っ'?19:4,p=out[out.length-1];
      if(p&&/[가-힣]/.test(p)&&dec(p)[2]===0){const[a,b]=dec(p);out[out.length-1]=com(a,b,j)}
      else out.push(ch==='っ'?'ㅅ':'ㄴ');
      continue}
    if(ch==='ー'){out.push('-');continue}
    const h=KM[ch];
    if(!h){out.push(src[i]);continue}
    if(nx&&'ゃゅょ'.includes(nx)&&'きぎしじちぢにひびぴみり'.includes(ch)){
      const[a]=dec(h),k='ゃゅょ'.indexOf(nx);
      out.push(com(a,(a===12||a===14)?[0,13,8][k]:[2,17,12][k]));i++;continue}
    if(nx&&'ぁぃぅぇぉ'.includes(nx)&&!'ぁぃぅぇぉゃゅょゎ'.includes(ch)){
      const[a,b]=dec(h),k='ぁぃぅぇぉ'.indexOf(nx);
      out.push(com(a,(b===13&&ch!=='ゔ')?[9,16,13,15,14][k]:[0,20,13,5,8][k]));i++;continue}
    out.push(h)}
  return out.join('')}
/* 새 표기: 장음은 -, っ·ん은 뒤 소리에 맞춘 받침 (참고서와 같음) */
const VW={};[['あかがさざただなはばぱまやらわぁゃゎ','a'],['いきぎしじちぢにひびぴみりぃ','i'],['うくぐすずつづぬふぶぷむゆるぅゅゔ','u'],['えけげせぜてでねへべぺめれぇ','e'],['おこごそぞとどのほぼぽもよろをぉょ','o']].forEach(([k,v])=>[...k].forEach(c=>VW[c]=v));
const VK={a:'아',i:'이',u:'우',e:'에',o:'오'};
const VERBU=new Set('すう くう ぬう おもう ひろう まよう さそう'.split(' '));
const LONGX={みずうみ:'미즈우미',こんにちは:'콘니치와',こんばんは:'콤방와'};
function kana2ko(src,w){
  src=(src||'').trim();const s=toHira(src);if(LONGX[s])return LONGX[s];
  const verb=/[一-龯々]う$/.test(w||'')||VERBU.has(s),out=[];let pv='';
  const fin=j=>{let p=out[out.length-1];if(p&&/[가-힣]/.test(p)&&dec(p)[2]===0){const[a,b]=dec(p);out[out.length-1]=com(a,b,j)}else out.push(['ㄱ','ㄴ','ㅁ','ㅂ','ㅅ','ㅇ'][[1,4,16,17,19,21].indexOf(j)])};
  for(let i=0;i<s.length;i++){
    const ch=s[i],nx=s[i+1]||'';
    if(ch==='|'){pv='';continue}
    if(ch==='っ'){fin('かきくけこがぎぐげご'.includes(nx)&&nx?1:'ぱぴぷぺぽばびぶべぼ'.includes(nx)&&nx?17:19);pv='';continue}
    if(ch==='ん'){fin('ばびぶべぼぱぴぷぺぽまみむめも'.includes(nx)&&nx?16:'かきくけこがぎぐげご'.includes(nx)&&nx?21:4);pv='';continue}
    const clip=nx==='ん'||nx==='っ';
    if(ch==='ー'){out.push(clip&&pv?VK[pv]:'-');pv=clip?pv:'';continue}
    const lg=pv&&((ch==='う'&&'ou'.includes(pv))||(ch==='い'&&'ei'.includes(pv))||(ch==='お'&&pv==='o')||(ch==='え'&&pv==='e')||(ch==='あ'&&pv==='a'));
    if(lg&&!clip&&!(verb&&ch==='う'&&i===s.length-1)){out.push('-');pv='';continue}
    const h=KM[ch];
    if(!h){out.push(src[i]);pv='';continue}
    if(nx&&'ゃゅょ'.includes(nx)&&'きぎしじちぢにひびぴみり'.includes(ch)){
      const[a]=dec(h),k='ゃゅょ'.indexOf(nx);
      out.push(com(a,(a===12||a===14)?[0,13,8][k]:[2,17,12][k]));pv='auo'[k];i++;continue}
    if(nx&&'ぁぃぅぇぉ'.includes(nx)&&!'ぁぃぅぇぉゃゅょゎ'.includes(ch)){
      const[a,b]=dec(h),k='ぁぃぅぇぉ'.indexOf(nx);
      out.push(com(a,(b===13&&ch!=='ゔ')?[9,16,13,15,14][k]:[0,20,13,5,8][k]));pv='aiueo'[k];i++;continue}
    out.push(h);pv=VW[ch]||''}
  let o=out.join('');
  if(/[^く]さん$/.test(w||'')&&w.length>2)o=o.replace(/산$/,'상');
  return o}
/* 예문 발음: 조사 は·へ는 와·에로 */
const exKo=t=>(t||'').split(/[ 　]+/).map(x=>{
  const m=x.match(/^(.*?)([。、.,!?！？]*)$/),b=m[1];
  const y=b.length>1&&b!=='はは'&&/[はへ]$/.test(b)?b.slice(0,-1)+(b.endsWith('は')?'わ':'|え'):b;
  return kana2ko(y)+m[2].replace(/。/g,'.').replace(/、/g,',')}).join(' ');
const isKana=s=>/^[぀-ヿ\s]+$/.test(s||'');
const hasKata=s=>/[ァ-ヺ]/.test(s||'');

/* ---------- 읽기 분류 ---------- */
const KJ=/[一-龯々]/;
const SPX=new Set('今日きょう 明日あした 明日あす 昨日きのう 一昨日おととい 明後日あさって 今朝けさ 今年ことし 大人おとな 一人ひとり 二人ふたり 友達ともだち 上手じょうず 下手へた 時計とけい 部屋へや 眼鏡めがね 果物くだもの 八百屋やおや 真面目まじめ 真っ赤まっか 真っ青まっさお 風邪かぜ 梅雨つゆ 吹雪ふぶき 浴衣ゆかた 田舎いなか 景色けしき 土産みやげ お土産おみやげ 七夕たなばた 迷子まいご 息子むすこ 二十歳はたち 二十日はつか 一日ついたち お父さんおとうさん お母さんおかあさん お兄さんおにいさん お姉さんおねえさん 伯父おじ 叔父おじ 伯母おば 叔母おば 笑顔えがお 芝生しばふ 足袋たび 白髪しらが 仮名かな 日本にほん'.split(' '));
const DK={},HP={は:'ぱ',ひ:'ぴ',ふ:'ぷ',へ:'ぺ',ほ:'ぽ'};[...'かきくけこさしすせそたちつてとはひふへほ'].forEach((c,i)=>DK[c]=[...'がぎぐげござじずぜぞだぢづでどばびぶべぼ'][i]);
const RC={};
function kr(c){
  if(RC[c])return RC[c];const d=KRD[c];if(!d)return null;
  const v=l=>{const o=new Set();l.split(',').forEach(x=>{if(!x)return;[x,DK[x[0]]&&DK[x[0]]+x.slice(1),HP[x[0]]&&HP[x[0]]+x.slice(1)].forEach(q=>{if(!q)return;o.add(q);if(q.length>1&&/[つちくき]$/.test(q))o.add(q.slice(0,-1)+'っ')})});return o};
  const[a,b]=d.split('|');return RC[c]=[v(a),v(b)]}
function yomi(w,r){
  w=(w||'').replace(/[~〜～]/g,'');r=toHira((r||'').replace(/[~〜～]/g,''));
  if(!KJ.test(w))return'가나';
  if(!r)return'';
  if(SPX.has(w+r))return SPXN.has(w+r)?'음독':'특수';
  const cs=[...w],L=cs.length;let best=null,nodata=false;
  const run=cs.map((c,i)=>KJ.test(c)&&((i&&KJ.test(cs[i-1]))||(i<L-1&&KJ.test(cs[i+1]))));
  const go=(i,p,t,cost)=>{
    if(best&&cost>=best[1])return;
    if(i===L){if(p===r.length){const mix=new Set(t).size>1;const c=cost+(mix?.4:0);if(!best||c<best[1])best=[t,c]}return}
    const c=cs[i];
    if(KJ.test(c)){const d=kr(c==='々'&&i?cs[i-1]:c);if(!d){nodata=true;return}
      for(let n=1;n<6&&p+n<=r.length;n++){const q=r.slice(p,p+n);
        if(d[0].has(q))go(i+1,p+n,t+'O',cost+(run[i]?0:1));
        if(d[1].has(q))go(i+1,p+n,t+'K',cost+(run[i]?1:0))}}
    else if(toHira(c)===r[p])go(i+1,p+1,t,cost)};
  go(0,0,'',0);
  if(!best)return nodata?'':'특수';
  const t=new Set(best[0]);return t.size>1?'섞임':t.has('O')?'음독':'훈독'}
const SPXN=new Set(['日本にほん']);
const YC={};
const yo=w=>{if(w.k)return w.k;const k=w.w+'|'+w.r;return k in YC?YC[k]:(YC[k]=yomi(w.w,w.r))};

/* ---------- 예상 급수 ---------- */
const LX={},LR={};
for(const n of['5','4','3'])LVD[n].split(';').forEach(x=>{const[a,b]=x.split('|');if(b&&!(b+'|'+a in LX))LX[b+'|'+a]='N'+n;if(!(a in LR))LR[a]='N'+n});
LX['日本|にほん']='N5';
function estLv(w,r){
  const c=x=>(x||'').replace(/[~〜～]/g,'').trim();w=c(w);r=c(r)||(isKana(w)?w:'');
  for(const e of['','する','だ','な']){
    if(e&&!(w.endsWith(e)&&w.length>e.length))continue;
    const a=e?w.slice(0,-e.length):w,b=e?(r.endsWith(e)?r.slice(0,-e.length):r):r;
    if(LX[a+'|'+b])return LX[a+'|'+b];
    if(isKana(a)&&LR[a])return LR[a]}
  return''}

/* ---------- 발음 표기 맞추기 · 묶음 예문 채우기 (여러 번 해도 같음) ---------- */
function upgrade(){
  let n=0;
  for(const w of S.words){
    const nk=kana2ko(w.r||w.w,w.w);
    if(w.ko!==nk&&(!w.ko||w.ko===oldKo(w.r||w.w))){w.ko=nk;n++}
    const e=EXD[w.w];
    if(e&&!w.exa&&!w.ex&&!w.exm&&PKR[w.w]===(w.r||w.w)){w.ex=e[0];w.exr=e[1];w.exm=e[2];w.exa=1;n++}}
  return n}
const PKR={"あかるい":"あかるい","あつい":"あつい","あびる":"あびる","うすい":"うすい","あける":"あける","アパート":"アパート","いっぱいだ":"いっぱいだ","かるい":"かるい","こまる":"こまる","かける":"かける","くすり":"くすり","さく":"さく","しんごう":"しんごう","さいふ":"さいふ","~さつ":"~さつ","すう":"すう","せんたくする":"せんたくする","たいへんだ":"たいへんだ","チケット":"チケット","とおい":"とおい","つめたい":"つめたい","でんき":"でんき","ぬぐ":"ぬぐ","にぎやかだ":"にぎやかだ","は":"は","はく":"はく","~ひき":"~ひき","へただ":"へただ","~はい":"~はい","ぼうし":"ぼうし","まっすぐ":"まっすぐ","りょこうする":"りょこうする","わすれる":"わすれる","わたす":"わたす","同じだ":"おなじだ","切る":"きる","九時半":"くじはん","グラム":"グラム","カメラ":"カメラ","カレンダー":"カレンダー","口":"くち","子ども":"こども","シャワー":"シャワー","試合":"しあい","進む":"すすむ","スポーツ":"スポーツ","デパート":"デパート","タクシー":"タクシー","テキスト":"テキスト","何":"なん","パーティー":"パーティー","バス":"バス","ハンカチ":"ハンカチ","窓":"まど","六日":"むいか","八日":"ようか","ラジオ":"ラジオ","ラジカセ":"ラジカセ","後":"あと","入り口":"いりぐち","多い":"おおい","朝":"あさ","一週間":"いっしゅうかん","大きな":"おおきな","風":"かぜ","九十人":"きゅうじゅうにん","書く":"かく","聞く":"きく","教室":"きょうしつ","銀行":"ぎんこう","午前中":"ごぜんちゅう","今年":"ことし","三分":"さんぷん","下":"した","食堂":"しょくどう","新聞":"しんぶん","先週":"せんしゅう","外":"そと","先":"さき","時間":"じかん","七月":"しちがつ","白い":"しろい","大学":"だいがく","電話":"でんわ","食べる":"たべる","手紙":"てがみ","十日":"とおか","二冊":"にさつ","二百かい":"にひゃっかい","七日":"なのか","二時間半":"にじかんはん","新しい":"あたらしい","五日":"いつか","下りる":"おりる","学生":"がくせい","七千円":"ななせんえん","休み":"やすみ","六番":"ろくばん","間":"あいだ","言う":"いう","五つ":"いつつ","お金":"おかね","雨":"あめ","犬":"いぬ","九千円":"きゅうせんえん","車":"くるま","元気だ":"げんきだ","九つ":"ここのつ","今週":"こんしゅう","魚":"さかな","三本":"さんぼん","雑誌":"ざっし","先月":"せんげつ","電車":"でんしゃ","友だち":"ともだち","中":"なか","二万円":"にまんえん","西がわ":"にしがわ","半分":"はんぶん","東口":"ひがしぐち","話す":"はなす","東がわ":"ひがしがわ","南がわ":"みなみがわ","見る":"みる","三つ":"みっつ","耳":"みみ","六つ":"むっつ","八つ":"やっつ","おもい":"おもい","おぼえる":"おぼえる","およぐ":"およぐ","~かい":"~かい","かかる":"かかる","かぶる":"かぶる","かいだん":"かいだん","かぎ":"かぎ","かど":"かど","くらい":"くらい","さとう":"さとう","しつもんする":"しつもんする","じょうずだ":"じょうずだ","じしょ":"じしょ","しまる":"しまる","しゅくだい":"しゅくだい","じょうぶだ":"じょうぶだ","そうじ":"そうじ","ちかい":"ちかい","つかれる":"つかれる","とる":"とる","ならう":"ならう","ふく":"ふく","~まい":"~まい","まがる":"まがる","みじかい":"みじかい","みがく":"みがく","今":"いま","エアコン":"エアコン","エレベーター":"エレベーター","チョコレート":"チョコレート","ナイフ":"ナイフ","名前":"なまえ","メートル":"メートル","ラーメン":"ラーメン","レストラン":"レストラン","ワイシャツ":"ワイシャツ"};

/* ---------- 듣기 ---------- */
const TTS='speechSynthesis' in window;
function say(t){
  if(!TTS){toast('이 기기에서는 음성을 쓸 수 없어요');return}
  t=(t||'').replace(/[~〜～]/g,'').replace(/[ 　]+/g,'').trim();if(!t)return;
  const y=window.speechSynthesis,u=new SpeechSynthesisUtterance(t),vs=y.getVoices(),v=vs.find(x=>/^ja/i.test(x.lang));
  if(vs.length&&!v){toast('기기에 일본어 음성이 없어요');return}
  u.lang='ja-JP';if(v)u.voice=v;u.rate=.85;y.cancel();y.speak(u)}
const sayW=w=>say(w.r||w.w);

/* ---------- 복습 간격 ---------- */
const IV=[0,1,2,4,7,15,30];
function rate(w,r){
  const t=today();
  if(r==='know'){w.box=Math.min((w.box||0)+1,6);w.due=t+IV[w.box]*DAY}
  else if(r==='unsure'){w.box=Math.max(1,(w.box||1)-1);w.due=t+DAY}
  else{w.box=0;w.due=t}
  w.st=r;w.seen=(w.seen||0)+1;w.u=Date.now()}
const isDue=w=>!w.due||w.due<=today();

/* ---------- 헤더 ---------- */
function renderHead(){
  const n=S.words.length,k=S.words.filter(w=>w.st==='know').length,due=S.words.filter(isDue).length;
  $('#stat').textContent=n?`${n}개 · 알아요 ${k} · 복습 ${due}`:'';
  const d=Math.round((new Date(S.exam+'T00:00:00').getTime()-today())/DAY);
  $('#dday').textContent=isNaN(d)?'':d>0?`D-${d}`:d===0?'D-day':`D+${-d}`}

/* ---------- 단어장 ---------- */
const F={q:'',lv:'all',st:'all',yo:'all',kata:'all',sort:'new'};
function filtered(){
  const q=F.q.trim().toLowerCase();
  let ws=S.words.filter(w=>{
    if(F.lv!=='all'&&w.lv!==F.lv)return false;
    if(F.st!=='all'&&(w.st||'new')!==F.st)return false;
    if(F.yo!=='all'&&yo(w)!==F.yo)return false;
    if(F.kata==='kata'&&!hasKata(w.w))return false;
    if(q&&![w.w,w.r,w.ko,w.m].some(x=>(x||'').toLowerCase().includes(q)))return false;
    return true});
  ws.sort(F.sort==='new'?(a,b)=>(b.c||0)-(a.c||0):(a,b)=>(a.r||a.w).localeCompare(b.r||b.w,'ja'));
  return ws}
const PICK=new Set();
function renderList(){
  const ws=filtered();
  $('#count').textContent=`${ws.length}개`;
  $('#list').innerHTML=ws.length?ws.map(w=>`<div class="row${PICK.has(w.id)?' sel':''}" data-id="${w.id}"><i class="dot ${w.st||''}"></i>
    <div><div class="jp ww">${esc(w.w)}</div>${w.r&&w.r!==w.w?`<div class="jp rd">${esc(w.r)}</div>`:''}</div>
    <div><div class="mm">${esc(w.m)}</div><div class="kk">${esc(w.ko)}</div></div><div class="lvl">${esc(w.lv)}<b>${esc(yo(w))}</b></div></div>`).join('')
    :`<p class="empty">${S.words.length?'조건에 맞는 단어가 없어요.':'공부하면서 [추가]로 단어를 넣어주세요.'}</p>`}
$('#q').addEventListener('input',e=>{F.q=e.target.value;renderList()});
$('#list').addEventListener('click',e=>{const r=e.target.closest('.row');if(!r)return;if(document.body.classList.contains('pick'))pick(r);else openSheet(r.dataset.id)});
$('#sortBtn').onclick=()=>{F.sort=F.sort==='new'?'kana':'new';$('#sortBtn').textContent=F.sort==='new'?'최근 추가순':'あいうえお순';renderList()};

/* chips */
const C={clv:'all',cyo:'all',ckata:'all',face:'word'};
$$('.chips').forEach(g=>g.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  g.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  const k=g.dataset.g,v=b.dataset.v;
  if(k in F){F[k]=v;renderList()}else{C[k]=v;if(k==='face')renderCard();else startSession()}}));

/* ---------- 인쇄 ---------- */
let pmode='list';
function buildPrint(){
  if(pmode==='write'){$('#print').innerHTML=buildWrite();return}
  const ws=filtered(),d=new Date(),head=`<h3>jlpt words.</h3><div class="pm">${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()} · ${ws.length}개${pmode==='test'?' · 테스트':''}</div>`;
  $('#print').innerHTML=pmode==='test'
  ?`${head}<table class="test"><thead><tr><th>No.</th><th class="w1">단어</th><th class="w2">읽기</th><th>뜻</th></tr></thead><tbody>${
    ws.map((w,i)=>`<tr><td class="n">${i+1}</td><td class="jp">${esc(w.w)}</td><td></td><td></td></tr>`).join('')}</tbody></table>`
  :`${head}<table><thead><tr><th>No.</th><th>단어</th><th>읽기</th><th>발음</th><th>뜻</th><th>레벨</th></tr></thead><tbody>${
    ws.map((w,i)=>`<tr><td class="n">${i+1}</td><td class="jp">${esc(w.w)}</td><td class="jp">${esc(w.r)}</td><td>${esc(w.ko)}</td><td>${esc(w.m)}</td><td>${esc(w.lv)}</td></tr>`).join('')}</tbody></table>`}
window.addEventListener('beforeprint',buildPrint);
/* 인쇄 창이 떠 있는 동안 다시 그려도 같은 내용이 나오도록, 다음에 화면을 만질 때 되돌림 */
window.addEventListener('pointerdown',()=>{pmode='list';setPage(false)},true);
$('#printBtn').onclick=()=>{pmode='list';buildPrint();window.print()};
$('#printTest').onclick=()=>{pmode='test';buildPrint();window.print()};

/* ---------- 쓰기 연습지 (A5 두 쪽을 A4 가로에) ---------- */
function setPage(on){let e=$('#pgs');if(on&&!e){e=document.createElement('style');e.id='pgs';e.textContent='@page{size:A4 landscape;margin:0}';document.head.append(e)}else if(!on&&e)e.remove()}
const kjOf=ws=>{const m=new Map();ws.forEach(w=>[...w.w].forEach(c=>{if(KJ.test(c)&&c!=='々'){if(!m.has(c))m.set(c,[]);m.get(c).push(w)}}));return m};
const picked=()=>S.words.filter(w=>PICK.has(w.id));
function pickInfo(){const ws=picked();$('#pickN').textContent=ws.length?`단어 ${ws.length}개 · 한자 ${kjOf(ws).size}자`:'연습할 단어를 고르세요'}
function pick(r){const id=r.dataset.id;PICK.has(id)?PICK.delete(id):PICK.add(id);r.classList.toggle('sel',PICK.has(id));pickInfo()}
function pickMode(on){document.body.classList.toggle('pick',on);if(!on)PICK.clear();renderList();pickInfo()}
$('#pickBtn').onclick=()=>pickMode(!document.body.classList.contains('pick'));
$('#pickEnd').onclick=()=>pickMode(false);
$('#pickAll').onclick=()=>{const v=filtered(),all=v.every(w=>PICK.has(w.id));v.forEach(w=>all?PICK.delete(w.id):PICK.add(w.id));renderList();pickInfo()};
$('#pickGo').onclick=()=>{if(!kjOf(picked()).size){toast(PICK.size?'고른 단어에 한자가 없어요':'단어를 먼저 골라주세요');return}pmode='write';setPage(true);buildPrint();window.print()};
function buildWrite(){
  const V='viewBox="0 0 1090 1090"',d=new Date(),ps=[],hole=`<svg class="hole" viewBox="0 0 52 2100">${[320,510,700,1400,1590,1780].map(y=>`<circle cx="26" cy="${y}" r="25"/>`).join('')}</svg>`;
  const it=[...kjOf(picked())].map(([c,ws])=>{
    const k=(KVG[c]||'').split('|').filter(Boolean),all=(x='')=>k.length?k.map(p=>`<path d="${p}"${x}/>`).join(''):`<text x="545" y="870"${x}>${c}</text>`;
    const st=k.map((_,i)=>`<svg ${V}>${k.slice(0,i+1).map((p,j)=>`<path d="${p}" class="${j===i?'n':'o'}"/>`).join('')}</svg>`).join('');
    const cs=Array.from({length:10},(_,i)=>`<svg ${V}><path class="g" d="M545 0V1090M0 545H1090"/>${i<3?all(' class="tr"'):''}</svg>`).join('');
    return`<div class="kj"><svg class="md" ${V}>${all()}</svg><div><div class="rds">${k.length?`<u>${k.length}획</u>`:''}${ws.slice(0,2).map(w=>`<span class="jp">${esc(w.w)}</span><i>${esc(w.ko)}</i>${esc(w.m)}`).join(' &nbsp; ')}</div><div class="st">${st}</div></div><div class="cs">${cs}</div></div>`});
  for(let i=0;i<it.length;i+=6)ps.push(`<div class="wp">${hole}<div class="wh">한자 쓰기<span>${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()} · ${i/6+1}/${Math.ceil(it.length/6)}</span></div>${it.slice(i,i+6).join('')}<div class="cr">획순: KanjiVG, Ulrich Apel, CC BY-SA 3.0</div></div>`);
  let h='';for(let i=0;i<ps.length;i+=2)h+=`<div class="wk">${ps[i]}${ps[i+1]||''}</div>`;return h}

/* ---------- 카드 ---------- */
let Q=[],cur=null,flipped=false,done=0,free=false;
function pool(){return S.words.filter(w=>(C.clv==='all'||w.lv===C.clv)&&(C.cyo==='all'||yo(w)===C.cyo)&&(C.ckata==='all'||hasKata(w.w)))}
const ord={dont:0,unsure:1,new:2,know:3};
function startSession(all=false){
  free=all;done=0;flipped=false;
  let ws=pool();
  if(all){ws=ws.slice();for(let i=ws.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ws[i],ws[j]]=[ws[j],ws[i]]}}
  else ws=ws.filter(isDue).sort((a,b)=>(ord[a.st||'new']-ord[b.st||'new'])||((a.box||0)-(b.box||0)));
  Q=ws.map(w=>w.id);next()}
function next(){
  flipped=false;
  while(Q.length&&!byId(Q[0]))Q.shift();
  cur=Q.length?Q[0]:null;renderCard()}
function renderCard(){
  const box=$('#cardbox');
  if(!S.words.length){box.innerHTML='<p class="done">아직 단어가 없어요.<br>[추가]에서 공부한 단어를 넣어주세요.</p>';return}
  const w=cur&&byId(cur);
  if(!w){box.innerHTML=`<div class="done">${free?'전체 카드를 다 봤어요.':done?`오늘 복습 끝 · ${done}장`:'오늘 복습할 단어가 없어요.'}<br><button class="btn" id="allBtn">전체 섞어서 보기</button></div>`;
    $('#allBtn').onclick=()=>startSession(true);return}
  const front=C.face==='word'?`<div class="front jp">${esc(w.w)}</div>`:`<div class="front kr">${esc(w.m)}</div>`;
  const back=C.face==='word'
    ?`${w.r&&w.r!==w.w?`<div class="r jp">${esc(w.r)}</div>`:''}<div class="ko">${esc(w.ko)}${yo(w)?' · '+esc(yo(w)):''}</div><div class="m">${esc(w.m)}</div>`
    :`<div class="r jp" style="font-size:30px">${esc(w.w)}</div>${w.r&&w.r!==w.w?`<div class="r jp">${esc(w.r)}</div>`:''}<div class="ko">${esc(w.ko)}${yo(w)?' · '+esc(yo(w)):''}</div>`;
  const er=w.exr||(w.ex&&!KJ.test(w.ex)&&/[ 　]/.test(w.ex.trim())?w.ex:'');
  const ex=w.ex?`<div class="ex jp">${esc(w.ex)}</div>${w.exr?`<div class="exr jp">${esc(w.exr)}</div>`:''}${er?`<div class="exk">${esc(exKo(er))}</div>`:''}${w.exm?`<div class="exm">${esc(w.exm)}</div>`:''}`:'';
  const sy=TTS?`<div><button class="say" data-s="w">단어 듣기</button>${w.ex?'<button class="say" data-s="e">예문 듣기</button>':''}</div>`:'';
  box.innerHTML=`<div class="cprog"><span>${free?'전체 보기':'오늘 복습'}</span><span>남은 ${Q.length} · 본 ${done}</span></div>
   <div class="card${flipped?' flip':''}" id="card"><span class="lv">${esc(w.lv)}</span><span class="box">${'·'.repeat((w.box||0)+1)}</span>
   ${front}<div class="back">${back}${ex}${sy}</div>${flipped?'':'<span class="hint">탭해서 뒤집기</span>'}</div>
   <div class="rate"><button class="dont" data-r="dont">몰라요</button><button class="unsure" data-r="unsure">헷갈려요</button><button class="know" data-r="know">알아요</button></div>
   <p class="kbd">키보드: space 뒤집기 · 1 2 3 평가</p>`;
  $('#card').onclick=e=>{const b=e.target.closest('.say');if(b){b.dataset.s==='w'?sayW(w):say(w.ex);return}flip()};
  box.querySelectorAll('.rate button').forEach(b=>b.onclick=()=>doRate(b.dataset.r))}
function flip(){flipped=!flipped;$('#card').classList.toggle('flip',flipped);const h=$('#card .hint');if(h)h.remove()}
function doRate(r){
  const w=cur&&byId(cur);if(!w)return;
  rate(w,r);done++;Q.shift();
  if(r==='dont')Q.splice(Math.min(3,Q.length),0,w.id);
  save();renderHead();renderList();next()}
document.addEventListener('keydown',e=>{
  if(!cardOn()||$('#sheet').classList.contains('on')||/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(e.key===' '){e.preventDefault();if(cur)flip()}
  else if(['1','2','3'].includes(e.key))doRate(['dont','unsure','know'][+e.key-1])});

/* ---------- 탭 ---------- */
const WIDE=matchMedia('(min-width:1000px)');
let curTab='list';
const cardOn=()=>$('#v-card').classList.contains('on')||document.body.classList.contains('dual');
function tab(t){
  if(t==='add'){openSheet();return}
  if(WIDE.matches&&t==='card')t='list';
  curTab=t;const dual=WIDE.matches&&t==='list';
  document.body.classList.toggle('dual',dual);
  $$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  $$('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+t));
  if(t==='card'||dual)startSession();
  if(t==='set'){loadPacks();exInfo()}
  window.scrollTo(0,0)}
$$('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
WIDE.addEventListener('change',()=>tab(curTab));
const setH=()=>{const r=document.documentElement.style;r.setProperty('--hh',$('header').offsetHeight+'px');r.setProperty('--nh',$('nav').offsetHeight+'px')};
if(window.ResizeObserver){const ro=new ResizeObserver(setH);ro.observe($('header'));ro.observe($('nav'))}else setH();

/* ---------- 추가/수정 ---------- */
let edit=null,koTouched=false,lv='N5',lvTouched=false,yoSel='',delArm=false;
function setLv(v){lv=v;$$('#flv button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))}
$$('#flv button').forEach(b=>b.onclick=()=>{lvTouched=true;setLv(b.dataset.v)});
/* 예상 급수와 읽기 분류를 입력에 맞춰 보여 줌. 직접 누르면 그 값을 씀 */
function hint(){
  const w=$('#fw').value.trim(),r=$('#fr').value.trim()||(isKana(w)?w:''),e=w?estLv(w,r):'',y=w?yomi(w,r):'';
  $('#flvh').textContent=e?`예상 ${e}`:'';
  if(e&&!edit&&!lvTouched)setLv(e);
  $('#fyoh').textContent=yoSel?'직접 정함':y?'자동':'';
  $$('#fyo button').forEach(b=>b.classList.toggle('on',b.dataset.v===(yoSel||y)));
  const x=$('#fex').value.trim(),xr=$('#fexr').value.trim(),t=xr||(x&&!KJ.test(x)&&/[ 　]/.test(x)?x:'');$('#fexk').textContent=t?exKo(t):''}
$$('#fyo button').forEach(b=>b.onclick=()=>{const w=$('#fw').value.trim(),a=yomi(w,$('#fr').value.trim()||(isKana(w)?w:''));yoSel=b.dataset.v===a?'':b.dataset.v;hint()});
['#fw','#fr','#fex','#fexr'].forEach(q=>$(q).addEventListener('input',()=>hint()));
$('#fsayW').onclick=()=>say($('#fr').value||$('#fw').value);
$('#fsayE').onclick=()=>say($('#fex').value);
let fst='new';
function setSt(v){fst=v;$$('#fst button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))}
$$('#fst button').forEach(b=>b.onclick=()=>setSt(b.dataset.v));
/* 상태 직접 지정: 복습 일정도 함께 맞춤 */
function applySt(w,st){
  if((w.st||'new')===st)return;
  const t=today();
  if(st==='new'){delete w.st;w.box=0;delete w.due}
  else if(st==='dont'){w.st='dont';w.box=0;w.due=t}
  else if(st==='unsure'){w.st='unsure';w.box=Math.min(Math.max(w.box||1,1),2);w.due=t+DAY}
  else{w.st='know';w.box=Math.max(w.box||0,1);w.due=t+IV[w.box]*DAY}
  w.u=Date.now()}
function openSheet(id){
  const w=id?byId(id):null;edit=w?w.id:null;delArm=false;
  $('#ptitle').textContent=w?'단어 수정':'단어 추가';
  $('#fw').value=w?.w||'';$('#fr').value=w?.r||'';$('#fko').value=w?.ko||'';$('#fm').value=w?.m||'';
  $('#fex').value=w?.ex||'';$('#fexr').value=w?.exr||'';$('#fexm').value=w?.exm||'';yoSel=w?.k||'';lvTouched=false;
  setLv(w?.lv||lv);setSt(w?.st||'new');koTouched=!!(w&&w.ko&&w.ko!==kana2ko(w.r||w.w,w.w));
  $('#fdel').style.visibility=w?'visible':'hidden';$('#fdel').textContent='삭제';
  $('#fnext').style.display=w?'none':'';$('#fbulk').style.display=w?'none':'';hint();
  $('#frec').textContent=w?record(w):'';
  $('#sheet').classList.add('on');
  if(!w)setTimeout(()=>$('#fw').focus(),60)}
const md=t=>{const d=new Date(t);return`${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()}`};
function record(w){
  const add=w.c?`추가 ${md(w.c)}`:'';
  if(!w.seen)return[add,'아직 학습 전'].filter(Boolean).join(' · ');
  const nx=isDue(w)?'오늘':md(w.due);
  return[add,`학습 ${w.seen}회`,`단계 ${(w.box||0)+1}/7`,`다음 복습 ${nx}`].filter(Boolean).join(' · ')}
function closeSheet(){$('#sheet').classList.remove('on');document.activeElement.blur()}
$('#pclose').onclick=closeSheet;
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
function autoKo(){if(koTouched)return;const r=$('#fr').value.trim(),w=$('#fw').value.trim();$('#fko').value=kana2ko(r||(isKana(w)?w:''),w)}
$('#fr').addEventListener('input',autoKo);
$('#fw').addEventListener('input',autoKo);
$('#fko').addEventListener('input',()=>{koTouched=$('#fko').value.trim()!==''});
function submit(cont){
  const v={w:$('#fw').value.trim(),r:$('#fr').value.trim(),ko:$('#fko').value.trim(),m:$('#fm').value.trim(),ex:$('#fex').value.trim(),exr:$('#fexr').value.trim(),exm:$('#fexm').value.trim(),lv,k:yoSel};
  if(!v.w||!v.m){toast('단어와 뜻은 꼭 적어주세요');return}
  if(!v.r&&isKana(v.w))v.r=v.w;
  if(v.k&&v.k===yomi(v.w,v.r))v.k='';
  if(edit){const w=byId(edit);Object.assign(w,v,{u:Date.now()});applySt(w,fst)}
  else{
    if(S.words.some(x=>x.w===v.w&&x.r===v.r)){toast('이미 있는 단어예요');return}
    const w=Object.assign({id:uid(),c:Date.now(),u:Date.now()},v);applySt(w,fst);S.words.push(w)}
  save();renderHead();renderList();
  if(cont){openSheet();toast('저장했어요')}else{closeSheet();toast('저장했어요')}}
$('#fsave').onclick=()=>submit(false);
$('#fnext').onclick=()=>submit(true);
$('#fdel').onclick=()=>{
  if(!delArm){delArm=true;$('#fdel').textContent='한 번 더 누르면 삭제';return}
  S.words=S.words.filter(w=>w.id!==edit);S.deleted[edit]=Date.now();
  save();renderHead();renderList();closeSheet();toast('삭제했어요')};

/* ---------- 여러 단어 붙여넣기 ---------- */
function parseBulk(t){
  const ok=[],bad=[],seen=new Set();
  t.split(/\r?\n/).forEach(l=>{
    l=l.replace(/^[\s\-*•`]+|[\s`]+$/g,'').replace(/^\d+[.)]\s+/,'');
    if(!l||/^단어\s*[\/|／]/.test(l))return;
    const p=(/\s[\/／]\s/.test(l)?l.split(/\s+[\/／]\s+/):l.split(/\s*[\/／|\t]\s*/)).map(x=>x.trim());
    let[w,r,m,ex='',exr='',exm='']=p;
    if(p.length===2&&isKana(w)){m=r;r=w}
    if(!w||!m||(r&&!/^[぀-ヿ~〜～\s・]+$/.test(r))){bad.push(l);return}
    if(!r&&isKana(w))r=w;
    if(p.length===5){exm=exr;exr=''}
    const k=w+'|'+r;if(seen.has(k))return;seen.add(k);ok.push({w,r,m,ex,exr,exm})});
  return{ok,bad}}
const findW=(w,r)=>S.words.find(x=>x.w===w&&(x.r||'')===(r||''));
function bulkInfo(){
  const{ok,bad}=parseBulk($('#btx').value);let n=0,e=0,d=0;
  ok.forEach(v=>{const x=findW(v.w,v.r);if(!x)n++;else if(v.ex&&!x.ex)e++;else d++});
  $('#binfo').textContent=ok.length||bad.length?[`새 단어 ${n}개`,e&&`예문만 채움 ${e}개`,d&&`이미 있음 ${d}개`,bad.length&&`읽지 못한 줄 ${bad.length}개: ${bad[0].slice(0,24)}`].filter(Boolean).join(' · '):''}
function openBulk(){closeSheet();$('#btx').value='';bulkInfo();$('#bulk').classList.add('on')}
const closeBulk=()=>{$('#bulk').classList.remove('on');document.activeElement.blur()};
$('#fbulk').onclick=openBulk;$('#bulkOpen').onclick=openBulk;$('#bclose').onclick=closeBulk;
$('#bulk').addEventListener('click',e=>{if(e.target.id==='bulk')closeBulk()});
$('#btx').addEventListener('input',bulkInfo);
$('#bsave').onclick=()=>{
  const{ok,bad}=parseBulk($('#btx').value),now=Date.now();let n=0,e=0;
  if(!ok.length){toast('추가할 단어가 없어요');return}
  ok.forEach((v,i)=>{const x=findW(v.w,v.r);
    if(!x){S.words.push(Object.assign({id:uid(),c:now-i,u:now},v,{ko:kana2ko(v.r||v.w,v.w),lv:estLv(v.w,v.r)||lv}));n++}
    else if(v.ex&&!x.ex){Object.assign(x,{ex:v.ex,exr:v.exr,exm:v.exm,u:now});e++}});
  upgrade();save();renderHead();renderList();exInfo();if(cardOn())startSession();
  if(bad.length){$('#btx').value=bad.join('\n');bulkInfo()}else closeBulk();
  toast(n||e?[n&&`${n}개 추가`,e&&`예문 ${e}개 채움`].filter(Boolean).join(' · '):'모두 이미 있는 단어예요')};
const noEx=()=>S.words.filter(w=>!w.ex);
function exInfo(){const n=noEx().length;$('#exN').textContent=n?`예문이 없는 단어 ${n}개`:'모든 단어에 예문이 있어요.'}
$('#exCopy').onclick=async()=>{
  const ws=noEx();if(!ws.length){toast('예문이 없는 단어가 없어요');return}
  const t=`JLPT 단어장 앱에 붙여 넣을 예문을 만들어 줘.\n- 한 줄에 한 단어씩, 단어 / 읽기 / 뜻 / 예문 / 예문 읽기 / 예문 뜻 순서로 쓰고 다른 설명은 빼 줘.\n- 단어, 읽기, 뜻은 아래에 적은 그대로 둬.\n- 예문은 단어의 급수보다 어렵지 않게 쓰고, 예문과 예문 읽기는 같은 곳에서 띄어 써.\n\n${ws.map(w=>`${w.w} / ${w.r||w.w} / ${w.m} (${w.lv})`).join('\n')}`;
  try{await navigator.clipboard.writeText(t);toast(`${ws.length}개를 복사했어요`)}catch(e){toast('복사하지 못했어요')}};

/* ---------- Gist 동기화 ---------- */
const tok=()=>localStorage.getItem('jlpt.tok')||'',gid=()=>localStorage.getItem('jlpt.gist')||'';
let syncT=null,syncing=false,again=false;
const setSync=t=>$('#sync').textContent=t;
function queueSync(){if(!tok()||!gid())return;clearTimeout(syncT);syncT=setTimeout(sync,1200)}
async function gh(path,opt={}){
  const r=await fetch('https://api.github.com'+path,{...opt,cache:'no-store',headers:{Authorization:'Bearer '+tok(),Accept:'application/vnd.github+json','Content-Type':'application/json'}});
  if(!r.ok)throw new Error(r.status);return r.json()}
function merge(a,b){
  const del={...(a.deleted||{})};
  for(const[k,v]of Object.entries(b.deleted||{}))del[k]=Math.max(del[k]||0,v);
  const m={};
  for(const w of[...(a.words||[]),...(b.words||[])]){const o=m[w.id];if(!o||(w.u||0)>(o.u||0))m[w.id]=w}
  const bx=(b.examU||0)>(a.examU||0);
  return{words:Object.values(m).filter(w=>!((del[w.id]||0)>=(w.u||0))),deleted:del,exam:bx?b.exam:a.exam,examU:Math.max(a.examU||0,b.examU||0),updatedAt:Date.now()}}
async function sync(){
  if(!tok()||!gid())return;
  if(syncing){again=true;return}
  syncing=true;setSync('동기화 중…');
  try{
    const g=await gh('/gists/'+gid());let remote={};
    const f=g.files&&g.files[FN];
    if(f){let txt=f.content;if(f.truncated)txt=await(await fetch(f.raw_url,{cache:'no-store'})).text();try{remote=JSON.parse(txt||'{}')}catch(e){}}
    S=merge(S,remote);upgrade();persist();
    await gh('/gists/'+gid(),{method:'PATCH',body:JSON.stringify({files:{[FN]:{content:JSON.stringify(S)}}})});
    const d=new Date();setSync(`동기화 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`);
    renderHead();renderList();if(cardOn()&&!cur)renderCard();checkPacks();
    $('#exam').value=S.exam;
  }catch(e){setSync(`동기화 실패 (${e.message==='401'?'토큰 확인':e.message==='404'?'Gist ID 확인':e.message})`)}
  syncing=false;if(again){again=false;queueSync()}}
function saveKeys(){localStorage.setItem('jlpt.tok',$('#tok').value.trim());localStorage.setItem('jlpt.gist',$('#gid').value.trim())}
$('#copyGid').onclick=async()=>{
  const v=$('#gid').value.trim();if(!v){toast('Gist ID가 없어요');return}
  try{await navigator.clipboard.writeText(v);toast('Gist ID를 복사했어요')}catch(e){$('#gid').select();toast('선택된 ID를 복사하세요')}};
$('#copyTok').onclick=async()=>{
  const v=tok();if(!v){toast('저장된 토큰이 없어요');return}
  try{await navigator.clipboard.writeText(v);toast('토큰을 복사했어요')}catch(e){toast('복사하지 못했어요')}};
$('#syncBtn').onclick=()=>{saveKeys();if(!tok()||!gid()){toast('토큰과 Gist ID를 넣어주세요');return}sync()};
$('#newGist').onclick=async()=>{
  saveKeys();if(!tok()){toast('토큰을 먼저 넣어주세요');return}
  try{setSync('Gist 만드는 중…');
    const g=await gh('/gists',{method:'POST',body:JSON.stringify({description:'jlpt words.',public:false,files:{[FN]:{content:JSON.stringify(S)}}})});
    localStorage.setItem('jlpt.gist',g.id);$('#gid').value=g.id;setSync('Gist 생성 완료');toast('Gist를 만들었어요')}
  catch(e){setSync(`생성 실패 (${e.message})`)}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){queueSync();checkPacks()}});

/* ---------- 시험일 ---------- */
$('#exam').addEventListener('change',e=>{if(!e.target.value)return;S.exam=e.target.value;S.examU=Date.now();save();renderHead()});

/* ---------- 내보내기/가져오기 ---------- */
$('#expBtn').onclick=()=>{
  const a=document.createElement('a'),d=new Date();
  a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  a.download=`jlpt-words-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('#impBtn').onclick=()=>$('#impFile').click();
$('#impFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());if(!Array.isArray(d.words))throw 0;S=merge(S,d);upgrade();save();renderHead();renderList();toast(`가져왔어요 · ${S.words.length}개`)}
  catch(x){toast('파일 형식이 맞지 않아요')}
  e.target.value=''};

/* ---------- 단어 묶음 ---------- */
const PK='jlpt.packs';
const packDone=()=>{try{return JSON.parse(localStorage.getItem(PK))||{}}catch(e){return{}}};
async function loadPacks(){
  const el=$('#packs');
  try{
    const ps=await(await fetch('packs/index.json',{cache:'no-store'})).json(),dn=packDone();
    el.innerHTML=ps.length?ps.map(p=>`<div class="pk"><span>${esc(p.title)}<i>${p.n}개</i></span><button class="btn${dn[p.id]?' line':''}" data-id="${esc(p.id)}" data-f="${esc(p.file)}">${dn[p.id]?'다시 추가':'추가'}</button></div>`).join('')
      :'<p class="note">아직 올라온 묶음이 없어요.</p>'}
  catch(e){el.innerHTML='<p class="note">목록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>'}}
const markPack=id=>{const dn=packDone();dn[id]=Date.now();localStorage.setItem(PK,JSON.stringify(dn))};
const has=(w,r)=>S.words.some(x=>x.w===w&&(x.r||'')===(r||''));
async function addPack(b){
  b.disabled=true;
  try{
    const d=await(await fetch(b.dataset.f,{cache:'no-store'})).json(),lv=d.lv||'N5',now=Date.now();let add=0,dup=0;
    d.words.forEach(([w,r,m],i)=>{
      if(has(w,r)){dup++;return}
      S.words.push({id:uid(),w,r,ko:kana2ko(r||w,w),m,ex:'',exm:'',lv,c:now-i,u:now});add++});upgrade();
    markPack(b.dataset.id);
    save();renderHead();renderList();loadPacks();checkPacks();if(cardOn())startSession();
    toast(dup?`${add}개 추가 · 중복 ${dup}개 건너뜀`:`${add}개 추가했어요`)}
  catch(x){toast('추가하지 못했어요');b.disabled=false}}
$('#packs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)addPack(b)});
$('#pkbar').addEventListener('click',e=>{const b=e.target.closest('button');if(b)addPack(b)});
/* 단어장 위에 아직 안 넣은 묶음 알림 (이미 다 있으면 조용히 완료 처리) */
async function checkPacks(){
  let html='';
  try{
    const ps=await(await fetch('packs/index.json',{cache:'no-store'})).json(),dn=packDone();
    for(const p of ps){
      if(dn[p.id])continue;
      const d=await(await fetch(p.file,{cache:'no-store'})).json();
      if(d.words.every(([w,r])=>has(w,r))){markPack(p.id);continue}
      html=`<div class="pkbar"><span><small>새 단어 묶음</small>${esc(p.title)}<i>${p.n}개</i></span><button class="btn pri" data-id="${esc(p.id)}" data-f="${esc(p.file)}">추가</button></div>`;break}
  }catch(e){}
  $('#pkbar').innerHTML=html}

/* ---------- 시작 ---------- */
if(upgrade())persist();
$('#tok').value=tok();$('#gid').value=gid();$('#exam').value=S.exam;
renderHead();renderList();tab('list');checkPacks();
if(tok()&&gid())sync();
const APP_V='2026.12.25';$('#ver').textContent='버전 '+APP_V;
if('serviceWorker' in navigator){
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')r.update().catch(()=>{})})}).catch(()=>{}))}
