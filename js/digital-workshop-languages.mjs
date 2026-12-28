// Short excerpts, with the adjustable literal marked by @. No visitor code is evaluated.
import {renderStudy} from './language-art.mjs';
export const LANGUAGE_SECONDS=12;
export const TYPING_END=6.57;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const LANGUAGES=[
 ['Luau','Roblox Studio','Lilium.luau','#75cfff','Tap to change the time of day','Explorer','Properties','Workspace / Shrine','Game view',
  ['Floors',1,5,3],['Placing stones','Building the shrine','Lighting lanterns'],
`local floors = @
local shrine = workspace.Shrine
local base = placeStones(shrine)

for i = 1, floors do
    local y = (i - 1) * 8
    placeFloor(base, y)
    placeRoof(base, y + 6)
end

growCherryTrees(base)
for _, lamp in lanterns(base) do
    lamp.PointLight.Enabled = true
end`],
 ['JavaScript','Visual Studio Code','memory.js','#f4d675','Tap to send a ripple through the net','Explorer','Preview','src / memory.js','Spring physics',
  ['Tension',2,14,7],['Placing beads','Connecting springs','Following the pointer'],
`const tension = @
const beads = makeGrid(17, 9)

function step(dt) {
  for (const b of beads) {
    pullToOrigin(b, tension)
    linkNeighbours(b)
    pushAway(b, pointer)
    b.vx *= Math.exp(-4 * dt)
    b.vy *= Math.exp(-4 * dt)
    b.x += b.vx * dt
    b.y += b.vy * dt
  }
}`],
 ['TypeScript','Visual Studio Code','memory.ts','#80baff','Tap to switch the flower type','Explorer','Components','src / memory.ts','Component preview',
  ['Petals',3,12,6],['Defining the types','Passing props','Rendering petals'],
`type Kind = "lily" | "daisy"
type Props = {
  kind: Kind
  petals: number
}

const props: Props = {
  kind: "lily",
  petals: @
}

function Flower(p: Props) {
  return ring(p.petals, p.kind)
}`],
 ['Python','PyCharm','garden.py','#f3c66c','Tap to trace the curve again','Project','Plots','garden / garden.py','Polar rose',
  ['k',2,11,5],['Setting up the axes','Sampling angles','Tracing the rose'],
`from math import sin, cos, pi
k = @
points = []

for i in range(1441):
    a = 2 * pi * i / 1440
    r = sin(k * a)
    points.append((
        r * cos(a),
        r * sin(a)
    ))

plot(points)`],
 ['C++','Visual Studio','constellation.cpp','#a6b1ff','Tap to scatter the stars','Solution Explorer','Output','simulation / source','Particle field',
  ['Arms',2,7,4],['Seeding stars','Winding the arms','Projecting orbits'],
`constexpr int arms = @;
void orbit(Star& s, float dt,
           float t) {
    float r = s.radius;
    float arm = s.id % arms;
    s.phase += dt * 0.34f;
    float drift = 0.23f
        * sin(t * 0.83f);
    float a = tau * arm / arms
        + r * 3 + s.phase
        + drift / (r + 0.4f);
    s.pos = {
        r * cos(a), s.height,
        r * sin(a)
    };
    project(s.pos);
}`],
 ['C#','Unity Editor','Lilium.cs','#c2a5ff','Tap to jump and catch a crystal','Hierarchy','Inspector','Scene / Bunny','Play mode',
  ['Jump',6,13,10],['Growing the garden','Spawning crystals','Ready to jump'],
`using UnityEngine;

public class Lilium : MonoBehaviour
{
    public Rigidbody body;
    public float jump = @f;

    public void Jump()
    {
        if (!Grounded()) return;
        body.AddForce(Vector3.up
            * jump, ForceMode.Impulse);
    }
}`],
 ['Rust','RustRover','memory.rs','#f3a376','Tap to process another batch','Project','Threads','src / memory.rs','Shared memory',
  ['Workers',2,5,3],['Allocating memory','Splitting the slice','Joining threads'],
`use std::thread;
let workers = @;
let mut data = [0u8; 60];

thread::scope(|s| {
    let n = data.len() / workers;
    for chunk in data.chunks_mut(n) {
        s.spawn(move || {
            for item in chunk {
                *item += 1;
            }
        });
    }
});`],
 ['GLSL','Shader workstation','lilium.frag','#bda5ff','Tap to shift the sky','Uniforms','Viewport','uTime / uPointer','Fragment shader',
  ['Petals',3,10,6],['Mapping the sky','Marching rays','Lighting the surface'],
`const float petals = @.0;
float flower(vec3 p) {
  float a = atan(p.z, p.x);
  float r = length(p.xz);
  float arch = cos(petals * a);
  float edge = .78 + .21 * arch;
  float lip = .43 * r * r;
  float y = p.y - lip
      - .12 * arch * r;
  return max(abs(y) - .035,
             r - edge);
}`]
].map(([name,environment,file,tone,title,side,panel,tree,output,control,steps,template])=>Object.freeze({
 name,environment,file,tone,title,side,panel,tree,output,control,steps,template,code:template.replace('@',control[3])
}));

