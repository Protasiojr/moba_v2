export class Audio {
 ctx?:AudioContext;volume=.25;muted=false;
 unlock(){this.ctx??=new AudioContext();void this.ctx.resume();}
 play(type:string){if(!this.ctx||this.muted)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);const victory=type==='capture'||type==='victory';const f=type==='hit'?100:type==='death'?65: type==='pickup'?700:victory?520:240;o.type=type==='hit'||type==='bazooka'?'sawtooth':'sine';o.frequency.setValueAtTime(f,c.currentTime);o.frequency.exponentialRampToValueAtTime(victory?1040:Math.max(40,f*.4),c.currentTime+.18);g.gain.setValueAtTime(this.volume*.3,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.25);o.start();o.stop(c.currentTime+.26);}
}
