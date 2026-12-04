import { flowerSurface, makeDust, makeParticles, mix } from './lilium-shapes.mjs';
import { butterflyPose, clamp, composition, ease, makeButterfly, projectButterfly, starPoint } from './celestial-rig.mjs';

export { composition };
export const duration = 18;
const tau = Math.PI * 2;
const violet = [157, 124, 242];
const rose = [237, 142, 187];
const blush = [255, 195, 224];
const pearl = [255, 238, 248];
const blue = [102, 181, 254];
const cyan = [164, 229, 255];
const lavender = [202, 171, 255];
const sapphire = [80, 108, 242];
const orchid = [207, 114, 238];
const amethyst = [143, 99, 239];
const antherColor = [255, 183, 153];
const rgb = channels => 'rgb(' + channels.join(',') + ')';
const rgba = (channels, a) => 'rgba(' + channels.join(',') + ',' + a + ')';

function ramp(from, to) {
  return Array.from({ length: 17 }, (_, i) => rgb(from.map((a, j) =>
    Math.round(Math.sqrt(mix(a * a, to[j] ** 2, i / 16))))));
}

const roseRamp = ramp(violet, blush);
const antherRamp = ramp(antherColor, blush);
const veinRamp = ramp(pearl, blush);
const blueRamp = ramp(sapphire, cyan);
const violetRamp = ramp(amethyst, lavender);
const roseWingRamp = ramp(rose, pearl);
const dissolveRamps = new Map([roseWingRamp,blueRamp,violetRamp].map(palette=>[
  palette,palette.map((start,i)=>{
    const from=start.match(/\d+/g).map(Number);
    const to=violetRamp[Math.round((.32+.42*i/16)*16)].match(/\d+/g).map(Number);
    return Array.from({length:17},(_,j)=>rgb(from.map((v,k)=>Math.round(mix(v,to[k],j/16)))));
  })
]));
const pinkInk = rgb(blush);
const blueInk = rgb(cyan);
const pearlInk = rgb(pearl);
const stars = makeDust(260);

function light(ctx, x, y, radius, color, strength) {
  if (strength < .002 || radius < 1) return;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, rgba(color, strength));
  glow.addColorStop(.33, rgba(color, strength * .56));
  glow.addColorStop(.72, rgba(color, strength * .15));
  glow.addColorStop(1, rgba(color, 0));
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function wave(lightCtx, ctx, t, start, end, frame, color, strength) {
  if (t <= start || t >= end) return;
  const u = clamp((t - start) / (end - start));
  const span = Math.hypot(frame.width * .57, frame.height * .57);
  const radius = (1 - (1 - u) ** 1.65) * span;
  const amp = strength * ease(u, 0, .13) * (1 - ease(u, .38, 1));
  const outer = radius * 1.27 + 15;
  const ring = lightCtx.createRadialGradient(frame.x, frame.y, radius * .36, frame.x, frame.y, outer);
  ring.addColorStop(0, rgba(color, 0));
  ring.addColorStop(.46, rgba(color, amp * .60));
  ring.addColorStop(.73, rgba(color, amp));
  ring.addColorStop(1, rgba(color, 0));
  lightCtx.globalAlpha = 1;
  lightCtx.fillStyle = ring;
  lightCtx.fillRect(0, 0, frame.width, frame.height);
  ctx.strokeStyle = rgb(color);
  for (let i = 0; i < 2; i++) {
    ctx.globalAlpha = amp * (i ? .60 : 1.20);
    ctx.lineWidth = i ? .60 : 1.1;
    ctx.beginPath();
    ctx.ellipse(frame.x, frame.y, radius * (1 - i * .115), radius * (.84 - i * .09), -.13, .08, tau + .08);
    ctx.stroke();
  }
}

function spark(ctx, x, y, size, alpha, color) {
  if (alpha < .01) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * .17;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 3.9, size * 3.1, 0, 0, tau);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, tau);
  ctx.fill();
}

function incoming(t) {
  // Acceleration through the descent, with a small brake near the focal point.
  return ease(t, .04, 1.58) ** 1.43;
}

function flowerCamera(t) {
  // A small, controlled reveal of the inner whorl and throat as the bloom opens.
  const yaw = -.34 + .24 * ease(t, 2.65, 4.08) + .018 * Math.sin(t * 2.1);
  const pitch = .43 + .09 * ease(t, 2.64, 3.55);
  return { sy: Math.sin(yaw), cy: Math.cos(yaw), sp: Math.sin(pitch), cp: Math.cos(pitch) };
}

