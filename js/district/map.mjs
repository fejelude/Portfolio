import {SPARKS,STOPS,ALL} from './drive.mjs';

// A second, interactive projection for blocked, lost or unavailable WebGL.
import {district} from './routes.mjs';
export function overhead(canvas){
  const ctx=canvas.getContext('2d');
  let scale=1,w=0,h=0,cx=0,cz=0;
  function resize(width,height){
    w=width;h=height;scale=Math.min(w,h)/33;
    const dpr=Math.min(1.6,window.devicePixelRatio||1);
    canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function rect(x,z,a,b,c){
    ctx.fillStyle=c;ctx.fillRect(x-a/2,z-b/2,a,b);
  }
  function draw(car,t,yaw,playing){
    cx=playing?car.x:0;cz=playing?car.z:0;
    ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);
    if(playing){
      ctx.translate(-cx,-cz);
      const radiusX=w/scale/2+12,radiusZ=h/scale/2+12;
      rect(cx,cz,radiusX*2,radiusZ*2,'#252044');
      const left=12*Math.floor((cx-radiusX)/12),top=12*Math.floor((cz-radiusZ)/12);
      for(let x=left+6;x<cx+radiusX;x+=12)for(let z=top+6;z<cz+radiusZ;z+=12){
        const {sea,urban,code,palms,snow}=district(x,z);
        const border=sea?'#4488db':!urban?snow?'#a7bbde':'#47a99c':code==='KOR'?'#62e9fe':code==='JPN'?'#fe89ce':palms?'#84efda':'#ffab73';
        rect(x,z,8,8,border);rect(x,z,7.65,7.65,sea?'#114677':urban?'#382e57':'#204a52');
        for(let j=0;j<4;j++){
          const a=x+(j%2?1.8:-1.8),b=z+(j>1?1.8:-1.8);
          rect(a,b,urban?3:2,sea?.18:urban?3:2,urban?'#6a549a':border);
          if(urban)rect(a,b-1,2,.25,border);
        }
      }
    }else{
    rect(0,0,28.7,28.7,car.found===ALL?'#ffce66':'#9977dc');
    rect(0,0,28.3,28.3,'#312d53');
    for(const x of [-12,0,12])for(let i=-10;i<=10;i+=1.33){
      if(Math.abs(i)<1.6)continue;
      rect(x,i,.08,.58,'#9b95bd');rect(i,x,.58,.08,'#9b95bd');
    }
    }
    if(car.race){
      const [x,z]=car.race.points[car.race.gate];
      ctx.strokeStyle='#77ffee';ctx.lineWidth=.22;ctx.beginPath();ctx.arc(x,z,1.95,0,Math.PI*2);ctx.stroke();
    }
    STOPS.forEach(({x,z,gate,color,name},i)=>{
      rect(x,z,8,8,color);rect(x,z,7.8,7.8,'#171631');
      for(let j=0;j<12;j++){
        const dx=(j%4-1.5)*1.6,dz=(Math.floor(j/4)-1)*2;
        rect(x+dx,z+dz,1.27,1.75,'#3c325d');
        rect(x+dx,z+dz-.6,.95,.24,color);
      }
      rect(x,z,7,2,'#17132b');ctx.font='bold 1.14px monospace';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(name,x,z);
      ctx.beginPath();ctx.arc(...gate,.83+.1*Math.sin(t*2+i),0,2*Math.PI);
      ctx.lineWidth=.13;ctx.strokeStyle=color;ctx.stroke();
    });
    SPARKS.forEach(([x,z],i)=>{
      if(car.found & (1<<i))return;
      ctx.save();ctx.translate(x+(playing?car.city[2]:0),z+(playing?car.city[3]:0));ctx.rotate(t*1.6+.8);
      rect(0,0,.66,.66,'#ffdf70');ctx.restore();
    });
    ctx.translate(cx,cz);ctx.rotate(car.angle);
    rect(0,0,1.34,2.28,car.found===ALL?'#ffbf38':'#ddd6ff');rect(0,-.12,1.11,1.22,'#302059');
    rect(0,-.94,1.53,.25,'#ff699a');
    for(const i of [-1,1])rect(i*.42,1.12,.37,.28,'#93ffff');
    ctx.restore();
  }
  function pick(x,y){
    return STOPS.findIndex(s=>Math.abs((x-w/2)/scale-s.x)<4 && Math.abs((y-h/2)/scale-s.z)<4);
  }
  return {draw,resize,pick,point:(x,y,z)=>[w/2+(x-cx)*scale,h/2+(z-cz)*scale],dispose(){}};
}
