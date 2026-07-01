const MAX_CHUNKS = 30;
const LS_DATA = 'chunkFlashcardSetsV1';
const LS_STATS = 'chunkFlashcardStatsV1';
let sets = loadJSON(LS_DATA, []);
let stats = loadJSON(LS_STATS, {});
let cards = [];
let filtered = [];
let index = 0;
let answerShown = false;

const $ = id => document.getElementById(id);
const els = ['practiceScope','direction','typeFilter','categoryFilter','orderMode','autoSpeak','frontText','backText','noteText','sentenceText','cardMeta','answerBox','progressText'];
const ui = Object.fromEntries(els.map(id=>[id,$(id)]));

function loadJSON(key, fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function save(){localStorage.setItem(LS_DATA, JSON.stringify(sets)); localStorage.setItem(LS_STATS, JSON.stringify(stats));}

function parseCSV(text){
  const rows=[]; let row=[], cell='', q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i], n=text[i+1];
    if(q){ if(c==='"'&&n==='"'){cell+='"';i++;} else if(c==='"'){q=false;} else cell+=c; }
    else { if(c==='"')q=true; else if(c===','){row.push(cell);cell='';} else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';} else if(c==='\r'){} else cell+=c; }
  }
  row.push(cell); rows.push(row);
  const header=(rows.shift()||[]).map(h=>h.trim());
  return rows.filter(r=>r.some(x=>String(x).trim())).map(r=>Object.fromEntries(header.map((h,i)=>[h,(r[i]||'').trim()])));
}
function csvEscape(v){v=String(v??'');return /[",\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v}
function rowsToCSV(rows, header){return [header.join(','), ...rows.map(r=>header.map(h=>csvEscape(r[h])).join(','))].join('\n')}

function normalizeRows(rows, name='CSV'){
  return rows.map((r,i)=>({
    id:r.id || `${name}-${i+1}`,
    set:name,
    category:r.category || '未分類',
    sentence_en:r.sentence_en || r.en || '',
    sentence_ja:r.sentence_ja || r.ja || '',
    sentence_note:r.sentence_note || r.explanation || '',
    audio_url:r.audio_url || '',
    vocab_en:r.vocab_en || '', vocab_ja:r.vocab_ja || '', vocab_note:r.vocab_note || '',
    chunks:Array.from({length:MAX_CHUNKS},(_,k)=>k+1).map(n=>({
      n,
      en:r[`chunk${n}_en`] || r[`slot${n}`] || '',
      ja:r[`chunk${n}_ja`] || '',
      type:r[`chunk${n}_type`] || r[`chunk${n}_label`] || r[`slot${n}_label`] || '',
      note:r[`chunk${n}_note`] || '',
      audio_url:r[`chunk${n}_audio_url`] || ''
    })).filter(c=>c.en || c.ja)
  }));
}
function makeCards(){
  cards=[];
  for(const set of sets){
    for(const row of set.rows){
      cards.push({kind:'sentence', id:row.id+':sentence', category:row.category, type:'英文全体', en:row.sentence_en, ja:row.sentence_ja, note:row.sentence_note, sentence:row.sentence_en+'\n'+row.sentence_ja, audio_url:row.audio_url});
      row.chunks.forEach(c=>cards.push({kind:'chunk', id:row.id+':chunk'+c.n, category:row.category, type:c.type||'未分類チャンク', en:c.en, ja:c.ja, note:c.note, sentence:row.sentence_en+'\n'+row.sentence_ja, audio_url:c.audio_url||row.audio_url}));
      const terms = parseVocab(row);
      terms.forEach((v,j)=>cards.push({kind:'vocab', id:row.id+':vocab'+j, category:row.category, type:'単語・熟語', en:v.en, ja:v.ja, note:v.note, sentence:row.sentence_en+'\n'+row.sentence_ja, audio_url:row.audio_url}));
    }
  }
}
function parseVocab(row){
  const combined = row.vocab_en || '';
  if(combined.includes('|') || combined.includes(';')) return combined.split(';').map(s=>s.trim()).filter(Boolean).map(s=>{const [en,ja,note]=s.split('|');return {en:en||'',ja:ja||'',note:note||''}});
  if(row.vocab_en || row.vocab_ja || row.vocab_note) return [{en:row.vocab_en, ja:row.vocab_ja, note:row.vocab_note}];
  return [];
}
function rebuildFilters(){
  makeCards();
  const types=[...new Set(cards.map(c=>c.type).filter(Boolean))].sort();
  const cats=[...new Set(cards.map(c=>c.category).filter(Boolean))].sort();
  ui.typeFilter.innerHTML='<option value="all">すべて</option>'+types.map(t=>`<option>${escapeHTML(t)}</option>`).join('');
  ui.categoryFilter.innerHTML='<option value="all">すべて</option>'+cats.map(t=>`<option>${escapeHTML(t)}</option>`).join('');
  renderSets(); renderChunks(); applyFilters();
}
function applyFilters(){
  const scope=ui.practiceScope.value, type=ui.typeFilter.value, cat=ui.categoryFilter.value, order=ui.orderMode.value;
  filtered = cards.filter(c=>(scope==='all'||c.kind===scope) && (type==='all'||c.type===type) && (cat==='all'||c.category===cat));
  if(order==='weak') filtered = filtered.filter(c=>(stats[c.id]?.again||0) > (stats[c.id]?.good||0));
  if(order==='random') shuffle(filtered);
  if(index>=filtered.length) index=0;
  showCard();
}
function showCard(){
  answerShown=false; ui.answerBox.classList.add('hidden');
  if(!filtered.length){ui.cardMeta.textContent='カードがありません';ui.frontText.textContent='CSVを読み込むか、条件を変えてください';ui.progressText.textContent='0 / 0';return;}
  const c=filtered[index], d=ui.direction.value;
  ui.cardMeta.textContent=`${c.kind==='chunk'?'チャンク':c.kind==='sentence'?'英文全体':'単語・熟語'} / ${c.type} / ${c.category}`;
  ui.frontText.textContent=d==='en-ja'?c.en:c.ja;
  ui.backText.textContent=d==='en-ja'?c.ja:c.en;
  ui.noteText.textContent=c.note||'解説は未入力です。';
  ui.sentenceText.textContent=c.sentence||'';
  ui.progressText.textContent=`${index+1} / ${filtered.length}`;
  if(ui.autoSpeak.checked) speak(ui.frontText.textContent, d==='en-ja'?'en-US':'ja-JP', c.audio_url);
}
function showAnswer(){if(!filtered.length)return;answerShown=true;ui.answerBox.classList.remove('hidden')}
function move(n){if(!filtered.length)return;index=(index+n+filtered.length)%filtered.length;showCard()}
function mark(kind){if(!filtered.length)return;const id=filtered[index].id;stats[id]=stats[id]||{again:0,good:0};stats[id][kind]++;save();move(1)}
function speak(text, lang='en-US', url=''){
  if(url){const a=new Audio(url);a.play().catch(()=>fallbackSpeak(text,lang));return;}
  fallbackSpeak(text,lang);
}
function fallbackSpeak(text, lang){
  if(!('speechSynthesis' in window)) return;
  speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text); u.lang=lang; u.rate=0.9; speechSynthesis.speak(u);
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}
function escapeHTML(s){return String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]))}

