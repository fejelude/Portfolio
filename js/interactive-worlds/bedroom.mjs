import * as T from '../vendor/three-r160.1.mjs';
import {group,clamp} from '../sculpt.mjs';
import {mount as desktop} from './os.mjs';

const lilac=0xcdadff,cream=0xffebcf,peach=0xff9377,navy=0x231e42,oak=0x975665,blue=0x74cfff;
export function build(args){return args.id==='os'?machine(args):room(args)}

function machine({root,scene,api,preview,hot,set,state,box:B,drum:D,orb:O,sign,shadow,halo}){
 scene.background=new T.Color(0x261a40);
 set(0,1.47,.56,10.15,.44,.27);state.min=.01;
 const mist=halo(root,0,2,-1.75,11,0x9e68ff,.44);
 const body=group(root),screen=group(body,0,2.32,.92);
 B(body,0,1.95,0,4.36,3.8,1.8,0xbd9ade);B(body,0,2.31,.86,4.23,2.93,.29,cream);
 B(body,0,2.31,1.01,3.79,2.48,.18,navy);
 B(body,0,.42,.94,3.99,.55,.19,lilac);
 B(body,.74,.43,1.05,2.12,.15,.09,navy);B(body,-1.49,.45,1.08,.28,.14,.08,0x71ffd9,'shine');
 for(let i=0;i<15;i++)B(body,2.19,2.56-i*.105,.1,.027,.048,1,navy);
 for(let i=0;i<9;i++)B(body,0,3.86,-.63+i*.094,2.65,.023,.04,oak);
 const apps=['terminal','files','paint','calculator','settings'];
 const inks=[blue,peach,0x9ffbc9,0xff93d1,lilac];
 const keys=group(root,0,.12,2.18);
 // Rear connectors and the coiled mouse cable stay visible from behind.
 for(let j=0;j<6;j++)B(body,j*.48-1.25,.69,-.921,.36,.19,.08,j<4?navy:blue);
 const cable=new T.CatmullRomCurve3([[2.87,.19,1.88],[3.31,.09,.73],[3.38,.06,-1.35],[2.36,.07,-1.98],[1.63,.29,-1.56],[1.15,.69,-.95]].map(v=>new T.Vector3(...v)));
 body.add(new T.Mesh(new T.TubeGeometry(cable,35,.039,7,false),new T.MeshPhongMaterial({color:0x665587})));
 const floppy=group(root,-2.85,.07,1.93);floppy.rotation.y=.26;
 B(floppy,0,0,0,1.03,.09,1.06,navy);
 B(floppy,0,.051,.18,.85,.016,.52,lilac);B(floppy,.12,.06,-.31,.59,.018,.37,0x93a4c6);
 for(let i=0;i<3;i++)B(floppy,-.09,.064,.08+i*.12,.53,.014,.029,navy);
 hot(floppy,()=>show('files'));
 B(keys,0,0,0,4.45,.21,1.6,lilac);
 for(let row=0;row<4;row++)for(let i=0;i<13;i++)
  B(keys,(i-6)*.327,.15,.32*row-.51,.298,.18,.28,i%6===0?inks[row]:cream);
 B(keys,0,.15,.67,1.97,.13,.19,cream);
 O(root,2.84,.24,2,.42,cream,.34,.72);B(root,2.84,.539,2,.049,.051,.39,navy);
 shadow(root,0,-.03,.8,9,7);
 for(let i=-9;i<=9;i++){B(root,i,-.15,0,.017,.01,18,0x493164);B(root,0,-.15,i,18,.01,.017,0x493164)}
 sign(screen,'FejeOS',0,.46,.21,3.29,.93,'#d9baff');
 let os,wrap;
 function show(id){
  if(!os)return;
  wrap.hidden=false;const canvas=api.stage.querySelector('canvas.iw-3d');if(canvas)canvas.hidden=true;
  if(id)os.open(id);os.resize();os.draw();
 }
 function back(){wrap.hidden=true;const canvas=api.stage.querySelector('canvas.iw-3d');if(canvas)canvas.hidden=false;api.invalidate()}
 for(let i=0;i<5;i++){
  const key=hot(group(screen,(i-2)*.67,-.55,.24),()=>show(apps[i]));
  B(key,0,0,0,.5,.54,.08,inks[i],'shine');
  sign(key,['>_','F','✎','+','⚙'][i],0,0,.05,.46,.48,'#fff9ef','#554671');
 }
 hot(keys,()=>show('terminal'));hot(body,()=>show());
 return {
  controls(){
   if(preview)return;
   const screenEl=document.createElement('div');screenEl.className='iw-desktop';
   wrap=screenEl;api.stage.append(screenEl);
   os=desktop({...api,stage:screenEl,select:(label,opts,action)=>api.select(label,opts,v=>{show();action(v)})});
   wrap.hidden=true;
   api.button('Read disk',()=>show('files'));
   const btn=api.button('Use computer',()=>{if(wrap.hidden)show();else back()});
   const watch=new MutationObserver(()=>{btn.textContent=wrap.hidden?'Use computer':'Back to 3D'});
   watch.observe(wrap,{attributes:true,attributeFilter:['hidden']});
   this.dispose=()=>{watch.disconnect();os.dispose()};
  },
  update(dt,t){mist.material.opacity=.44+.08*Math.sin(t);os?.draw()},
  nextFrameDelay:()=>60000-Date.now()%60000
 };
}