function projectFlower(p, open, camera) {
  const {x:mx,y:my,z:mz} = flowerSurface(p.flowerKind,p.flowerIndex,p.flowerU,p.flowerV,open);
  const z = mz * camera.cy - mx * camera.sy;
  const depth = z * camera.cp + my * camera.sp;
  const persp = 1 / (1 - depth * .116);
  return {
    x: (mx * camera.cy + mz * camera.sy) * persp,
    y: (my * camera.cp - z * camera.sp + .16) * persp,
    depth
  };
}

// Match stable floral IDs to spatially ordered wing samples. Petals on
// either side of the flower unfold toward the matching wing, while the
// original floral veins retain their independent identifiers.
function pinkSamples() {
  const originals=makeParticles();
  const wings=makeButterfly(true,originals.length);
  const order=(a,b)=>a.x-b.x || a.y-b.y;
  const source=originals.map((p,i)=>({i,x:Math.round(p.flower.x*7)/7,y:p.flower.y})).sort(order);
  const target=wings.map((p,i)=>({i,x:Math.round(p.side*p.x*7)/7,y:p.y})).sort(order);
  const mapping=new Array(originals.length);
  source.forEach((p,i)=>{mapping[p.i]=wings[target[i].i]});
  return originals.map((p,i)=>({...p,wing:mapping[i],
    flowerIndex:p.petal,flowerU:p.u,flowerV:p.v,flowerLane:p.lane,flowerK:p.k}));
}

function wingStyle(p,point,cool,release) {
  const rim=p.role==='rim',vein=p.role==='vein',body=p.role==='body';
  const fine=p.role==='tail'||p.role==='antenna';
  const constellation=p.role==='constellation';
  const depth=clamp((point.depth+.25)/1.35);
  const gleam=clamp(.28+.40*p.seed+.23*depth+(rim?.19:vein?.10:0));
  const bright=rim||vein||body||fine;
  const palette=cool?(constellation? violetRamp:blueRamp):roseWingRamp;
  // Both palettes dissolve toward the same violet family. Retain a
  // trace of each original hue early in the release, then blend smoothly.
  const color=dissolveRamps.get(palette)[Math.round(gleam*16)][Math.round(release*16)];
  return {color,opacity:(bright?.59:constellation?.57:.27)+.29*p.seed+.10*depth,
    size:p.size*(bright?1.05:.86),line:rim||vein||fine};
}
// The release is monotone and seeded, with a common final violet field.
// No particles return to the lily or travel back to the opening star.
function disperse(p, t, f, x, y, delay) {
  const start = 12.05 + delay + .65 * p.exit + .36 * (1 - p.u);
  const release = ease(t, start, 15.35 + .46 * p.seed);
  const angle = p.phase + release * (.35 + .42 * p.seed);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const travel = release * (.22 + .65 * p.radius / 2.3);
  const outX = x + dx * travel * f.width + Math.sin(release * Math.PI) * p.dy * f.scale * .19;
  const outY = y + (dy * .68 - .33) * travel * f.height;
  return {x:outX,y:outY,release,fade:1-ease(t,14.00 + 1.02*p.seed,17.64 + .22*p.exit)};
}
function environment(lightCtx,ctx,t,f,falling,cast) {
  const season=ease(t,1.37,1.9)*(1-ease(t,16.1,duration));
  const pink=ease(t,2.16,3.75)*(1-ease(t,13.0,15.4));
  const cool=ease(t,5.25,6.3)*(1-ease(t,13.0,15.4));
  const spread=Math.min(Math.max(f.width,f.height)*.73,1200);
  const r=f.scale;
  const px=f.x+r*cast.pink.x*ease(t,4.15,5.6);
  const py=f.y+r*cast.pink.y*ease(t,4.15,5.6);
  const bx=f.x+r*cast.blue.x,by=f.y+r*cast.blue.y;
  const closeness=1-clamp(Math.hypot(px-bx,py-by)/(r*2.0));
  const union=ease(t,7.1,8.7)*(.42+.58*closeness)*(1-ease(t,12.2,15.2));
  light(lightCtx,f.x,f.y,spread,lavender,.052*season);
  light(lightCtx,falling.x,falling.y,r*1.45,rose,
    .087*ease(t,.14,.74)*(1-ease(t,1.57,1.86)));
  // Each color has a local core, soft secondary field, and long-range halo.
  // Low alpha fields retain the contrast of the underlying interface.
  light(lightCtx,px,py,spread*.73,rose,.107*pink);
  light(lightCtx,px-r*.23,py+r*.20,spread*.44,blush,.074*pink);
  light(lightCtx,px,py,r*1.38,pearl,.052*pink);
  light(lightCtx,bx,by,spread*.75,sapphire,.115*cool);
  light(lightCtx,bx+r*.24,by-r*.15,spread*.49,cyan,.075*cool);
  light(lightCtx,bx,by,r*1.30,lavender,.046*cool);
  light(lightCtx,(px+bx)/2,(py+by)/2,spread*.75,orchid,.115*union);
  light(lightCtx,(px+bx)/2,(py+by)/2,spread*.44,lavender,.070*union);
  wave(lightCtx,ctx,t,1.62,3.35,f,blush,.105);
  const after=ease(t,12.55,15.8)*(1-ease(t,16.0,duration));
  const reach=Math.hypot(f.width,f.height)*.82;
  light(lightCtx,f.width*.30,f.height*.44,reach,rose,.090*after);
  light(lightCtx,f.width*.75,f.height*.53,reach,sapphire,.085*after);
  light(lightCtx,f.width*.50,f.height*.55,reach,orchid,.082*after);
  light(lightCtx,f.width*.50,f.height*.40,reach*.75,lavender,.072*after);
}

