// Small orthographic renderer. Plate edges stay crisp at every orientation.
// Local coordinates are projected anew for drag, keyboard and pointer input.
export function mountBoard(button,signal,invalidate){
  const canvas=button.querySelector('canvas'),g=canvas.getContext('2d');
  if(!g)return ()=>{};
  button.hidden=false;
  let assembled=false,target=.68,angle=target,pitch=.44,hover=0,spread=1,drag=null,moved=false;
  function toggle(){
    assembled=!assembled;
    button.setAttribute('aria-pressed',String(assembled));
    button.setAttribute('aria-label',assembled?'Separate the circuit board layers':'Assemble the circuit board');
    invalidate();
  }
  button.addEventListener('click',e=>{if(!moved||!e.detail)toggle();moved=false;},{signal});
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    moved=false;drag={id:e.pointerId,x:e.clientX,start:target};
    button.setPointerCapture(e.pointerId);
  },{signal});
  button.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId){
      const dx=e.clientX-drag.x;
      moved||=Math.abs(dx)>4;
      if(moved)target=drag.start+dx*.012;
      invalidate();
    }
  },{signal});
  button.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  button.addEventListener('pointerenter',()=>{hover=1;},{signal});
  button.addEventListener('pointerleave',()=>{hover=0;},{signal});
  button.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();target+=(e.key==='ArrowLeft'?-1:1)*Math.PI/8;invalidate();
  },{signal});
  let elapsed=0;
  return (dt,pan,animate)=>{
    const w=Math.round(button.clientWidth*Math.min(window.devicePixelRatio||1,1.85));
    if(!w)return;
    const h=Math.round(w*.84);
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
    elapsed=animate?elapsed+dt:0;
    const t=elapsed;
    const a=animate?1-Math.exp(-dt*9):1;
    const sway=animate&&!drag?Math.sin(t*.42)*.095+pan.x*.065:0;
    angle+=(target+sway-angle)*a;
    spread+=((assembled?0:1)-spread)*a;
    pitch+=(.445+(animate?pan.y*.043+hover*.045:0)-pitch)*a;
    const c=Math.cos(angle),s=Math.sin(angle);
    g.setTransform(w/540,0,0,w/540,w/2,h*.565);
    g.clearRect(-270,-260,540,460);
    const project=(x,y,z)=>[x*c-z*s,(x*s+z*c)*pitch-y];
    function path(points,ink,weight=1,fill){
      g.beginPath();
      for(const p of points)g.lineTo(...p);
      if(fill){g.closePath();g.fillStyle=fill;g.fill();}
      if(ink){g.lineWidth=weight;g.strokeStyle=ink;g.stroke();}
    }
    const point=(x,y,z,color,r=2)=>{
      g.beginPath();g.arc(...project(x,y,z),r,0,Math.PI*2);g.fillStyle=color;g.fill();
    };
    function outline(r,y,cut=13,x=0,z=0){
      const m=r-cut;
      return [[-m,-r],[m,-r],[r,-m],[r,m],[m,r],[-m,r],[-r,m],[-r,-m]].map(([i,j])=>project(x+i,y,z+j));
    }
    function slab(x,z,y,r,thickness,cut,ink,top,left,right){
      const rim=outline(r,y,cut,x,z),under=outline(r,y-thickness,cut,x,z);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        if(rim[i][0]<=rim[j][0])continue;
        path([rim[i],rim[j],under[j],under[i]],ink,.7,rim[i][1]>rim[j][1]?left:right);
      }
      path(rim,ink,1.2,top);
    }
    const gap=17+spread*(46+3*Math.sin(t*1.5)),base=gap-10;
    const colors=['#b990ff','#61cfff','#88fff2'];
    for(let l=0;l<3;l++){
      const y=-base+l*gap,r=146-l*10,tint=colors[l];
      const grad=g.createLinearGradient(-125,-5,96,58);
      grad.addColorStop(0,l===2?'#378c9bdd':'#345483da');
      grad.addColorStop(.54,l===0?'#35266eef':'#172c55f5');
      grad.addColorStop(1,'#57429cda');
      slab(0,0,y,r,10,16,tint,grad,'#1b2057','#323a79');
      const border=outline(r-6,y);
      path([...border,border[0]],tint+'92',1);
      for(let j=0;j<4;j++){
        const ux=[1,0,-1,0][j],uz=[0,-1,0,1][j];
        const coords=(a,b)=>[a*ux+b*uz,y+1,a*uz-b*ux];
        const pt=(a,b)=>project(...coords(a,b));
        for(let k=-6;k<=6;k++){
          const v=k*8,u=65+(k+6)%3*7;
          path([pt(40,v),pt(u,v),pt(u+19,v*1.48),pt(r-13,v*1.48)],tint+'80',.8);
          path([pt(r-8,v*1.55),pt(r-2,v*1.55)],'#fff0b5',3.2);
          if((k+j)%4===0)point(...coords(u,v),tint,1.8);
          if((k+j)%5===0){
            const f=(t*.47+Math.abs(k*.31)+j*.23)%1;
            const p=40+f*(r-53);
            point(...coords(p,v*(1+.48*Math.max(0,Math.min(1,(p-u)/19)))),'#fffbd3',2.1);
          }
        }
        const pin=r-22;
        point(...coords(pin,pin),'#161c45',5);
        point(...coords(pin,pin),tint,2.7);
        if(l<2)path([pt(pin,pin),[pt(pin,pin)[0],pt(pin,pin)[1]-gap+10]],tint+'80',1);
      }
    }
    const top=base+20;
    slab(0,0,top,56,9,6,'#7da2fa','#151d43','#090f29','#121740');
    slab(0,0,top+4,46,4,4,'#a8faff','#303f72','#3a4793','#5e70cb');
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const y=top+8+(i===0&&j===0?10:3)+spread*(9+Math.sin(t*1.6+i+j)*4);
      const tint=['#67d7f2','#9fedff','#bfb2ff'][i+1];
      slab(i*29,j*29,y,12.8,y-top-4,1.7,'#d1f7ff',tint,'#3e6ad2','#417caf');
    }
    for(let i=0;i<15;i++){
      const k=i*2.4+.055*t;
      const x=188*Math.sin(k),z=188*Math.cos(k);
      point(x,16+72*Math.sin(i*29+.4*t),z,colors[i%3],1.5+Math.cos(t+i));
    }
  };
}