function room({root,scene,light,state,hot,set,rand,api,box:B,gem:G,orb:O,drum:D,cone:C,sign,shadow,halo}){
 scene.background=new T.Color(0x211932);set(0,1.58,.23,14.5,.54,.39);state.min=.08;
 const lamp=new T.PointLight(0xffbc77,13,6.4,1.5);lamp.position.set(3.46,2.57,-1.81);scene.add(lamp);
 light.sun.intensity=.84;light.rim.color.set(blue);
 B(root,0,-.31,0,9.6,.55,7.84,navy);
 for(let i=0;i<16;i++)B(root,0,.024,i*.48-3.6,9.54,.1,.47,i%2?0xa26676:0x965b72);
 B(root,-4.64,2.43,0,.22,5,7.78,0x564671);
 B(root,0,2.43,-3.79,9.52,5,.2,0x564570);
 B(root,0,4.88,-3.66,9.54,.09,.12,pink(),'shine');B(root,-4.49,4.88,0,.08,.09,7.6,lilac,'shine');
 // A strand across the back wall, with one curved sag per hook.
 for(let i=0;i<32;i++){
  const x=i*.282-4.42,y=4.79-.47*Math.abs(Math.sin(i*Math.PI/16));
  const g=group(root,x,y,-3.48);
  B(g,0,0,0,.31,.025,.026,navy,'',0,0,-.31*Math.cos(i*Math.PI/16)*Math.sign(16-i));
  if(i%2===0){
   const shade=[peach,lilac,cream,pink()][i/2%4];
   O(g,0,-.09,0,.064,shade,.11,.073,'shine');halo(g,0,-.1,.035,.92,shade,.81);
  }
 }
 const window=group(root,-2.43,3.16,-3.49);
 B(window,0,0,0,3.62,2.97,.11,navy);
 const sky=new T.Mesh(new T.PlaneGeometry(3.34,2.71),new T.MeshBasicMaterial({color:0x513e85}));window.add(sky);sky.position.z=.07;
 O(window,.93,.66,.13,.38,cream,.38,.043,'shine');
 for(let i=0;i<11;i++){
  const x=i*.306-1.53,h=rand()*.88+.32;
  B(window,x,h*.5-1.32,.175,.29,h,.026,0x241c56);
  for(let j=.16;j<h;j+=.24)B(window,x,j-1.35,.21,.104,.107,.02,rand()>.5?cream:blue,'shine');
 }
 B(window,0,0,.24,.086,2.83,.07,cream);B(window,0,-.02,.24,3.4,.08,.08,cream);
 B(window,0,-1.47,.15,3.88,.11,.84,oak);
 const moonlit=halo(window,.93,.66,.25,2.75,0xfdeeff,.29);
 const rain=group(window);
 for(let i=0;i<38;i++)B(rain,rand()*3.19-1.58,rand()*1.73-.91,.27,.018,.17,.01,blue,'shine',0,0,-.16);
 const bed=group(root,-3.17,.2,.68);
 B(bed,0,.21,0,2.5,.47,4.85,oak);B(bed,0,.62,0,2.49,.56,4.72,cream);
 B(bed,0,.94,.72,2.61,.37,3.22,0x9f80db);B(bed,0,1.15,-.68,2.65,.13,.37,lilac);
 O(bed,0,1.05,-1.62,1.04,cream,.34,.54);
 for(let j=0;j<7;j++)B(bed,-1.12+j*.36,1.134,.79,.14,.019,2.88,lilac);
 shadow(root,-3,.081,.69,5.1,7);
 const desk=group(root,1.74,0,-2.41);
 B(desk,0,1.56,0,5.21,.21,1.93,0xe59377);
 for(const x of [-2.2,2.2])B(desk,x,.78,0,.19,1.47,1.6,oak);
 const drawer=group(desk,1.37,.93,0);B(drawer,0,0,0,1.38,.87,1.61,0xc8776b);
 B(drawer,0,0,.87,.65,.13,.12,cream);
 const displays=group(desk,-.43,1.65,0);
 const code=group(displays);
 for(const s of [-1,1]){
  B(displays,s*.94,.32,0,.16,.64,.13,navy);
  B(displays,s*.94,.99,0,1.85,1.28,.15,navy);
  for(let i=0;i<6;i++)B(code,s*.94-.16+.1*Math.sin(i),.64+i*.14,.09,.54+rand()*.5,.066,.01,[blue,pink(),cream][i%3],'shine');
 }
 B(displays,0,.06,.67,1.74,.08,.51,navy);
 for(let i=0;i<11;i++)for(let j=0;j<3;j++)B(displays,(i-5)*.14,.128,.55+j*.137,.119,.046,.122,i%3?lilac:blue);
 const shade=group(desk,1.79,1.67,.17);D(shade,0,.5,0,.062,1.1,navy);D(shade,0,.02,0,.32,.062,navy);
 C(shade,0,1.19,0,.55,.83,0xffbc58);O(shade,0,.89,0,.22,cream,.18,.22,'shine');
 D(root,.95,.093,1.59,1.96,.025,0x75447d);D(root,.95,.113,1.59,1.7,.026,0xcd86a3);
 const cat=group(root,.97,.19,1.47);
 O(cat,0,.31,.04,.77,peach,.43,.61);O(cat,.38,.65,.34,.51,peach,.49,.48);
 for(const s of [-1,1]){
  C(cat,.37+.29*s,1.11,.31,.21,.4,peach);
  O(cat,.39+s*.19,.73,.79,.062,navy,.079,.04);
  O(cat,.34+s*.3,.21,.65,.2,cream,.11,.14);
 }
 O(cat,.38,.59,.822,.05,navy);
 const helmet=new T.Mesh(new T.SphereGeometry(.75,24,18),new T.MeshPhongMaterial({color:0x9adfff,specular:0xffffff,transparent:true,opacity:.26,depthWrite:false}));
 helmet.position.set(.38,.76,.35);helmet.visible=false;cat.add(helmet);
 const collar=new T.Mesh(new T.TorusGeometry(.51,.052,6,36),new T.MeshBasicMaterial({color:0x9bffee}));
 collar.position.set(.38,.24,.35);collar.rotation.x=Math.PI/2;collar.visible=false;cat.add(collar);
 const reflections=halo(displays,-.18,.94,.42,3.75,0x8fa9ff,.2);
 const warm=halo(shade,0,.95,.21,3.22,0xffb76d,.48);
 const cup=group(desk,-2,1.84,.41);
 D(cup,0,0,0,.175,.37,cream);D(cup,0,.19,0,.153,.016,0x503652);
 const steam=group(cup);
 for(let j=0;j<5;j++)G(steam,.04*Math.cos(j*2),.33+j*.092,0,.034,0xffd6ca,.049,.032);
 hot(cup,()=>{steam.visible=!steam.visible;api.say(steam.visible?'Fresh coffee :)':'It’s cold already.')});
 const tail=group(cat,-.58,.29,0);O(tail,-.23,.23,0,.12,peach,.52,.11,'',0,0,.58);
 shadow(root,1,.134,1.48,2.6,1.74);
 B(root,-4.1,2.64,.68,.99,.14,3.87,oak);
 const model=group(root,-3.87,2.81,1.15);
 B(model,0,.18,0,.74,.27,1.66,blue);B(model,0,.46,0,.66,.26,.87,navy);
 for(const s of [-1,1])for(const u of [-1,1])D(model,s*.36,.1,u*.54,.17,.13,navy,'',0,0,1.57);
 for(let i=0;i<6;i++)B(root,-4.02,3.02,-1+i*.19,.57,.59+rand()*.31,.145,[cream,lilac,peach][i%3]);
 const plant=group(root,3.78,0,2.64);
 D(plant,0,.53,0,.5,.94,oak);
 for(let i=0;i<12;i++)G(plant,Math.sin(i)*.36,1.55+rand()*.53,Math.cos(i)*.36,.26,0x6bd5a0,.82,.35,'',.5,i,.34);
 const notebook=group(bed,.28,1.18,1);notebook.rotation.y=.56;
 B(notebook,0,0,0,1,.06,.76,navy);
 for(const s of [-1,1]){
  B(notebook,.24*s,.048,0,.48,.045,.7,cream,'',0,0,s*.08);
  for(let i=0;i<4;i++)B(notebook,.24*s,.078,i*.102-.17,.31,.01,.018,lilac,'',0,0,s*.08);
 }
 hot(notebook,()=>{api.say('Note to self. Catch three stars at the window, then check the drawer.')});
 const star=group(window,0,.53,.39);G(star,0,0,0,.12,cream,.27,.12,'shine');G(star,0,0,0,.28,cream,.09,.12,'shine');
 let night=true,isOpen=false,purr=0,car=false,caught=0;
 function pink(){return 0xff81c6}
 const choices=[
 [window,'Look outside','window',()=>{night=!night;sky.material.color.set(night?0x513e85:0xffae81);light.sun.intensity=night?.84:2.4;return night?'It’s late again.':'Good morning :)'}],
 [displays,'Use computer','computer',()=>{code.visible=!code.visible;return code.visible?'Back to scripting.':'Finally going to bed.'}],
 [shade,'Toggle lamp','lamp',()=>{lamp.visible=!lamp.visible;return lamp.visible?'Much better.':'Lights out!'}],
 [cat,'Pet cat','cat',()=>{purr=1;cat.position.x=.97;cat.position.z=1.47;return 'Okay, one more pat :3'}],
 [model,'Inspect model car','car',()=>{car=!car;return 'I want one of these irl.'}],
 [drawer,'Secret drawer',null,()=>{isOpen=!isOpen;if(isOpen&&caught>=3)helmet.visible=collar.visible=true;return !isOpen?'Shut it quietly.':caught>=3?'You found my cat’s tiny space helmet!':'A tiny note says the cat knows the password.'}],
 [star,'Catch a star',null,()=>{caught++;purr=1;return caught>=3?'Check the drawer now :3':'Got one! '+caught+' / 3'}]
 ];
 function choose([,,id,fn]){const text=fn();if(id)api.discover(id,text);else api.say(text);api.invalidate()}
 for(const entry of choices)hot(entry[0],()=>choose(entry));
 hot(plant,()=>{api.say('You found my hiding spot.');purr=1;cat.position.x=cat.position.x>2?.97:2.9});
 hot(bed,()=>{cat.position.x=-3.1;cat.position.z=.63;api.say('He stole my bed again.');purr=.38});
 return {controls(){
  for(const item of choices)api.button(item[1],()=>choose(item));
  api.select('Look closer',[['room','Whole room'],['sleep','Cat'],['work','My desk'],['window','Window']],v=>{
   const pose={room:[0,1.58,.23,14.5,.54,.39],sleep:[cat.position.x,.88,cat.position.z,3.77,.42,.28],work:[1.67,2.11,-2.28,6.4,.19,.27],window:[-2.43,3.16,-3.49,4.62,-.12,.02]}[v];
   set(...pose);
  });
  api.button('Rain on',b=>{rain.visible=!rain.visible;b.textContent=rain.visible?'Rain on':'Rain off';b.setAttribute('aria-pressed',rain.visible)},true);
  const a=document.createElement('a');a.className='iw-back';a.href='/interactives/os';a.textContent='Open FejeOS ↗';api.controls.append(a);
 },update(dt,t){
  purr=Math.max(0,purr-dt*.78);cat.position.y=(cat.position.x<0?1.15:.19)+purr*.52;cat.scale.y=1+.036*Math.sin(t*2)+.12*purr;
  moonlit.visible=night;warm.visible=lamp.visible;reflections.visible=code.visible;
  steam.rotation.z=.16*Math.sin(t*2.9);
  warm.material.opacity=.5+.046*Math.sin(t*4.37);
  tail.rotation.x=.59*Math.sin(t*(purr?10:3));cat.rotation.y=.4*purr;
  model.rotation.y=car?t*1.7+.7:0;model.position.x=car?-2.8:-3.87;
  drawer.position.z+=((isOpen?.92:0)-drawer.position.z)*(dt?clamp(dt*10):1);
  code.position.y=.066*Math.sin(t*4);rain.position.y=.31-(t*1.46% .62);
  star.position.x=1.21*Math.sin(t*.98+caught*1.3);star.rotation.z=t;
 }};
}