function drawDust(ctx, t, f, falling, count) {
  const intro = ease(t, .1, 1.21);
  const alpha = intro * (1 - ease(t, 15.2, duration));
  const focus = (1 - ease(t, 1.50, 1.9)) * intro;
  const excursion = ease(t, 1.65, 2.6) * (1 - ease(t, 3.95, 8.2));
  for (let i = 0; i < count; i++) {
    const p = stars[i];
    let x = p.x * f.width + (5 + p.z * 31) * Math.sin(p.phase + t * .51);
    let y = p.y * f.height + (4 + p.z * 17) * Math.cos(p.phase + t * .60);
    const near = Math.max(0, 1 - Math.hypot(x - falling.x, y - falling.y) / (f.scale * 1.26));
    const pull = near * focus * (i % 3 ? .24 : -.21);
    x = mix(x, falling.x, pull) + (x - f.x) * excursion * p.z * .25;
    y = mix(y, falling.y, pull) + (y - f.y) * excursion * p.z * .25;
    ctx.fillStyle = roseRamp[Math.min(16, Math.round(near * focus * 15 + excursion * 5))];
    ctx.globalAlpha = alpha * (.13 + p.z * .38 + near * focus * .33);
    ctx.fillRect(x, y, p.size, p.size);
  }
}

function leadingStars(ctx, t, f, falling) {
  const arrive = ease(t, .06, .51) * (1 - ease(t, 1.62, 1.88));
  if (arrive > .01) {
    for (let i = 28; i > 0; i--) {
      const point = starPoint(incoming(t - i * .012), f);
      spark(ctx, point.x, point.y, mix(1.05, .32, i / 28), arrive * (1 - i / 30) * .59, pinkInk);
    }
    spark(ctx, falling.x, falling.y, 1.52 + 1.17 * ease(t, 1.26, 1.62), arrive, pearlInk);
  }
}

function driftingPetals(ctx, t, f, count) {
  for (let i = 0; i < count; i++) {
    const p = stars[i + 38];
    const u = ease(t, 12.65 + p.x * .92, 16.8 + p.y * .50);
    const alpha = ease(u, 0, .20) * (1 - ease(u, .65, 1)) * .65;
    if (alpha < .015) continue;
    const angle = p.phase + (u + .09 * Math.sin(t * 2 + p.phase)) * (1.1 + p.y * 4);
    const r = f.scale * (.13 + .16 * p.z);
    const x = f.x + (p.x - .5) * (f.scale * .95 + u * f.width * 1.12);
    const y = f.y + f.scale * ((p.y - .6) * 1.5 + .72 * u - 1.45 * Math.sin(u * 1.52));
    const sn = Math.sin(angle), cs = Math.cos(angle);
    const turn = Math.cos(p.phase * .6 + u * 3.8);
    ctx.fillStyle = i % 3 ? pinkInk : rgb(lavender);
    ctx.globalAlpha = alpha;
    for (let k = 0; k < 37; k++) {
      const v = k / 36;
      const parallel = (v - .5) * r * 2;
      const lateral = .48 * Math.sin(v * Math.PI) ** 1.24 * turn * r;
      ctx.fillRect(x + cs * parallel - sn * lateral, y + sn * parallel + cs * lateral, 1.06, 1.06);
      ctx.fillRect(x + cs * parallel + sn * lateral, y + sn * parallel - cs * lateral, .86, .86);
    }
  }
}

