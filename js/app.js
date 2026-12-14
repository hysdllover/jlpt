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
function kana2ko(src){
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
const isKana=s=>/^[぀-ヿ\s]+$/.test(s||'');
const hasKata=s=>/[ァ-ヺ]/.test(s||'');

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
const F={q:'',lv:'all',st:'all',kata:'all',sort:'new'};
function filtered(){
  const q=F.q.trim().toLowerCase();
  let ws=S.words.filter(w=>{
    if(F.lv!=='all'&&w.lv!==F.lv)return false;
    if(F.st!=='all'&&(w.st||'new')!==F.st)return false;
    if(F.kata==='kata'&&!hasKata(w.w))return false;
    if(q&&![w.w,w.r,w.ko,w.m].some(x=>(x||'').toLowerCase().includes(q)))return false;
    return true});
  ws.sort(F.sort==='new'?(a,b)=>(b.c||0)-(a.c||0):(a,b)=>(a.r||a.w).localeCompare(b.r||b.w,'ja'));
  return ws}
function renderList(){
  const ws=filtered();
  $('#count').textContent=`${ws.length}개`;
  $('#list').innerHTML=ws.length?ws.map(w=>`<div class="row" data-id="${w.id}"><i class="dot ${w.st||''}"></i>
    <div><div class="jp ww">${esc(w.w)}</div>${w.r&&w.r!==w.w?`<div class="jp rd">${esc(w.r)}</div>`:''}</div>
    <div><div class="mm">${esc(w.m)}</div><div class="kk">${esc(w.ko)}</div></div><div class="lvl">${esc(w.lv)}</div></div>`).join('')
    :`<p class="empty">${S.words.length?'조건에 맞는 단어가 없어요.':'공부하면서 [추가]로 단어를 넣어주세요.'}</p>`}
$('#q').addEventListener('input',e=>{F.q=e.target.value;renderList()});
$('#list').addEventListener('click',e=>{const r=e.target.closest('.row');if(r)openSheet(r.dataset.id)});
$('#sortBtn').onclick=()=>{F.sort=F.sort==='new'?'kana':'new';$('#sortBtn').textContent=F.sort==='new'?'최근 추가순':'あいうえお순';renderList()};

/* chips */
const C={clv:'all',ckata:'all',face:'word'};
$$('.chips').forEach(g=>g.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  g.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  const k=g.dataset.g,v=b.dataset.v;
  if(k in F){F[k]=v;renderList()}else{C[k]=v;if(k==='face')renderCard();else startSession()}}));

/* ---------- 인쇄 ---------- */
let pmode='list';
function buildPrint(){
  const ws=filtered(),d=new Date(),head=`<h3>jlpt words.</h3><div class="pm">${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()} · ${ws.length}개${pmode==='test'?' · 테스트':''}</div>`;
  $('#print').innerHTML=pmode==='test'
  ?`${head}<table class="test"><thead><tr><th>No.</th><th class="w1">단어</th><th class="w2">읽기</th><th>뜻</th></tr></thead><tbody>${
    ws.map((w,i)=>`<tr><td class="n">${i+1}</td><td class="jp">${esc(w.w)}</td><td></td><td></td></tr>`).join('')}</tbody></table>`
  :`${head}<table><thead><tr><th>No.</th><th>단어</th><th>읽기</th><th>발음</th><th>뜻</th><th>레벨</th></tr></thead><tbody>${
    ws.map((w,i)=>`<tr><td class="n">${i+1}</td><td class="jp">${esc(w.w)}</td><td class="jp">${esc(w.r)}</td><td>${esc(w.ko)}</td><td>${esc(w.m)}</td><td>${esc(w.lv)}</td></tr>`).join('')}</tbody></table>`}
window.addEventListener('beforeprint',buildPrint);
window.addEventListener('afterprint',()=>{pmode='list'});
$('#printBtn').onclick=()=>{pmode='list';buildPrint();window.print()};
$('#printTest').onclick=()=>{pmode='test';buildPrint();window.print()};

