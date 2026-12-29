// Gemini Live との音声のやり取り。音声はAWSを通らず、ブラウザとGoogleの間を直接流れる。
const WS=window.MOCO_WS||'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const b64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const err=code=>Object.assign(new Error(code),{code});

export async function getToken(pass,voice,handle){
  const body=JSON.stringify({pass,voice,handle});
  // CloudFrontからLambdaへの署名には本文のハッシュが要る
  const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  let r;try{r=await fetch('api/token',{method:'POST',body,headers:{'content-type':'application/json','x-amz-content-sha256':h},signal:AbortSignal.timeout(12000)})}catch{throw err('network')}
  if(r.ok)return r.json();
  throw err(r.status===401?'passphrase':r.status===429?'quota':'server')}

// on: {state, you, say, turn, lag, end}  state は listening / thinking / speaking
export class Live{
  constructor(on){this.on=on;this.src=new Set();this.next=0;this.mode='';this.level=0;this.handle=null;this.tries=0;this.lastVoice=0;this.heard=false;this.active=performance.now()}
  set(m){if(this.mode!==m){this.mode=m;this.on.state(m)}}
  // 必ずボタンを押した処理の中から呼ぶ(iPhoneは押した直後でないと音を出せない)
  async start(pass,voice,useMic=true){this.cred=[pass,voice];
    const C=window.AudioContext||window.webkitAudioContext,ac=this.ac=new C({latencyHint:'interactive'});ac.resume();
    this.out=ac.createAnalyser();this.out.fftSize=512;this.out.connect(ac.destination);this.buf=new Float32Array(512);
    const mic=useMic?this.openMic():null;mic?.catch(()=>{});
    try{const token=getToken(pass,voice);token.catch(()=>{});await mic;await this.connect(await token)}catch(e){this.stop();throw e}
    this.watch=setInterval(()=>{if(performance.now()-this.active>180000)this.end('idle')},5000)}
  async openMic(){if(!navigator.mediaDevices?.getUserMedia)throw err('mic');
    const mod=this.ac.audioWorklet.addModule('worklet.js');mod.catch(()=>{});
    let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})}catch(e){throw err(e.name==='NotAllowedError'?'denied':'mic')}
    if(this.dead){st.getTracks().forEach(t=>t.stop());throw err('stopped')}
    this.stream=st;st.getAudioTracks()[0].onended=()=>this.end('mic');await mod;if(this.dead)throw err('stopped');
    const node=new AudioWorkletNode(this.ac,'mic',{numberOfOutputs:0});this.ac.createMediaStreamSource(st).connect(node);
    node.port.onmessage=({data})=>{const loud=data.rms>.018;if(this.mode!=='speaking')this.level=Math.min(1,data.rms*9);
      if(loud){this.lastVoice=this.active=performance.now();if(this.mode==='listening')this.heard=true;else if(this.mode==='thinking')this.set('listening')}
      else if(this.mode==='listening'&&this.heard&&performance.now()-this.lastVoice>450)this.set('thinking');
      if(this.mode==='thinking'&&performance.now()-this.lastVoice>8000){this.heard=false;this.set('listening')}  // 物音だけで返事が来ないとき
      this.send({realtimeInput:{audio:{data:b64(data.pcm),mimeType:'audio/pcm;rate=16000'}}})}}
  connect({token,model}){return new Promise((ok,ng)=>{if(this.dead)return ng(err('stopped'));
    const ws=new WebSocket(WS+'?access_token='+encodeURIComponent(token));ws.binaryType='arraybuffer';let up=false;
    const t=setTimeout(()=>{ng(err('network'));ws.close()},10000);
    ws.onopen=()=>ws.send(JSON.stringify({setup:{model}}));   // 設定の本体はトークン側に固定してある
    ws.onmessage=e=>{let m;try{m=JSON.parse(typeof e.data==='string'?e.data:new TextDecoder().decode(e.data))}catch{return}
      if(m.setupComplete){clearTimeout(t);up=true;const old=this.ws;this.ws=ws;if(old){old.onclose=old.onmessage=null;old.close()}if(!this.mode)this.set('listening');ok();return}
      this.receive(m)};
    ws.onclose=e=>{clearTimeout(t);if(!up)return ng(err(/quota|exhaust|limit/i.test(e.reason)?'quota':'server'));if(this.ws===ws){this.ws=null;/quota|exhaust/i.test(e.reason)?this.end('quota'):this.again()}}})}
  send(o){if(this.ws?.readyState===1)this.ws.send(JSON.stringify(o))}
  text(q){this.hush();this.active=this.lastVoice=performance.now();this.heard=true;this.set('thinking');this.send({realtimeInput:{text:q}})}
  // 接続は約10分で切れるので、続きから自動でつなぎ直す
  async again(){if(this.dead||this.linking)return;this.linking=true;
    while(!this.dead){try{await this.connect(await getToken(...this.cred,this.handle));this.tries=0;break}
      catch(e){if(++this.tries>3||e.code==='passphrase'||e.code==='quota'){this.end(e.code);break}if(this.tries===2)this.handle=null;await new Promise(r=>setTimeout(r,500*2**this.tries))}}
    this.linking=false}
  receive(m){if(m.sessionResumptionUpdate?.resumable&&m.sessionResumptionUpdate.newHandle)this.handle=m.sessionResumptionUpdate.newHandle;
    if(m.goAway)this.leave=true;
    const c=m.serverContent;if(!c)return;
    if(c.interrupted){this.hush();this.on.turn(true);this.set('listening')}
    if(c.inputTranscription?.text)this.on.you(c.inputTranscription.text);
    if(c.outputTranscription?.text)this.on.say(c.outputTranscription.text);
    for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data&&/^audio\/pcm/.test(p.inlineData.mimeType||'audio/pcm'))this.play(p.inlineData);
    if(c.turnComplete){this.done=true;if(!c.interrupted)this.on.turn(false);this.rest();if(this.leave){this.leave=false;this.again()}}}
  play({data,mimeType}){const s=atob(data),n=s.length>>1;if(!n)return;const rate=+(/rate=(\d+)/.exec(mimeType||'')?.[1]||24000);
    const b=this.ac.createBuffer(1,n,rate),f=b.getChannelData(0);for(let i=0;i<n;i++){const v=s.charCodeAt(2*i)|s.charCodeAt(2*i+1)<<8;f[i]=(v>32767?v-65536:v)/32768}
    const now=this.ac.currentTime;if(!this.src.size){this.next=now+.04;if(this.heard&&this.lastVoice){this.on.lag(performance.now()+40-this.lastVoice);this.heard=false}}   // 少しだけ溜めて音切れを防ぐ
    const a=this.ac.createBufferSource();a.buffer=b;a.connect(this.out);const at=Math.max(this.next,now+.005);a.start(at);this.next=at+b.duration;
    this.src.add(a);a.onended=()=>{this.src.delete(a);this.rest()};this.done=false;this.active=performance.now();this.set('speaking')}
  rest(){if(this.done&&!this.src.size&&(this.mode==='speaking'||this.mode==='thinking')){this.heard=false;this.level=0;this.set('listening')}}
  hush(){for(const a of this.src){a.onended=null;try{a.stop()}catch{}}this.src.clear();this.next=0}
  loud(){if(this.mode==='speaking'){this.out.getFloatTimeDomainData(this.buf);let p=0;for(const v of this.buf)p+=v*v;this.level=Math.min(1,Math.sqrt(p/512)*5)}return this.level}
  stop(){this.dead=true;clearInterval(this.watch);this.hush();this.stream?.getTracks().forEach(t=>t.stop());if(this.ws){this.ws.onclose=null;this.ws.close()}this.ac?.close().catch(()=>{})}
  end(why){if(this.dead)return;this.stop();this.on.end(why)}
}