// Trails use analytic history, not a per-frame growing particle buffer.
function flightTrails(ctx,t,f,pink,low,count) {
  const birth=pink?5.05:5.85;
  const alpha=ease(t,birth,birth+.65)*(1-ease(t,12.2,14.4));
  if(alpha<.01)return;
  const color=pink?pinkInk:blueInk;
  const r=f.scale;
  for(let j=0;j<(low?2:3);j++) {
    const side=j===0?-1:1;
    ctx.beginPath();
    ctx.strokeStyle=j===2?rgb(lavender):color;
    ctx.lineWidth=j===0?.65:.43;
    ctx.globalAlpha=alpha*(j===0?.30:.16);
    for(let k=0;k<=20;k++){
      const age=k*.038;
      const old=butterflyPose(Math.max(birth,t-age),f,pink);
      const q=projectButterfly({side,x:.25+j*.14,y:.46,z:.02,lobe:1,u:1,role:'tail'},old,t-age);
      const x=f.x+r*(q.x+.05*Math.sin(age*7+j)*age);
      const y=f.y+r*(q.y+.21*age);
      if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  for(let i=0;i<count;i++) {
    const p=stars[i];
    const age=p.x*.85;
    if(t-age<birth)continue;
    const old=butterflyPose(t-age,f,pink);
    const x=f.x+r*(old.x+(p.y-.5)*(.42+age*.72));
    const y=f.y+r*(old.y+.36+age*.42+.13*Math.sin(p.phase+t));
    ctx.fillStyle=i%7===0?pearlInk:color;
    ctx.globalAlpha=alpha*(1-age/.9)*(.14+p.z*.34);
    ctx.fillRect(x,y,p.size*.86,p.size*.86);
  }
}

export function createLilium(ctx, lowQuality = false) {
  const pink = pinkSamples();
  const pinkWings = pink.map(p=>p.wing).sort((a,b)=>a.id-b.id);
  const blueParticles = makeButterfly(false,lowQuality?1880:2350);
  let dustCount = lowQuality ? 106 : stars.length;
  let trails = lowQuality ? 6 : 10;
  let detail = 1;
  const atmosphere = document.createElement('canvas');
  const lightCtx = atmosphere.getContext('2d', { alpha: true });
  let lightLayout;

  function renderLight(t, f, falling, cast) {
    if (!lightCtx) {
      environment(ctx, ctx, t, f, falling, cast);
      return;
    }
    if (lightLayout !== f) {
      // Soft fields need much less spatial detail than the filaments.
      const ratio = Math.min(lowQuality ? .29 : .36, 480 / Math.max(f.width, f.height));
      atmosphere.width = Math.max(1, Math.round(f.width * ratio));
      atmosphere.height = Math.max(1, Math.round(f.height * ratio));
      lightCtx.setTransform(atmosphere.width / f.width, 0, 0, atmosphere.height / f.height, 0, 0);
      lightLayout = f;
    }
    lightCtx.clearRect(0, 0, f.width, f.height);
    environment(lightCtx, ctx, t, f, falling, cast);
    ctx.globalAlpha = 1;
    ctx.drawImage(atmosphere, 0, 0, f.width, f.height);
  }

  function draw(t, f) {
    const { x, y, scale: r, width, height } = f;
    ctx.clearRect(0, 0, width, height);
    const falling = starPoint(incoming(t), f);
    const cast = {pink:butterflyPose(t,f,true),blue:butterflyPose(t,f,false)};
    if (t > .13) renderLight(t, f, falling, cast);
    drawDust(ctx, t, f, falling, dustCount);

    const camera = flowerCamera(t);
    const wingPaths={pink:new Path2D(),blue:new Path2D()};
    const wingPrevious=new Map();
    const petalLines = new Path2D();
    const stamenLines = new Path2D();
    let floralPrevious;


    function grain(px,py,size,opacity,color) {
      if(opacity<.014)return;
      ctx.fillStyle=color;
      ctx.globalAlpha=Math.min(.97,opacity);
      ctx.fillRect(px-size*.5,py-size*.5,size,size);
    }
    function wingLine(p,px,py,cool) {
      if(p.lane===undefined)return;
      const key=(cool?'b':'p')+p.lane;
      const last=wingPrevious.get(key);
      if(last&&p.k-last.k===1&&Math.hypot(px-last.x,py-last.y)<r*.20) {
        const path=wingPaths[cool?'blue':'pink'];
        path.moveTo(last.x,last.y);path.lineTo(px,py);
      }
      wingPrevious.set(key,{x:px,y:py,k:p.k});
    }
    flightTrails(ctx,t,f,true,lowQuality||detail>1,Math.round(dustCount*.18));
    flightTrails(ctx,t,f,false,lowQuality||detail>1,Math.round(dustCount*.16));

    if (t > 1.08 && t < duration) {
      for (let i = 0; i < pink.length; i++) {
        const p = pink[i];
        if (detail > 1 && !p.flowerFilament && (p.wing.role==='membrane') && i%3===1) continue;
        const ion = ease(t, 1.10 + p.exit * .42, 1.73 + p.exit * .25);
        const gather = ease(t, 2.20 + p.seed * .27, 3.08 + p.seed * .24);
        const wakeDelay = .16*p.flowerU + .11*p.seed;
        const wake = ease(t, 4.13 + wakeDelay, 5.38 + wakeDelay);


        let flower, fx, fy, flowerDepth = 0;
        const target=projectButterfly(p.wing,cast.pink,t);
        if (wake < 1) {
          const whorl = p.flowerKind === 'tepal' ? (p.flowerIndex % 2) * .13 : .20;
          // The opening progresses from the base toward the curled tips;
          // all six tepals have time to read before the original morph.
          const delay = whorl + p.flowerU * .16;
          const open = ease(t, 2.52 + delay, 3.29 + delay);
          flower = projectFlower(p, open, camera);
          fx = flower.x;
          fy = flower.y;
          flowerDepth = flower.depth;
        }
        if (wake > 0) {
          if(wake===1){fx=target.x;fy=target.y;}
          else {
            const bridge=Math.sin(Math.PI*wake);
            fx=mix(fx,target.x,wake)+bridge*p.dx*.12;
            fy=mix(fy,target.y,wake)-bridge*(.20+.25*p.flowerU);
          }
        }

        let startX = fx, startY = fy;
        if (gather < 1) {
          const flash = ease(t, 1.58 + p.exit * .13, 2.45 + p.exit * .18);
          const scatter = p.radius * (1.55 + p.seed * .28);
          const turn = flash * (.78 + p.seed * .46);
          const sn = Math.sin(turn), cs = Math.cos(turn);
          const sx = (p.dx * cs - p.dy * sn) * scatter * (1.12 + .60 * p.seed);
          const sy = (p.dy * cs + p.dx * sn) * scatter * (.75 + .40 * p.seed);
          startX = mix((falling.x - x) / r, sx, flash);
          startY = mix((falling.y - y) / r, sy, flash);
        }
        const exit=disperse(p.wing,t,f,x+r*mix(startX,fx,gather),y+r*mix(startY,fy,gather),0);
        const wing=wingStyle(p.wing,target,false,exit.release);
        const floralWeight=gather*(1-wake);
        const rib=Math.max(0,1-Math.abs(p.flowerV)*2.7);
        const margin=Math.max(0,(Math.abs(p.flowerV)-.73)/.27);
        const front=clamp((flowerDepth+.3)/1.35);
        const petalShade=.53+.20*front+.12*rib+.10*margin+.05*p.seed;
        const shade=Math.round(clamp(petalShade)*16);
        const isAnther=p.flowerKind==='center'&&p.flowerIndex!==6&&p.flowerU>.78;
        const isVein=p.flowerFilament&&(p.flowerKind==='center'||p.seed>.65);
        const flowerColor=isAnther&&gather>.83?antherRamp[Math.round(wake*16)]:
          isVein&&gather>.83?veinRamp[Math.round(wake*16)]:roseRamp[shade];
        const floralAlpha=ion*mix(.15+p.seed*.38,.49+p.seed*.36,gather)*
          mix(1,.80+.25*front+.18*rib+.14*margin,floralWeight);
        // Keep the same particles visible throughout the transformation.
        const color=wake>.78?wing.color:flowerColor;
        const size=mix(p.size*mix(.85,1.22,clamp(r/130))*(.92+.19*margin+.16*rib),wing.size,wake);
        grain(exit.x,exit.y,size*mix(1,.46,exit.release),mix(floralAlpha,wing.opacity,wake)*exit.fade,color);

        if (p.flowerFilament && gather>.84 && wake<.72) {
          if (floralPrevious && floralPrevious.lane===p.flowerLane &&
              p.flowerK-floralPrevious.k<=2 &&
              Math.hypot(exit.x-floralPrevious.x,exit.y-floralPrevious.y)<r*.19) {
            const path=p.flowerKind==='center'?stamenLines:petalLines;
            path.moveTo(floralPrevious.x,floralPrevious.y);
            path.lineTo(exit.x,exit.y);
          }
          floralPrevious={lane:p.flowerLane,k:p.flowerK,x:exit.x,y:exit.y};
        }
      }
    }

    // The morph order is floral, not wing order. Render the wing veins
    // separately in their actual lane order, avoiding accidental cross-links.
    if(t>5.15&&t<13.05) {
      const wingAlpha=ease(t,5.15,5.65)*(1-ease(t,12.05,13.05));
      for(const p of pinkWings){
        if(p.lane===undefined)continue;
        const q=projectButterfly(p,cast.pink,t);
        wingLine(p,x+r*q.x,y+r*q.y,false);
      }
      ctx.strokeStyle=pinkInk;ctx.lineWidth=.52;ctx.globalAlpha=wingAlpha*.36;
      ctx.stroke(wingPaths.pink);
    }

    if(t>5.25&&t<duration) {
      for(let i=0;i<blueParticles.length;i++) {
        const p=blueParticles[i];
        if(detail>1&&p.role==='membrane'&&i%3===1)continue;
        const form=ease(t,5.27+p.exit*.35,6.25+p.seed*.19);
        const target=projectButterfly(p,cast.blue,t);
        const stream=(.35+p.radius*.37)*(1-form);
        const a=p.phase+(1-form)*.8;
        const bx=mix(cast.blue.x+Math.cos(a)*stream,target.x,form);
        const by=mix(cast.blue.y+Math.sin(a)*stream,target.y,form);
        const exit=disperse(p,t,f,x+r*bx,y+r*by,.08);
        const style=wingStyle(p,target,true,exit.release);
        grain(exit.x,exit.y,style.size*mix(1,.46,exit.release),
          style.opacity*ease(t,5.25+p.seed*.22,5.83+p.exit*.22)*exit.fade,style.color);
        if(form>.93&&exit.release<.04&&style.line)wingLine(p,exit.x,exit.y,true);
      }
      ctx.strokeStyle=blueInk;ctx.lineWidth=.53;
      ctx.globalAlpha=.35*ease(t,6.0,6.6)*(1-ease(t,12.05,13.05));
      ctx.stroke(wingPaths.blue);
    }

    const novaThread = ease(t, 1.69, 1.94) * (1 - ease(t, 2.09, 2.58));
    if (novaThread > .01) {
      ctx.strokeStyle = pinkInk;
      ctx.globalAlpha = novaThread * .27;
      ctx.lineWidth = .86;
      ctx.beginPath();
      for (let i = 0; i < trails; i++) {
        const p = stars[i + 58];
        const growth = ease(t, 1.65, 2.5);
        const radius = r * (p.z + 1.13) * growth;
        const a = p.phase + .54 * growth;
        const b = a - .56;
        ctx.moveTo(x + Math.cos(b) * radius * .55, y + Math.sin(b) * radius * .40);
        ctx.quadraticCurveTo(x + Math.cos(a - .27) * radius * .84,
          y + Math.sin(a - .27) * radius * .65, x + Math.cos(a) * radius, y + Math.sin(a) * radius * .77);
      }
      ctx.stroke();
    }

    const flowerThreads = ease(t,2.65,3.25)*(1-ease(t,4.13,5.05));
    ctx.lineWidth = .72;
    ctx.strokeStyle = pinkInk;
    ctx.globalAlpha = flowerThreads*.48;
    ctx.stroke(petalLines);
    ctx.lineWidth = .56;
    ctx.strokeStyle = pearlInk;
    ctx.globalAlpha = flowerThreads*.48;
    ctx.stroke(stamenLines);
    driftingPetals(ctx, t, f, trails);
    leadingStars(ctx, t, f, falling);
    ctx.globalAlpha = 1;
  }

  return {
    draw,
    reduceDust() { dustCount = Math.min(68, dustCount); trails = Math.min(4, trails); },
    reduceDetail() { detail = 2; },
    dispose() { atmosphere.width = atmosphere.height = 0; }
  };
}
