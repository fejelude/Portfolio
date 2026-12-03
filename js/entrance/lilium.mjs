import { flowerSurface, makeDust, makeParticles, mix } from './lilium-shapes.mjs';
import { castPose, clamp, composition, ease, hairPoint, placeBinding, rigBindings, starPoint } from './celestial-rig.mjs';

export { composition };
export const duration = 16;
const tau = Math.PI * 2;
const violet = [157, 124, 242];
const rose = [237, 142, 187];
const blush = [255, 195, 224];
const pearl = [255, 238, 248];
const blue = [102, 181, 254];
const cyan = [164, 229, 255];
const lavender = [202, 171, 255];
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
const blueRamp = ramp(violet, cyan);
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

function pinkPoint(p, rig, t) {
  return p.kind === 'hair' ? hairPoint(p, rig, t) : placeBinding(p, rig);
}

function pinkSamples() {
  const originals = makeParticles();
  const petals = originals.filter(p => p.kind === 'hair');
  const bindings = rigBindings(true);
  const floral = p => ({flowerKind:p.flowerKind, flowerIndex:p.petal, flowerU:p.u,
    flowerV:p.v, flowerLane:p.lane, flowerK:p.k, flowerFilament:p.flowerFilament});
  let used = 0;
  const pink = originals.map(p => {
    if (p.kind !== 'hair') {
      const binding = bindings[used++];
      return {...p,...binding,kind:'contour', ...floral(p)};
    }
    const lane = p.lane;
    return {...p, strand: (Math.floor(lane / 3) + .5) / 26,
      layer: (lane % 3) / 2, lengthOffset: .075 * Math.sin(lane * 2.39),
      filament: lane % 7 === 0, ...floral(p)};
  });
  for (let index = used; index < bindings.length; index++) {
    const origin = petals[(index * 19 + 17) % petals.length];
    pink.push({closed:origin.closed,flower:origin.flower,...bindings[index],supplemental:true,...floral(origin)});
  }
  return pink;
}

// The release is monotone and seeded, with a common final violet field.
// No particles return to the lily or travel back to the opening star.
function disperse(p, t, f, x, y, delay) {
  const start = 10.45 + delay + .65 * p.exit + .36 * (1 - p.u);
  const release = ease(t, start, 13.65 + .46 * p.seed);
  const angle = p.phase + release * (.35 + .42 * p.seed);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const travel = release * (.22 + .65 * p.radius / 2.3);
  const outX = x + dx * travel * f.width + Math.sin(release * Math.PI) * p.dy * f.scale * .19;
  const outY = y + (dy * .68 - .33) * travel * f.height;
  return {x:outX,y:outY,release,fade:1-ease(t,12.10 + 1.08*p.seed,15.64 + .22*p.exit)};
}
const depthLight = depth => .56 + .44 * clamp((depth + .25) / .5);

function environment(lightCtx, ctx, t, f, falling, cast) {
  const season = ease(t, 1.37, 1.9) * (1 - ease(t, 13.75, duration));
  const union = ease(t, 8.12, 9.26) * (1 - ease(t, 11.45, 15.95));
  const pink = ease(t, 2.16, 3.75) * (1 - ease(t, 11.7, 15.1));
  const cyanLight = ease(t, 5.58, 6.58) * (1 - ease(t, 11.7, 15.1));
  const spread = Math.min(Math.max(f.width, f.height) * .68, 1170);
  light(lightCtx, f.x, f.y, spread, lavender, .061 * season + .045 * union);
  light(lightCtx, falling.x, falling.y, f.scale * 1.45, rose,
    .087 * ease(t, .14, .74) * (1 - ease(t, 1.57, 1.86)));
  light(lightCtx, f.x + f.scale * cast.pink.x * ease(t, 4.16, 5.46), f.y, spread * .58, rose, pink * .091);
  light(lightCtx, f.x + f.scale * cast.blue.x, f.y, spread * .60, blue, cyanLight * .087);
  wave(lightCtx, ctx, t, 1.62, 3.35, f, blush, .105);
  wave(lightCtx, ctx, t, 8.66, 11.50, f, lavender, .092);
  const after = ease(t, 11.25, 13.8) * (1 - ease(t, 13.95, duration));
  const reach = Math.hypot(f.width, f.height) * .82;
  light(lightCtx, f.width*.30, f.height*.44, reach, rose, .075*after);
  light(lightCtx, f.width*.75, f.height*.53, reach, blue, .072*after);
  light(lightCtx, f.width*.50, f.height*.55, reach, lavender, .105*after);
}

