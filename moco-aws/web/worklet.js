// マイクの音を 16kHz・16bit・モノラルに直し、40msごとに渡す
class Mic extends AudioWorkletProcessor{
  constructor(){super();this.step=sampleRate/16000;this.need=this.step;this.sum=0;this.n=0;this.out=new Int16Array(640);this.i=0;this.pow=0}
  process(inputs){const x=inputs[0][0];if(!x)return true;
    for(const v of x){this.sum+=v;this.n++;this.need--;   // 1サンプル分の区間を平均してから間引く(折り返し雑音を抑える)
      if(this.need<=0){const s=Math.max(-1,Math.min(1,this.sum/this.n));this.need+=this.step;this.sum=this.n=0;this.pow+=s*s;this.out[this.i++]=s*32767;
        if(this.i===640){const pcm=this.out.buffer;this.port.postMessage({pcm,rms:Math.sqrt(this.pow/640)},[pcm]);this.out=new Int16Array(640);this.i=0;this.pow=0}}}
    return true}
}
registerProcessor('mic',Mic);
