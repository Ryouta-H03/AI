import {Live} from './live.js';
const $=i=>document.getElementById(i),M=window.moco,get=k=>{try{return localStorage.getItem(k)}catch{return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const VOICES=[['Sulafat','温かい'],['Vindemiatrix','やさしい'],['Achernar','やわらかい'],['Aoede','さわやか'],['Callirrhoe','のんびり'],['Fola','Geminiの標準']];
const WHY={denied:'マイクが許可されていません。ブラウザの設定で許可するか、文字で話しかけてください。',mic:'マイクを使えません。ほかのアプリが使っていないか確かめてください。',quota:'Geminiの無料枠の上限に達しました。しばらくしてから話しかけてください。',network:'通信に失敗しました。電波を確かめて、もう一度始めてください。',server:'Geminiにつながりませんでした。少し待って、もう一度始めてください。',idle:'3分ほど静かだったので、会話を終えました。',hidden:'画面を離れたので、マイクを止めました。'};
const LABEL={listening:'聞いてるよ',thinking:'考え中',speaking:'おはなし中','':'おやすみ中',wait:'つないでいます'};
let live=null,pass=get('moco-pass')||'',you='',say='',fresh=true,log=[],lags=[],queued='';
try{const l=JSON.parse(get('moco-log'));if(Array.isArray(l))log=l.filter(m=>m&&typeof m.t==='string')}catch{}
// 公開時に表示されるリンク(#k=合言葉)で開いたら、覚えてアドレス欄から消す
const link=/^#k=([\w-]+)$/.exec(location.hash);if(link){pass=link[1];put('moco-pass',pass);history.replaceState(null,'',location.pathname)}

const note=t=>$('note').textContent=t||'';
function show(m){$('state').textContent=LABEL[m];M.mode=m in{listening:1,thinking:1,speaking:1}?m:'idle';$('mic').setAttribute('aria-pressed',!!live);$('micLabel').textContent=live?'終わる':'会話を始める'}
const add=(w,t)=>{t=t.trim();if(t){log.push({w,t});log=log.slice(-100);put('moco-log',JSON.stringify(log))}};
function flush(){add('you',you);add('moco',say);you=say='';fresh=true}
const on={state:show,
  you(t){if(fresh){$('say').textContent='';fresh=false}you+=t;$('you').textContent='あなた「'+you.trim()+'」'},
  say(t){fresh=false;say+=t;$('say').textContent=say.trim()},
  turn(){flush()},lag(ms){lags.push(ms);lags=lags.slice(-20)},
  end(why){flush();live=null;show('');if(why==='passphrase')return askKey('合言葉が変わったようです。');note(WHY[why]||WHY.server)}};
async function begin(useMic){if(live)return;if(!pass)return askKey();note('');const l=live=new Live(on);show('wait');
  try{await l.start(pass,voice(),useMic);if(queued){on.you(queued);l.text(queued);queued=''}}
  catch(e){if(live!==l)return;live=null;show('');if(queued){$('text').value=queued;queued=''}if(e.code==='passphrase')askKey('合言葉が違います。');else if(e.code!=='stopped')note(WHY[e.code]||WHY.server)}}
function finish(why){const l=live;if(!l)return;live=null;l.stop();flush();show('');note(why?WHY[why]:'')}
$('mic').onclick=()=>live?finish():begin(true);
$('form').onsubmit=e=>{e.preventDefault();const q=$('text').value.trim();if(!q)return;$('text').value='';if(live?.mode){flush();on.you(q);live.text(q)}else{queued=q;if(!pass){$('text').value=q;queued=''}begin(false)}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)finish('hidden')});

const voice=()=>VOICES.some(v=>v[0]===get('moco-gvoice'))?get('moco-gvoice'):'Sulafat';
$('vsel').replaceChildren(...VOICES.map(([v,n])=>new Option(n+' ('+v+')',v)));
$('voiceBtn').onclick=()=>{$('vsel').value=voice();$('vdlg').showModal()};$('vsel').onchange=()=>put('moco-gvoice',$('vsel').value);$('vclose').onclick=()=>$('vdlg').close();
function askKey(t){note(t||'');$('key').value='';$('kdlg').showModal()}
$('kform').onsubmit=e=>{e.preventDefault();pass=$('key').value.trim();put('moco-pass',pass);$('kdlg').close();note(pass?'保存しました。「会話を始める」を押してください。':'')};$('kclose').onclick=()=>$('kdlg').close();
function draw(){$('log').replaceChildren(...(log.length?log:[{t:'まだ会話がありません。'}]).map(m=>{const p=document.createElement('p');if(m.w){const b=document.createElement('b');b.textContent=m.w==='you'?'あなた':'モコ';p.append(b)}p.append(m.t);return p}));
  const s=[...lags].sort((a,b)=>a-b);$('lag').textContent=s.length?`話し終えてから返事まで: 真ん中の値で約${(s[s.length>>1]/1000).toFixed(1)}秒(直近${s.length}回)`:''}
$('logBtn').onclick=()=>{draw();$('dlg').showModal();$('log').scrollTop=1e6};$('close').onclick=()=>$('dlg').close();$('clear').onclick=()=>{log=[];put('moco-log','[]');draw()};
$('c').onclick=()=>{if(M.pet()&&!live){M.mood='happy';setTimeout(()=>M.mood='calm',1800)}};
(function tick(){requestAnimationFrame(tick);M.level=live?live.loud():0})();
show('');