function renderChunks(){
  const q=($('searchInput').value||'').toLowerCase();
  const list=cards.filter(c=>c.kind==='chunk' && (!q || [c.en,c.ja,c.type,c.note,c.sentence].join(' ').toLowerCase().includes(q)));
  const counts={}; list.forEach(c=>counts[c.type]=(counts[c.type]||0)+1);
  $('typeSummary').innerHTML=Object.entries(counts).sort().map(([t,n])=>`<button class="typeBtn" data-type="${escapeHTML(t)}">${escapeHTML(t)} ${n}</button>`).join('');
  $('chunkList').innerHTML=list.map(c=>`<div class="listItem"><span class="pill">${escapeHTML(c.type)}</span><span class="pill">${escapeHTML(c.category)}</span><h3>${escapeHTML(c.en)}</h3><p>${escapeHTML(c.ja)}</p><p>${escapeHTML(c.note||'')}</p></div>`).join('') || '<div class="listItem">該当するチャンクがありません。</div>';
  document.querySelectorAll('.typeBtn').forEach(b=>b.onclick=()=>{ui.practiceScope.value='chunk';ui.typeFilter.value=b.dataset.type;document.querySelector('[data-tab="practice"]').click();applyFilters();});
}
function renderSets(){
  $('setList').innerHTML = sets.map((s,i)=>`<div class="setRow"><div><b>${escapeHTML(s.name)}</b><br><small>${s.rows.length}文</small></div><button data-del="${i}">削除</button></div>`).join('') || '<p>保存済みCSVはありません。</p>';
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{sets.splice(Number(b.dataset.del),1);save();rebuildFilters();});
}
async function addCSVFile(file){
  const text=await file.text(); const rows=normalizeRows(parseCSV(text), file.name);
  sets.push({name:file.name, rows}); save(); rebuildFilters();
}
function download(name, text){const blob=new Blob([text],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

function sampleRows(){return normalizeRows(parseCSV(SAMPLE_CSV),'サンプル')}
function loadSample(){sets=[{name:'サンプル',rows:sampleRows()}];save();rebuildFilters()}
function templateCSV(){
  const h=['id','category','sentence_en','sentence_ja','sentence_note','audio_url'];
  for(let n=1;n<=30;n++) h.push(`chunk${n}_en`,`chunk${n}_ja`,`chunk${n}_type`,`chunk${n}_note`,`chunk${n}_audio_url`);
  h.push('vocab_en','vocab_ja','vocab_note');
  return rowsToCSV([{'id':'001','category':'head and neck','sentence_en':'After surgery, we need to monitor the flap carefully.','sentence_ja':'手術後、皮弁を注意深く観察する必要があります。','chunk1_en':'After surgery','chunk1_ja':'手術後','chunk1_type':'文頭時間句','chunk1_note':'いつの話かを最初に置くチャンク','chunk2_en':'we need to monitor','chunk2_ja':'私たちは観察する必要がある','chunk2_type':'主語＋意味ユニット＋述語','chunk2_note':'need to は一塊で考える','chunk3_en':'the flap carefully','chunk3_ja':'皮弁を注意深く','chunk3_type':'目的語＋副詞','chunk3_note':'何をどのように観察するか','vocab_en':'monitor|観察する|術後管理でよく使う動詞; flap|皮弁|再建手術で移植する組織'}], h)
}

const SAMPLE_CSV = `id,category,sentence_en,sentence_ja,sentence_note,audio_url,chunk1_en,chunk1_ja,chunk1_type,chunk1_note,chunk1_audio_url,chunk2_en,chunk2_ja,chunk2_type,chunk2_note,chunk2_audio_url,chunk3_en,chunk3_ja,chunk3_type,chunk3_note,chunk3_audio_url,chunk4_en,chunk4_ja,chunk4_type,chunk4_note,chunk4_audio_url,vocab_en,vocab_ja,vocab_note
001,形成外科,"After surgery, we need to monitor the flap carefully.","手術後、皮弁を注意深く観察する必要があります。","After surgeryで時間を先に示し、we need to monitorで行動を作ります。",,"After surgery","手術後","文頭時間句","文の最初に置く時間のチャンク",,"we need to monitor","私たちは観察する必要がある","主語＋意味ユニット＋述語","need to monitorを一塊で考える",,"the flap carefully","皮弁を注意深く","目的語＋副詞","何をどのように見るかを示す",,,,,,"monitor|観察する|術後管理でよく使う動詞; flap|皮弁|再建手術で移植する組織",,
002,英会話,"Could you explain the postoperative plan to the patient again?","患者さんに術後方針をもう一度説明していただけますか。","Could youで丁寧な依頼を作ります。",,"Could you explain","説明していただけますか","丁寧な依頼＋述語","Could you は依頼表現として一塊",,"the postoperative plan","術後方針を","目的語","説明する内容",,"to the patient","患者さんに","相手","誰に説明するか",,"again","もう一度","述語後副詞","動作の回数・追加感",,"postoperative|術後の|手術後を表す形容詞; explain|説明する|患者説明でよく使う",,
003,研究,"Although the sample size was small, the new method showed promising results.","症例数は少なかったものの、新しい方法は有望な結果を示しました。","Althoughで対比を先に置き、主節で結論を述べます。",,"Although the sample size was small","症例数は少なかったものの","対比節","弱点や制限を先に示す",,"the new method","新しい方法は","主語","何について述べるか",,"showed","示した","述語","結果を示す動詞",,"promising results","有望な結果を","目的語","showedの対象",,"sample size|症例数|研究で頻出; promising|有望な|結果が期待できるという意味",,
`;

// events
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab).classList.add('active');if(b.dataset.tab==='chunks')renderChunks();});
['practiceScope','direction','typeFilter','categoryFilter','orderMode'].forEach(id=>$(id).onchange=applyFilters);
$('showBtn').onclick=showAnswer; $('nextBtn').onclick=()=>move(1); $('prevBtn').onclick=()=>move(-1);
$('againBtn').onclick=()=>mark('again'); $('goodBtn').onclick=()=>mark('good');
$('speakFrontBtn').onclick=()=>{const c=filtered[index]; if(c)speak(ui.frontText.textContent, ui.direction.value==='en-ja'?'en-US':'ja-JP', c.audio_url)};
$('speakBackBtn').onclick=()=>{const c=filtered[index]; if(c)speak(ui.backText.textContent, ui.direction.value==='en-ja'?'ja-JP':'en-US')};
$('csvFile').onchange=e=>{const f=e.target.files[0]; if(f)addCSVFile(f)};
$('loadSample').onclick=loadSample; $('downloadTemplate').onclick=()=>download('template_chunk_flashcards.csv',templateCSV()); $('downloadSample').onclick=()=>download('sample_chunk_flashcards.csv',SAMPLE_CSV);
$('clearAll').onclick=()=>{if(confirm('保存データを全て削除しますか？')){sets=[];stats={};save();rebuildFilters();}};
$('searchInput').oninput=renderChunks; $('clearSearch').onclick=()=>{$('searchInput').value='';renderChunks()};
$('card').onclick=()=> answerShown ? move(1) : showAnswer();
document.addEventListener('keydown',e=>{if(e.key==='ArrowRight')move(1); if(e.key==='ArrowLeft')move(-1); if(e.key===' ')showAnswer();});
let sx=0; $('card').addEventListener('touchstart',e=>sx=e.touches[0].clientX); $('card').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>60)move(dx<0?1:-1)});
if('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(()=>{});
if(!sets.length) loadSample(); else rebuildFilters();