/* ---------- 카드 ---------- */
let Q=[],cur=null,flipped=false,done=0,free=false;
function pool(){return S.words.filter(w=>(C.clv==='all'||w.lv===C.clv)&&(C.ckata==='all'||hasKata(w.w)))}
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
    ?`${w.r&&w.r!==w.w?`<div class="r jp">${esc(w.r)}</div>`:''}<div class="ko">${esc(w.ko)}</div><div class="m">${esc(w.m)}</div>`
    :`<div class="r jp" style="font-size:30px">${esc(w.w)}</div>${w.r&&w.r!==w.w?`<div class="r jp">${esc(w.r)}</div>`:''}<div class="ko">${esc(w.ko)}</div>`;
  const ex=w.ex?`<div class="ex jp">${esc(w.ex)}</div>${w.exm?`<div class="exm">${esc(w.exm)}</div>`:''}`:'';
  box.innerHTML=`<div class="cprog"><span>${free?'전체 보기':'오늘 복습'}</span><span>남은 ${Q.length} · 본 ${done}</span></div>
   <div class="card${flipped?' flip':''}" id="card"><span class="lv">${esc(w.lv)}</span><span class="box">${'·'.repeat((w.box||0)+1)}</span>
   ${front}<div class="back">${back}${ex}</div>${flipped?'':'<span class="hint">탭해서 뒤집기</span>'}</div>
   <div class="rate"><button class="dont" data-r="dont">몰라요</button><button class="unsure" data-r="unsure">헷갈려요</button><button class="know" data-r="know">알아요</button></div>
   <p class="kbd">키보드: space 뒤집기 · 1 2 3 평가</p>`;
  $('#card').onclick=flip;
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
  if(t==='set')loadPacks();
  window.scrollTo(0,0)}
$$('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
WIDE.addEventListener('change',()=>tab(curTab));
const setH=()=>{const r=document.documentElement.style;r.setProperty('--hh',$('header').offsetHeight+'px');r.setProperty('--nh',$('nav').offsetHeight+'px')};
if(window.ResizeObserver){const ro=new ResizeObserver(setH);ro.observe($('header'));ro.observe($('nav'))}else setH();

/* ---------- 추가/수정 ---------- */
let edit=null,koTouched=false,lv='N5',delArm=false;
function setLv(v){lv=v;$$('#flv button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))}
$$('#flv button').forEach(b=>b.onclick=()=>setLv(b.dataset.v));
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
  $('#fex').value=w?.ex||'';$('#fexm').value=w?.exm||'';
  setLv(w?.lv||lv);setSt(w?.st||'new');koTouched=!!(w&&w.ko&&w.ko!==kana2ko(w.r||w.w));
  $('#fdel').style.visibility=w?'visible':'hidden';$('#fdel').textContent='삭제';
  $('#fnext').style.display=w?'none':'';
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
function autoKo(){if(koTouched)return;const r=$('#fr').value.trim(),w=$('#fw').value.trim();$('#fko').value=kana2ko(r||(isKana(w)?w:''))}
$('#fr').addEventListener('input',autoKo);
$('#fw').addEventListener('input',autoKo);
$('#fko').addEventListener('input',()=>{koTouched=$('#fko').value.trim()!==''});
function submit(cont){
  const v={w:$('#fw').value.trim(),r:$('#fr').value.trim(),ko:$('#fko').value.trim(),m:$('#fm').value.trim(),ex:$('#fex').value.trim(),exm:$('#fexm').value.trim(),lv};
  if(!v.w||!v.m){toast('단어와 뜻은 꼭 적어주세요');return}
  if(!v.r&&isKana(v.w))v.r=v.w;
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
    S=merge(S,remote);persist();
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
  try{const d=JSON.parse(await f.text());if(!Array.isArray(d.words))throw 0;S=merge(S,d);save();renderHead();renderList();toast(`가져왔어요 · ${S.words.length}개`)}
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
      S.words.push({id:uid(),w,r,ko:kana2ko(r||w),m,ex:'',exm:'',lv,c:now-i,u:now});add++});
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
$('#tok').value=tok();$('#gid').value=gid();$('#exam').value=S.exam;
renderHead();renderList();tab('list');checkPacks();
if(tok()&&gid())sync();
const APP_V='2026.12.14b';$('#ver').textContent='버전 '+APP_V;
if('serviceWorker' in navigator){
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')r.update().catch(()=>{})})}).catch(()=>{}))}