function drawDust(ctx, t, f, falling, count) {
  const intro = ease(t, .1, 1.21);
  const alpha = intro * (1 - ease(t, 13.2, duration));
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
    const u = ease(t, 11.0 + p.x * .92, 15.0 + p.y * .50);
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

function accents(ctx, t, f, cast, count) {
  const stepTime = ease(t, 6.38, 6.54) * (1 - ease(t, 7.85, 8.10));
  if (stepTime > .01) {
    const waveAge = (cast.phase * 2) % 1;
    const x = f.x + f.scale * (cast.blue.x + .64 * waveAge - .27);
    const y = f.y + f.scale * 2.16;
    ctx.fillStyle = blueInk;
    ctx.globalAlpha = .39 * stepTime * (1 - waveAge);
    for (let i = 0; i < 20; i++) {
      const angle = i / 20 * tau;
      ctx.fillRect(x + Math.cos(angle) * (4 + f.scale * waveAge * .58),
        y + Math.sin(angle) * (2 + f.scale * waveAge * .12), 1, 1);
    }
  }
  const orbit = ease(t, 8.48, 9.13) * (1 - ease(t, 10.28, 11.37));
  for (let i = 0; i < count && orbit > .01; i++) {
    const d = stars[i];
    const angle = d.phase + t * (.67 + d.z * .39);
    const rad = f.scale * (1.16 + d.x * .75);
    const x = f.x + Math.cos(angle) * rad;
    const y = f.y + f.scale * (.46 + (d.y - .5) * .58) + Math.sin(angle) * rad * .43;
    ctx.globalAlpha = orbit * (.12 + d.z * .42);
    ctx.fillStyle = i % 2 ? pinkInk : blueInk;
    ctx.fillRect(x, y, d.size * 1.12, d.size);
  }
}

export function createLilium(ctx, lowQuality = false) {
  const pink = pinkSamples();
  const blueParticles = rigBindings(false);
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
    const cast = castPose(t, f.runDistance);
    if (t > .13) renderLight(t, f, falling, cast);
    drawDust(ctx, t, f, falling, dustCount);

    const camera = flowerCamera(t);
    const blueAssemble = ease(t, 5.55, 6.13);
    const streamX = x + r * (cast.blue.x + .48 * (1 - blueAssemble));
    let previousLane, previousK, previousX, previousY;
    const pinkLines = new Path2D();
    const petalLines = new Path2D();
    const stamenLines = new Path2D();
    let floralPrevious;
    const blueLines = new Path2D();

    function grain(p, px, py, size, opacity, color, path, connect) {
      if (opacity < .014) return;
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.min(.97, opacity);
      ctx.fillRect(px, py, size, size);
      if (!connect) return;
      if (p.lane === previousLane && p.k - previousK <= 2 &&
          Math.abs(px - previousX) + Math.abs(py - previousY) < r * .22) {
        path.moveTo(previousX, previousY);
        path.lineTo(px, py);
      }
      previousLane = p.lane;
      previousK = p.k;
      previousX = px;
      previousY = py;
    }

    if (t > 1.08 && t < duration) {
      for (let i = 0; i < pink.length; i++) {
        const p = pink[i];
        if (detail > 1 && !p.filament && !(t < 4.7 && p.flowerFilament) && p.lane % detail === 1 && p.k % detail === 1) continue;
        const ion = ease(t, 1.10 + p.exit * .42, 1.73 + p.exit * .25);
        const gather = ease(t, 2.20 + p.seed * .27, 3.08 + p.seed * .24);
        const wakeDelay = (p.kind === 'hair' ? .28 * p.u : .05) + p.seed * .14;
        const wake = ease(t, 4.03 + wakeDelay, 5.05 + wakeDelay);


        let flower, fx, fy, depth = 0, flowerDepth = 0;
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
          const figure = pinkPoint(p, cast.pink, t);
          depth = figure.depth || 0;
          const goalX = figure.x + cast.pink.x;
          if (wake === 1) {
            fx = goalX;
            fy = figure.y;
          } else {
            const bridge = Math.sin(Math.PI * wake);
            fx = mix(fx, goalX, wake) + bridge * p.dx * .10;
            fy = mix(fy, figure.y, wake) - bridge * .40 * (p.kind === 'hair' ? 1 - p.u : .45);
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
        const exit = disperse(p,t,f,x+r*mix(startX,fx,gather),y+r*mix(startY,fy,gather),p.kind==='hair'?.12:0);
        const {release} = exit;
        const hairPulse = wake*(1-release)*(p.filament && p.kind==='hair'
          ? Math.max(0,1-Math.abs(p.u-((t*.63+p.lane*.037)%1))*15)*.20 : 0);
        let opacity = ion * mix(.15+p.seed*.38,.49+p.seed*.36,gather) * exit.fade;
        if(p.supplemental) opacity *= wake;
        opacity *= mix(1,depthLight(depth),wake);
        const figureShade = clamp(mix(.45+p.seed*.55,.94,gather)*(1-release*.79));
        const floralWeight = gather * (1-wake);
        const rib = Math.max(0,1-Math.abs(p.flowerV)*2.7);
        const margin = Math.max(0,(Math.abs(p.flowerV)-.73)/.27);
        const front = clamp((flowerDepth+.3)/1.35);
        const petalShade = .53+.20*front+.12*rib+.10*margin+.05*p.seed;
        const shade = Math.round(clamp(mix(figureShade,petalShade,floralWeight))*16);
        opacity *= mix(1,.80+.25*front+.18*rib+.14*margin,floralWeight);
        const isAnther = p.flowerKind==='center' && p.flowerIndex!==6 && p.flowerU>.78;
        const isVein = p.flowerFilament && (p.flowerKind==='center' || p.seed>.65);
        const color = hairPulse>.13 ? pearlInk : isAnther && wake<.8 && gather>.83
          ? antherRamp[Math.round(wake/.8*16)] : isVein && wake<.8 && gather>.83
          ? veinRamp[Math.round(wake/.8*16)] : roseRamp[shade];
        const size = p.size * mix(.85,1.22,clamp(r/130)) * mix(1,.48,release)
          * mix(1, .92+.19*margin+.16*rib, floralWeight);
        const connect = p.filament && wake>.58 && gather>.84 && release<.08 && !p.supplemental;
        grain(p,exit.x,exit.y,size,opacity+hairPulse,color,pinkLines,connect);

        // Original floral lanes and the new scalp lanes have different IDs.
        // Restore the former independently; never connect arbitrary rig points.
        if (p.flowerFilament && !p.supplemental && gather>.84 && wake<.72) {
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

    previousLane = undefined;
    if (t > 5.36 && t < duration) {
      for (let i = 0; i < blueParticles.length; i++) {
        const p = blueParticles[i];
        if (detail > 1 && !p.filament && p.lane % detail === 1 && p.k % detail === 1) continue;
        const form = ease(t, 5.44 + p.exit * .35, 6.03 + p.seed * .24);
        const flick = ease(t, 5.36 + p.seed * .32, 5.87 + p.exit * .26);
        const figure = placeBinding(p, cast.blue);
        const streamRadius = (.42 + p.radius * .26) * (1 - form);
        const bx = mix((streamX - x) / r + streamRadius * p.dx, cast.blue.x + figure.x, form);
        const by = mix(-.66 + streamRadius * p.dy, figure.y, form);
        const exit = disperse(p,t,f,x+r*bx,y+r*by,.08);
        const shed = clamp(cast.speed*.40) * (p.seed>.965?1:0) * (.5+.5*Math.sin(t*12+p.phase));
        const px = exit.x + r*shed*(.20+p.exit*.48);
        const py = exit.y - r*shed*.14;
        const opacity = flick*(.50+p.seed*.44)*exit.fade*depthLight(figure.depth||0)*(1-shed*.48);
        grain(p,px,py,p.size*mix(1,.48,exit.release),opacity,
          blueRamp[Math.round(16-exit.release*13)],blueLines,false);
      }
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

    const flowerThreads = ease(t,2.65,3.25)*(1-ease(t,4.03,4.90));
    ctx.lineWidth = .72;
    ctx.strokeStyle = pinkInk;
    ctx.globalAlpha = flowerThreads*.48;
    ctx.stroke(petalLines);
    ctx.lineWidth = .56;
    ctx.strokeStyle = pearlInk;
    ctx.globalAlpha = flowerThreads*.48;
    ctx.stroke(stamenLines);
    const pinkThreads = ease(t,4.40,5.10)*(1-ease(t,10.45,11.2));
    ctx.lineWidth = .46;
    ctx.strokeStyle = pinkInk;
    ctx.globalAlpha = pinkThreads * .28;
    ctx.stroke(pinkLines);
    accents(ctx, t, f, cast, Math.round(dustCount * .46));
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
