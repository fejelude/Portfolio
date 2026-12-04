// Original, deterministic workstation studies. No visitor code is evaluated.
export const LANGUAGE_SECONDS=12;
const ROSE='#FFB6C1', TAU=Math.PI*2;
export const LANGUAGES=[
 ['Luau','Roblox Studio','Lilium.luau','#75cfff','A light in the world','Playtest preview','Explorer','Properties','Workspace / Part / Script','Game view',"local light = Instance.new(\"PointLight\")\nlight.Color = Color3.fromRGB(255, 182, 193)\nlight.Brightness = 2\nlight.Range = 16\nlight.Parent = script.Parent\n\n-- A little light can change\n-- how an entire world is seen."],
 ['JavaScript','Visual Studio Code','memory.js','#f4d675','The art of letting go','Browser preview','Explorer','Preview','src / memory.js','State transition',"const memory = Object.freeze({\n    symbol: \"butterfly\",\n    flower: \"lilium\",\n    color: \"#FFB6C1\"\n});\n\n// Acceptance does not erase appreciation.\n// Moving forward does not require forgetting.\n\nfunction letGo(memory) {\n    return {\n        ...memory,\n        freedom: true\n    };\n}\n\nconst nextChapter = letGo(memory);"],
 ['TypeScript','Visual Studio Code','memory.ts','#80baff','The shape of a memory','Type-check / transpile preview','Explorer','Problems','src / memory.ts','Typed structure',"type Memory = Readonly<{\n    flower: \"lilium\";\n    color: string;\n}>;\n\nconst memory: Memory = {\n    flower: \"lilium\",\n    color: \"#FFB6C1\"\n};\n\n// A memory can keep its meaning\n// even as everything else changes."],
 ['Python','PyCharm','garden.py','#f3c66c','Mathematics of beauty','Script / plot preview','Project','Plots','garden / garden.py','Polar rose curve',"from math import sin, cos, pi\n\npoints = []\n\nfor i in range(720):\n    theta = 2 * pi * i / 720\n    r = sin(3 * theta)\n\n    points.append((\n        r * cos(theta),\n        r * sin(theta)\n    ))\n\n# Not everything beautiful\n# needs to be understood completely."],
 ['C++','Visual Studio','constellation.cpp','#a6b1ff','The constant','Compile / simulation preview','Solution Explorer','Output','simulation / source','Particle positions',"#include <array>\n\nstruct Particle {\n    float x, y;\n    float vx, vy;\n};\n\nconstexpr float rose = 0.714f;\n\nvoid step(std::array<Particle, 16>& stars,\n          float dt) {\n    for (auto& s : stars) {\n        s.x += s.vx * dt;\n        s.y += s.vy * dt;\n    }\n}\n\n// Change is part of every system.\n// Meaning does not have to disappear."],
 ['C#','Unity Editor','Lilium.cs','#c2a5ff','Time and becoming','Play Mode preview','Hierarchy','Inspector','Scene / Lilium / Script','Scene view',"using UnityEngine;\n\npublic class Lilium : MonoBehaviour\n{\n    [SerializeField]\n    float speed = 20f;\n\n    void Update()\n    {\n        transform.Rotate(\n            Vector3.up,\n            speed * Time.deltaTime\n        );\n    }\n}\n\n// Time moves forward.\n// Beauty can exist in every chapter."],
 ['Rust','RustRover','memory.rs','#f3a376','Appreciation without ownership','Cargo check / run preview','Project','Run','src / memory.rs','Borrowed reference',"fn appreciate(light: &str) {\n    println!(\"{}\", light);\n}\n\nfn main() {\n    let lilium = String::from(\n        \"A beautiful memory\"\n    );\n\n    appreciate(&lilium);\n\n    println!(\"{}\", lilium);\n}\n\n// Appreciation does not require ownership."],
 ['GLSL','Shader workstation','lilium.frag','#bda5ff','The light that remains','Fragment preview','Uniforms','Viewport','uResolution / vec2','Procedural light',"precision mediump float;\n\nuniform vec2 uResolution;\n\nvoid main() {\n    vec2 p = (\n        gl_FragCoord.xy - 0.5 * uResolution\n    ) / uResolution.y;\n\n    vec3 rose = vec3(1.0, 0.714, 0.757);\n\n    float light = exp(-8.0 * length(p));\n\n    gl_FragColor = vec4(\n        rose * light, 1.0\n    );\n}\n\n// Light can leave a place\n// without losing its meaning."]
].map(([name,environment,file,tone,title,run,side,panel,tree,output,code])=>Object.freeze({name,environment,file,tone,title,run,side,panel,tree,output,code}));
const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function languagePhase(time,resting=false){
 const t=resting?LANGUAGE_SECONDS:Math.max(0,Math.min(LANGUAGE_SECONDS,time));
 return {t,typing:smooth((t-.9)/4.7),reveal:smooth((t-6.6)/2.2),signature:smooth((t-8.1)/1.1)*(1-.55*smooth((t-10.6)/1.4)),status:t<.9?'Opening workspace':t<5.7?'Editing source':t<6.6?'Preparing preview':'Preview ready'};
}
const words=/^(?:const|local|let|fn|function|return|type|Readonly|from|import|for|in|range|struct|float|void|constexpr|auto|using|public|class|uniform|precision|mediump|vec[234]|true|new|main|int|String|MonoBehaviour)$/;
export function tokenize(line){
 const comment=line.trimStart().startsWith('//')||line.trimStart().startsWith('--')||(/^\s*#/.test(line)&&!/^\s*#include/.test(line));
 if(comment)return [{text:line,kind:'comment'}];
 return (line.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?f?\b|\b[A-Za-z_][\w]*\b|[^\w"']+|./g)||[]).map(text=>({text,kind:words.test(text)?'keyword':/^["']/.test(text)?'string':/^\d/.test(text)?'number':'plain'}));
}
const tokenLines=LANGUAGES.map(l=>l.code.split('\n').map(tokenize));
function writeLine(doc,element,tokens){
 for(const {text,kind} of tokens){const span=doc.createElement('span');span.className='dw-token-'+kind;span.textContent=text;element.append(span);}
}
// Only update when the visible source-line count or selected study changes.
export function updateLanguageEditor(entry,index,time,resting){
 const el=entry.el,lang=LANGUAGES[index],phase=languagePhase(time,resting),lines=tokenLines[index];
 const count=Math.min(lines.length,Math.floor(phase.typing*lines.length+.0001));
 if(entry.editorIndex!==index){
  entry.editorIndex=index;entry.editorCount=-1;entry.editorStatus='';
  el.style.setProperty('--dw-accent',lang.tone);
  for(const key of ['environment','file','side','panel','tree','output'])el.querySelector('[data-lang-'+key+']').textContent=lang[key];
  el.querySelectorAll('[data-lang-source]').forEach((node,i)=>{node.hidden=i!==index;});
 }
 const code=el.querySelector('[data-lang-code]');
 if(entry.editorCount!==count){
  const doc=el.ownerDocument, fragment=doc.createDocumentFragment();
  // The complete source remains available in the inspector; the animated window follows the edit.
  const first=Math.max(0,count-8);
  for(let i=first;i<count;i++){
   const line=doc.createElement('div'),n=doc.createElement('span');n.className='dw-line-no';n.textContent=String(i+1);line.append(n);writeLine(doc,line,lines[i]);fragment.append(line);
  }
  const cursor=doc.createElement('span');cursor.className='dw-editor-cursor';cursor.textContent='▌';fragment.append(cursor);
  code.replaceChildren(fragment);entry.editorCount=count;
 }
 const status=phase.t>=5.7&&phase.t<6.6?lang.run:phase.status;
 if(entry.editorStatus!==status){el.querySelector('[data-lang-status]').textContent=status;entry.editorStatus=status;}
 const signature=String(phase.signature>.25);
 if(el.dataset.langLight!==signature)el.dataset.langLight=signature;
}
function painter(c){
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(0,w),Math.max(0,h));};
 const path=(pts,color,fill)=>{if(!pts.length)return;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(Math.round(x)+.5,Math.round(y)+.5):c.moveTo(Math.round(x)+.5,Math.round(y)+.5));if(fill){c.closePath();c.fillStyle=fill;c.fill();}if(color){c.strokeStyle=color;c.stroke();}};
 const ellipse=(x,y,rx,ry,color,fill)=>path(Array.from({length:49},(_,i)=>[x+rx*Math.cos(i*TAU/48),y+ry*Math.sin(i*TAU/48)]),color,fill);
 const glow=(x,y,r,color)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffb6c100');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);};
 const alpha=(value,fn)=>{c.save();c.globalAlpha=clamp(value);fn();c.restore();};
 return {rect,path,ellipse,glow,alpha};
}
const point=(x,y,a,r,sy=1)=>[x+Math.cos(a)*r,y+Math.sin(a)*r*sy];
function butterfly(g,x,y,t,style,opacity=1,size=1){
 if(opacity<=0)return;
 g.alpha(opacity,()=>{
 const flap=.62+.38*Math.abs(Math.cos(t*5)), w=11*size*flap,h=9*size;
 for(const side of [-1,1]){
  const pts=[[x,y],[x+side*w*.5,y-h],[x+side*w,y-h*.64],[x+side*w*.9,y-h*.1],[x+side*w*.46,y+h*.73],[x+side*w*.18,y+h*.45],[x,y]];
  if(style===0||style===2||style===5)g.path(pts,ROSE,style===0?'#bc7199':'#6e466e');
  else for(let i=0;i<pts.length-1;i++)for(let j=0;j<5;j++){const a=j/5;g.rect(pts[i][0]*(1-a)+pts[i+1][0]*a,pts[i][1]*(1-a)+pts[i+1][1]*a,1,1,ROSE);}
  if(style===3||style===7)for(let i=0;i<18;i++){const a=i*TAU/18;g.rect(x+side*Math.sin(a)*Math.sin(a)*w,y+Math.cos(a)*h,1,1,'#ffdbe8');}
 }
 g.path([[x,y-h*.36],[x,y+h*.54]],'#fff0f6');
 });
}
function lily(g,x,y,r,turn,tone=ROSE){
 for(let i=0;i<6;i++){const a=turn+i*TAU/6;g.path([[x,y],point(x,y,a-.34,r*.7),point(x,y,a,r),point(x,y,a+.34,r*.7)],tone,'#754a7b');}
 g.rect(x-2,y-2,4,4,'#fff0db');
}
function base(g,tone,index){
 g.rect(0,0,216,112,'#070e1d');g.rect(2,2,212,108,'#111b30');
 g.rect(6,6,204,100,'#0a1223');
 for(let i=0;i<34;i++){const x=10+(i*73)%195,y=9+(i*31)%92;g.rect(x,y,1,i%7?1:2,i%8?'#263951':'#50617f');}
 for(const [x,y,sx,sy] of [[9,9,1,1],[207,9,-1,1],[9,103,1,-1],[207,103,-1,-1]])g.path([[x+sx*7,y],[x,y],[x,y+sy*7]],tone);
 g.rect(15,101,186,1,'#293b55');
 g.rect(15,101,18+index*8,1,tone);
}
function luau(g,t,p,s){
 g.path([[35,72],[108,43],[181,72],[108,100]],'#537d91','#1d3448');
 g.path([[35,72],[108,100],[108,106],[35,78]],'#38516a','#12263c');
 g.path([[108,100],[181,72],[181,78],[108,106]],'#38516a','#172a40');
 g.glow(109,63,49,'rgba(255,182,193,'+(.04+.52*p)+')');
 for(let i=0;i<7;i++){const x=65+i*14,y=74+Math.abs(i-3)*2,h=8+(i*13)%26;g.path([[x,y],[x,y-h],[x+7,y-h-4],[x+13,y-h],[x+13,y],[x+7,y+4]],'#4f8095',p>.5?'#5e506d':'#263b50');}
 g.path([[98,76],[98,61],[109,55],[120,61],[120,76],[109,83]],'#8ee5ef','#24374d');
 g.rect(106,59,6,7,p>.5?ROSE:'#40566b');if(p>.3)lily(g,109,54,7,0);
 butterfly(g,140+10*Math.sin(t),39+4*Math.cos(t),t,0,s,.6);
}
function javascript(g,t,p,s){
 g.ellipse(79,67,43,15,'#514061');g.ellipse(79,67,30,9,'#835d88');
 for(let i=0;i<72;i++){const a=i*2.39996,r=12+(i*19)%41;g.rect(80+Math.cos(a)*r,61+Math.sin(a)*r*.53,1,1,i%5?'#8a6087':'#ffe3ec');}
 g.glow(79,61,37,'rgba(255,182,193,.32)');lily(g,79,69,12,.2);
 const flight=smooth((t-7.3)/3.5),x=79+105*flight,y=50-23*flight+4*Math.sin(t*1.6);
 for(let i=0;i<20;i++){const u=Math.max(0,flight-i*.025);g.rect(79+105*u,50-23*u+5*Math.sin(t-i*.3),1,1,'#a971ae');}
 butterfly(g,x,y,t,1,s,1.6);
}
function typescript(g,t,p,s){
 for(let i=0;i<4;i++){const y=81-i*15,d=16+Math.sin(i*2)*5,x=108+(1-p)*Math.sin(i*3)*58;
 g.path([[x-48,y],[x,y-d],[x+48,y],[x,y+d],[x-48,y]],'#72b8f1','#192e50');
 for(let j=0;j<5;j++)g.path([[x-40+j*20,y-3],[x-20+j*10,y-10]],'#375f87');
 if(i>0)g.path([[x-48,y],[x-48,y+15],[x,y+31],[x+48,y+15],[x+48,y]],'#436a9c');}
 lily(g,108,35,23,.5);butterfly(g,156,27,t,2,s,.7);
}
const rosePoints=Array.from({length:720},(_,i)=>{const a=TAU*i/720,r=Math.sin(3*a);return [108+44*r*Math.cos(a),56+44*r*Math.sin(a)];});
function python(g,t,p,s){
 for(let x=22;x<200;x+=12)g.path([[x,14],[x,96]],'#26394d');for(let y=14;y<98;y+=12)g.path([[22,y],[194,y]],'#26394d');
 g.path([[22,56],[194,56]],'#69829b');g.path([[108,14],[108,96]],'#69829b');
 const n=Math.floor(720*p);if(n>1)g.path(rosePoints.slice(0,n),'#f4c66b');
 for(let i=0;i<n;i+=4)g.rect(...rosePoints[i],1,1,ROSE);
 g.ellipse(108,56,45,45,'#3e4665');butterfly(g,162,28,t,3,s,.8);
}
function cpp(g,t,p,s){
 const stars=[];for(let i=0;i<16;i++){const a=i*TAU/16,step=(t-6.6)*p;const x=108+Math.cos(a)*24+Math.cos(a)*step*10,y=56+Math.sin(a)*12+Math.sin(a)*step*4;stars.push([x,y]);
 g.path([[108+Math.cos(a)*24,56+Math.sin(a)*12],[x,y]],'#334a74');
 g.rect(x-1,y-1,3,3,i===7?ROSE:'#c8d4ff');}
 g.ellipse(108,56,65,27,'#35496c');g.ellipse(108,56,83,37,'#334060');
 g.path([...stars,stars[0]],'#8098df');butterfly(g,108,56,t,4,s,.75);
}
function csharp(g,t,p,s){
 const angle=(t-6.6)*.35*p;
 g.ellipse(108,88,62,13,'#9271bd','#271e42');
 for(let i=0;i<6;i++){const a=i*TAU/6+angle,x=108+Math.cos(a)*30,y=63+Math.sin(a)*10;
 g.path([[108,76],[x,y-25],[x+Math.cos(a)*15,y-39],[x+Math.sin(a)*12,y-12],[108,76]],'#e0c3ff',i%2?'#946491':'#694e93');}
 g.glow(108,47,42,'rgba(255,182,193,.25)');g.rect(106,62,4,17,'#ffd6df');
 butterfly(g,153+9*Math.cos(angle),40,t,5,s,.7);
}
function rust(g,t,p,s){
 for(let y=24;y<=84;y+=15)for(let x=25;x<=85;x+=15){g.rect(x,y,12,12,'#49333c');g.rect(x+2,y+2,8,8,'#7b5343');}
 g.rect(25,54,42,12,'#9a6451');g.rect(27,56,38,8,'#251c2c');g.rect(42,57,5,6,ROSE);
 const x=132+12*Math.sin(t*.7),y=50+7*Math.sin(t*.9);
 if(t<10.4){g.path([[67,60],[95,60],[95,y],[95+(x-95)*p,y]],'#d49c6b');g.rect(92,57,6,6,'#d49c6b');}
 g.glow(x,y,32,'rgba(255,182,193,.33)');butterfly(g,x,y,t,6,s,1.3);
 for(let i=0;i<3;i++)g.ellipse(x,y,26+i*5,15+i*4,'#49384d');
}
const radialCells=[];
for(let y=10;y<102;y+=4)for(let x=10;x<206;x+=4){const v=Math.exp(-8*Math.hypot((x-108)/112,(y-56)/112));if(v>.015)radialCells.push([x,y,'rgba(255,182,193,'+v.toFixed(3)+')']);}
function glsl(g,t,p,s){
 // Precomputed radial exponential field; no separate WebGL context.
 g.alpha(p,()=>{for(const [x,y,color] of radialCells)g.rect(x,y,4,4,color);});
 for(let j=0;j<5;j++){const pts=[];for(let i=0;i<=96;i++){const a=i*TAU/96,r=18+j*9+3*Math.sin(a*6+t*.4);pts.push([108+r*Math.cos(a),56+r*Math.sin(a)*.64]);}g.path(pts,j%2?'#705e9d':'#3c829d');}
 g.glow(108,56,36,'rgba(255,182,193,.4)');if(t<11.5)butterfly(g,108,54,t,7,s,2.1);
}
const artworks=[luau,javascript,typescript,python,cpp,csharp,rust,glsl];
export function drawLanguage(c,index,time,resting=false){
 const lang=LANGUAGES[index],phase=languagePhase(time,resting),g=painter(c);
 base(g,lang.tone,index);
 if(phase.t<6.6){
  // Each environment has its own low-light output scaffold during editing.
  g.alpha(.15+.12*smooth(phase.t/1.1),()=>artworks[index](g,6.6,0,0));
  g.rect(24,95,168,2,'#2a3851');g.rect(24,95,168*phase.typing,2,lang.tone);return;
 }
 artworks[index](g,phase.t,phase.reveal,phase.signature);
}