export function languagePhase(time,resting=false){
 const t=resting?LANGUAGE_SECONDS:Math.max(0,time);
 const typing=clamp((t-.12)/(TYPING_END-.12));
 return {t,typing,reveal:smooth(typing*1.4),signature:smooth((typing-.65)/.35)};
}
const words=/^(?:const|local|let|mut|fn|function|return|type|Readonly|from|import|for|in|of|range|struct|float|void|constexpr|auto|using|public|class|uniform|precision|mediump|vec[234]|true|new|main|int|String|MonoBehaviour|number|do|end|if|use|move|Rigidbody|Vector3|Kind|Props|Star|thread)$/;
export function tokenize(line){
 if(/^\s*(?:\/\/|--|#(?!include))/.test(line))return [{text:line,kind:'comment'}];
 return (line.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?f?\b|\b[A-Za-z_][\w]*\b|[^\w"']+|./g)||[]).map(text=>({text,kind:words.test(text)?'keyword':/^["']/.test(text)?'string':/^\d/.test(text)?'number':'plain'}));
}
export function sourceFor(index,value,alt=false){
 const l=LANGUAGES[index];
 const code=l.template.replace('@',value??l.control[3]);
 return index===2&&alt?code.replace('kind: "lily"', 'kind: "daisy"'):code;
}
export function drawLanguage(ctx,index,time,resting=false,state={},gpu){
 const lang=LANGUAGES[index],phase=languagePhase(time,resting);
 const t=phase.t,value=state.value??lang.control[3];
 const row=phase.typing*(lang.code.split('\n').length);
 const cue=(line,duration=1)=>smooth((row-line+1)/duration);
 const input={...phase,row,cue,value,tone:lang.tone,x:state.x||0,y:state.y||0,age:t-(state.hit??-100),
  taps:state.taps||0,still:resting,dt:resting?0:Math.min(.06,Math.max(0,t-(state.last??t))),state};
 state.last=t;
 renderStudy(ctx,index,input,gpu);
}

function writeLine(el,line,limit){
 const doc=el.ownerDocument;
 for(const {text,kind} of tokenize(line)){
  const span=doc.createElement('span');span.className='dw-token-'+kind;
  span.textContent=text.slice(0,limit);el.append(span);
  limit-=text.length;if(limit<=0)break;
 }
}
export function updateLanguageEditor(entry,index,time,resting){
 const el=entry.el,lang=LANGUAGES[index],phase=languagePhase(time,resting),s=entry.demo;
 const change=entry.editorIndex!==index;
 const doc=el.ownerDocument,code=el.querySelector('[data-lang-code]');
 if(change){
  entry.editorIndex=index;
  el.style.setProperty('--dw-accent',lang.tone);
  for(const key of ['environment','file','side','panel','tree','output'])el.querySelector('[data-lang-'+key+']').textContent=lang[key];
  el.querySelectorAll('[data-lang-source]').forEach((node,i)=>node.hidden=i!==index);
  const [label,min,max]=lang.control;
  const slider=el.querySelector('[data-lang-param]');
  slider.setAttribute('aria-label',label);slider.min=min;slider.max=max;slider.value=s.value;
  el.querySelector('[data-lang-label]').textContent=label;
  entry.canvas.parentElement.setAttribute('aria-label',lang.title.replace('Tap to ', '').replace(/^./,x=>x.toUpperCase()));
  if(!resting&&code.animate){
   for(const node of el.querySelectorAll('.dw-lang-tab,.dw-lang-sidebar,.dw-lang-code')){
    node.getAnimations().forEach(a=>a.cancel());
    node.animate([{opacity:.18,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:350,easing:'cubic-bezier(.16,.83,.24,1)'});
   }
  }
 }
 const alt=index===2&&s.taps%2===1;
 if(s.displayValue!==s.value||s.alt!==alt){
  s.displayValue=s.value;s.alt=alt;
  const source=sourceFor(index,s.value,alt);
  s.lines=source.split('\n');s.literal=lang.template.split('\n').findIndex(l=>l.includes('@'));s.count=-1;
  el.querySelector('[data-lang-current]').textContent=source;
  el.querySelector('[data-lang-value]').textContent=s.value;
 }
 const row=phase.typing*s.lines.length,count=Math.min(s.lines.length-1,Math.floor(row));
 const chars=Math.ceil(s.lines[count].length*(row-count));
 if(s.count!==count||s.chars!==chars){
  // Advance one line at a time. Never rewrite the whole source on each frame.
  if(s.count!==count){
   const frag=doc.createDocumentFragment();
   el.querySelector('[data-lang-line]').textContent='Line '+(count+1)+' / '+s.lines.length;
   const start=Math.max(0,count-7);
   for(let i=0;i<=count;i++){
    // Keep the adjustable line visible above the trailing seven lines.
    if(i!==s.literal&&i<start+Number(s.literal<start))continue;
    const line=doc.createElement('div'),n=doc.createElement('span'),body=doc.createElement('span');
    n.className='dw-line-no';n.textContent=i+1;line.append(n,body);frag.append(line);
    if(i===count){s.tail=body;line.classList.add('dw-current')}
    else writeLine(body,s.lines[i],Infinity);
    if(i===s.literal)line.classList.add('dw-literal');
   }
   code.replaceChildren(frag);
  }
  s.tail.replaceChildren();writeLine(s.tail,s.lines[count],chars);
  s.count=count;s.chars=chars;
 }
 const status=phase.typing===1?'Ready':lang.steps[Math.floor(phase.typing*3)];
 if(entry.editorStatus!==status){el.querySelector('[data-lang-status]').textContent=status;entry.editorStatus=status}
 if(s.progress!==phase.typing){
  s.progress=phase.typing;el.style.setProperty('--typed',phase.typing);
  el.toggleAttribute('data-typing',phase.typing<1);
 }
}
