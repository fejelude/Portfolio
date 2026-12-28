// Cache the masonry at three depths. Composite moving light and water in
// the existing low-res weather pass, with no texture or GPU context to load.
export function street(w,h){
  const Y=Math.round(h*.72), night='#081322',warm='#ff7a40',cool='#53edf1';
  const plate=()=>{const c=document.createElement('canvas');c.width=w+48;c.height=h;return c};
  let seed=842;
  const rand=n=>Math.floor(n*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296));
  function glow(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col+'84');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function rect(c,x,y,a,b,color){c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),a,b)}
  const layers=[0,1,2].map(depth=>{
    const canvas=plate(),c=canvas.getContext('2d');
    if(!depth){
      const sky=c.createLinearGradient(0,0,0,Y);
      ['#091229','#305671','#fea164'].forEach((v,i)=>sky.addColorStop(i*.5,v));
      rect(c,0,0,w+48,Y,sky);
      glow(c,w*.31,48,50,'#fff0c2');
      c.fillStyle='#ffe8c2';c.beginPath();c.arc(w*.31,48,14,0,7);c.fill();
    }
    for(let x=-5;x<w+48;){
      const width=13+depth*20+rand(18),edge=Math.abs((x+width/2-24)/w-.5);
      if(depth&&edge<(depth===2?.275:.12)){x+=width;continue}
      const top=Math.round(Y*(.29+rand(46)/100-depth*.11-edge*depth*.42));
      const hue=rand(3)?cool:warm,wall=['#254257','#152c41','#0d1c2d'][depth];
      rect(c,x,top,width,Y-top,wall);
      rect(c,x,top,width*.24,Y-top,night+'88');
      rect(c,x+4,top-6,width/2,6,wall);
      rect(c,x+8,top-18,1,16,wall);rect(c,x+8,top-19,1,1,warm);
      rect(c,x+2,top,width-4,1,hue);
      const step=3+depth*3;
      for(let y=top+4;y<Y-7;y+=step+2){
        const lit=!rand(4);
        for(let i=x+3;i<x+width-4;i+=step){
          rect(c,i,y,step-1,step-1,rand(5)?'#203d4d':lit?'#ffc680':hue+'99');
          if(depth===2){rect(c,i+2,y,1,8,wall);rect(c,i,y+2,step,1,wall)}
        }
        if(depth&&lit){
          rect(c,x,y+step-1,width,3,night);
          for(let j=x+2;j<x+width;j+=5)rect(c,j,y+step-4,1,4,'#416071');
        }
      }
      if(depth===2){
        const left=x<w/2,X=left?x+width-11:x-4,sign=left?'ラーメン':'ゲーム';
        const color=left?warm:cool;
        rect(c,X,55,19,82,night);rect(c,X+1,56,17,80,color);rect(c,X+2,57,15,78,'#1a1729');
        c.font='bold 13px sans-serif';c.fillStyle=color;
        for(const [i,k] of [...sign].entries())c.fillText(k,X+3,73+17*i);
        glow(c,X+9,95,50,color);
        rect(c,x,Y-36,width,36,'#050c17');rect(c,x-2,Y-36,width+4,3,color);
        for(let j=x+3;j<x+width-9;j+=11){
          rect(c,j,Y-30,9,26,j%3?color+'7a':'#fce7ba');rect(c,j,Y-23,9,2,night);
          rect(c,j+2,Y-14,5,7,night);
        }
        glow(c,x+width*.5,Y-18,34,color);
      }
      x+=width+1;
    }
    return canvas;
  });
  const strip=plate(),ctx=strip.getContext('2d');
  return (out,t,x,y,scroll)=>{
    const c=ctx;
    for(const [i,layer] of layers.entries()){
      c.drawImage(layer,Math.round(x*(2+5*i)),Math.round((y-1)*i*2-scroll*i*6));
      if(i===1){
        const top=Y-54;
        rect(c,0,top,w+48,6,night);rect(c,0,top+4,w+48,1,'#3d6473');
        for(let i=0;i<w+48;i+=65)rect(c,i,top,5,54,night);
        for(let j=0;j<5;j++){
          const X=t*38%(w+296)-j*49;
          rect(c,X,top-11,48,10,'#54758a');rect(c,X,top-4,48,2,warm);
          for(let n=0;n<7;n++)rect(c,X+n*6+3,top-9,4,4,'#ffdb9a');
          if(!j)glow(c,X+47,top-4,15,'#fffabd');
        }
      }
    }
    for(let i=0;i<3;i++){
      c.strokeStyle=night;c.beginPath();c.moveTo(0,7+i*5);
      c.quadraticCurveTo(w*.4,80+i*15,w+48,6);c.stroke();
    }
    for(const side of [0,1]){
      const X=side?w-4:42;
      glow(c,X,Y-27,35+Math.sin(t*2+side)*9,side?cool:warm);
      for(let n=0;n<5;n++)rect(c,X-6,Y-74+n*6,13,2,Math.floor(t*4)%5===n?'#ffffff':side?cool:warm);
    }
    out.drawImage(strip,-24,0);
    rect(out,0,Y,w,h-Y,night);
    for(let j=0;j<h-Y;j++){
      const v=j/(h-Y), jitter=Math.round((Math.sin(j*13+t*4)+Math.sin(j*39-t*5))*v*6);
      out.globalAlpha=.64-v*.43;
      out.drawImage(strip,24+jitter,Math.max(0,Y-1-Math.floor(j*1.78)),w,1,0,Y+j,w,1);
      if(j%11===0)rect(out,0,Y+j,w,1,night);
    }
    out.globalAlpha=1;
  };
}