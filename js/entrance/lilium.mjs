import { makeDust, makeParticles, mix } from './lilium-shapes.mjs';
import { castPose, clamp, composition, ease, placeBinding, rigBindings, starPoint } from './celestial-rig.mjs';

export { composition };
export const duration = 14;
const tau = Math.PI * 2;
const violet = [157, 124, 242];
const rose = [237, 142, 187];
const blush = [255, 195, 224];
const pearl = [255, 238, 248];
const blue = [102, 181, 254];
const cyan = [164, 229, 255];
const lavender = [202, 171, 255];
const anther = 'rgb(255,183,153)';
const rgb = channels => 'rgb(' + channels.join(',') + ')';
const rgba = (channels, a) => 'rgba(' + channels.join(',') + ',' + a + ')';

function ramp(from, to) {
  return Array.from({ length: 17 }, (_, i) => rgb(from.map((a, j) =>
    Math.round(Math.sqrt(mix(a * a, to[j] ** 2, i / 16))))));
}

const roseRamp = ramp(violet, blush);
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
  const yaw = -.29 + .19 * ease(t, 2.84, 4.21) + .042 * Math.sin(t * 2.4);
  return { sy: Math.sin(yaw), cy: Math.cos(yaw), sp: .50, cp: Math.sqrt(.75) };
}

function projectFlower(p, open, camera) {
  const mx = mix(p.closed.x, p.flower.x, open);
  const my = mix(p.closed.y, p.flower.y, open);
  const mz = mix(p.closed.z, p.flower.z, open);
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
  if (p.bone) return placeBinding(p, rig);
  const { figure, u } = p;
  if (p.kind === 'hair') {
    const travel = (.018 * Math.sin(t * 3 - u * 4 + figure.x * 2) +
      .043 * Math.sin(t * 4.8 - u * 2) * ease(t, 7.62, 8.0) * (1 - ease(t, 8.1, 9.1))) * u * u;
    return {
      x: figure.x * (1 - rig.turn * .32) + rig.tilt * (1 - u) - .12 * rig.turn * u + travel,
      y: figure.y + rig.top * (1 - u * .38)
    };
  }
  return { x: figure.x * (1 - rig.turn * .19) + rig.tilt * (.46 - .33 * figure.y),
    y: figure.y + rig.top };
}

function pinkSamples() {
  // The original petal lanes, stamens, hair strands and contours carry their
  // particle IDs forward. Animated limbs draw their first positions on the
  // same flower, then diverge as the figure wakes up.
  const originals = makeParticles();
  const petals = originals.filter(p => p.kind === 'hair');
  const pink = originals.map(p => p.lane === 82 || p.lane === 85
    ? { ...p, bone: 'arm', side: p.lane === 82 ? 0 : 1 }
    : p);
  for (const [index, binding] of rigBindings(true).entries()) {
    const origin = petals[(index * 19 + 17) % petals.length];
    pink.push({ closed: origin.closed, flower: origin.flower, ...binding, supplemental: true });
  }
  return pink;
}

function environment(lightCtx, ctx, t, f, falling, rising, cast) {
  const season = ease(t, 1.37, 1.9) * (1 - ease(t, 11.25, 13.91));
  const union = ease(t, 8.12, 9.26) * (1 - ease(t, 10.55, 13.5));
  const pink = ease(t, 2.16, 3.75) * (1 - ease(t, 10.7, 12.43));
  const cyanLight = ease(t, 5.58, 6.58) * (1 - ease(t, 10.46, 12.18));
  const spread = Math.min(Math.max(f.width, f.height) * .68, 1170);
  light(lightCtx, f.x, f.y, spread, lavender, .061 * season + .045 * union);
  light(lightCtx, falling.x, falling.y, f.scale * 1.45, rose,
    .087 * ease(t, .14, .74) * (1 - ease(t, 1.57, 1.86)));
  light(lightCtx, f.x + f.scale * cast.pink.x * ease(t, 4.16, 5.46), f.y, spread * .58, rose, pink * .091);
  light(lightCtx, f.x + f.scale * cast.blue.x, f.y, spread * .60, blue, cyanLight * .087);
  wave(lightCtx, ctx, t, 1.62, 3.35, f, blush, .105);
  wave(lightCtx, ctx, t, 8.66, 11.50, f, lavender, .092);
  light(lightCtx, rising.x, rising.y, f.scale * 1.19, rose,
    .046 * ease(t, 12.55, 13.07) * (1 - ease(t, 13.25, duration)));
}

function drawDust(ctx, t, f, falling, count) {
  const intro = ease(t, .1, 1.21);
  const alpha = intro * (1 - ease(t, 11.43, duration));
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

function leadingStars(ctx, t, f, falling, rising) {
  const arrive = ease(t, .06, .51) * (1 - ease(t, 1.62, 1.88));
  if (arrive > .01) {
    for (let i = 28; i > 0; i--) {
      const point = starPoint(incoming(t - i * .012), f);
      spark(ctx, point.x, point.y, mix(1.05, .32, i / 28), arrive * (1 - i / 30) * .59, pinkInk);
    }
    spark(ctx, falling.x, falling.y, 1.52 + 1.17 * ease(t, 1.26, 1.62), arrive, pearlInk);
  }
  const depart = ease(t, 12.66, 12.95) * (1 - ease(t, 13.52, duration));
  if (depart > .01) {
    for (let i = 10; i > 0; i--) {
      const point = starPoint(1 - ease(t - i * .014, 12.72, 13.88), f);
      spark(ctx, point.x, point.y, .72, depart * (1 - i / 12) * .38, pinkInk);
    }
    spark(ctx, rising.x, rising.y, 1.50, depart, pearlInk);
  }
}

function driftingPetals(ctx, t, f, count) {
  for (let i = 0; i < count; i++) {
    const p = stars[i + 38];
    const u = ease(t, 10.05 + p.x * .92, 13.05 + p.y * .50);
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

  function renderLight(t, f, falling, rising, cast) {
    if (!lightCtx) {
      environment(ctx, ctx, t, f, falling, rising, cast);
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
    environment(lightCtx, ctx, t, f, falling, rising, cast);
    ctx.globalAlpha = 1;
    ctx.drawImage(atmosphere, 0, 0, f.width, f.height);
  }

  function draw(t, f) {
    const { x, y, scale: r, width, height } = f;
    ctx.clearRect(0, 0, width, height);
    const falling = starPoint(incoming(t), f);
    const rising = starPoint(1 - ease(t, 12.72, 13.88), f);
    const cast = castPose(t, f.runDistance);
    if (t > .13) renderLight(t, f, falling, rising, cast);
    drawDust(ctx, t, f, falling, dustCount);

    const camera = flowerCamera(t);
    const tail = ease(t, 11.81, 12.79);
    const tailFade = 1 - ease(t, 12.95, 13.68);
    const blueAssemble = ease(t, 5.55, 6.13);
    const streamX = x + r * (cast.blue.x + .48 * (1 - blueAssemble));
    let previousLane, previousK, previousX, previousY;
    const pinkLines = new Path2D();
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

    if (t > 1.08 && t < 13.70) {
      for (let i = 0; i < pink.length; i++) {
        const p = pink[i];
        if (detail > 1 && !p.filament && p.lane % detail === 1 && p.k % detail === 1) continue;
        const ion = ease(t, 1.10 + p.exit * .42, 1.73 + p.exit * .25);
        const gather = ease(t, 2.20 + p.seed * .27, 3.08 + p.seed * .24);
        const wakeDelay = (p.kind === 'hair' ? .28 * p.u : .05) + p.seed * .14;
        const wake = ease(t, 4.03 + wakeDelay, 5.05 + wakeDelay);
        const release = ease(t, 9.93 + p.u * .45 + p.seed * .32, 12.13 + p.exit * .22);
        const miniature = !p.supplemental && (p.filament || p.lane % 4 === 0) && p.k % 2 === 0;
        if (t > 12.60 && !miniature) continue;

        let flower, fx, fy;
        if (wake < 1 || (miniature && tail > 0)) {
          const open = ease(t, 2.82 + p.u * .19 + p.seed * .06, 3.65 + p.u * .20);
          flower = projectFlower(p, open, camera);
          fx = flower.x;
          fy = flower.y;
        }
        if (wake > 0) {
          const figure = pinkPoint(p, cast.pink, t);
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
        const blowX = p.dx * (1.07 + p.radius * .60) + fx * .47;
        const blowY = -.96 - p.radius * .56 + p.dy * .51;
        const drift = Math.sin(release * Math.PI);
        let px = x + r * (mix(mix(startX, fx, gather), blowX, release) + drift * p.dy * .24);
        let py = y + r * mix(mix(startY, fy, gather), blowY, release);
        if (miniature && tail > 0) {
          px = mix(px, x + r * flower.x * .254, tail);
          py = mix(py, y + r * flower.y * .254, tail);
        }
        const grainFade = 1 - ease(t, 10.85 + p.exit * .52, 12.37 + p.exit * .22);
        const hairPulse = wake * (1 - release) * (p.filament && p.kind === 'hair'
          ? Math.max(0, 1 - Math.abs(p.u - ((t * .83 + p.lane * .037) % 1)) * 12) * .36 : 0);
        let opacity = ion * mix(.15 + p.seed * .38, .51 + p.seed * .32, gather) * grainFade;
        if (p.supplemental) opacity *= mix(.31, 1, wake);
        if (miniature) opacity = mix(opacity, tailFade * (.57 + p.seed * .31), tail);
        const color = p.kind === 'contour' && p.u > .83 && wake < .25 && gather > .83 ? anther
          : (hairPulse > .19 || (p.filament && p.seed > .78 && gather > .75) ? pearlInk
            : roseRamp[Math.round(mix(6 + 10 * p.seed, 16, gather) * (1 - release * ((1 - tail) * .65 + (miniature ? 0 : .30))))]);
        const size = p.size * mix(.86, 1.13, clamp(r / 130)) * mix(1, .79, miniature ? tail : 0);
        const connect = (p.filament || miniature) && gather > .84 &&
          (release < .12 || (miniature && tail > .78)) &&
          (!p.supplemental || wake > .88);
        grain(p, px, py, size, opacity + hairPulse, color, pinkLines, connect);
      }
    }

    previousLane = undefined;
    if (t > 5.36 && t < 12.48) {
      for (let i = 0; i < blueParticles.length; i++) {
        const p = blueParticles[i];
        if (detail > 1 && !p.filament && p.lane % detail === 1 && p.k % detail === 1) continue;
        const form = ease(t, 5.44 + p.exit * .35, 6.03 + p.seed * .24);
        const flick = ease(t, 5.36 + p.seed * .32, 5.87 + p.exit * .26);
        const release = ease(t, 10.03 + p.u * .40 + p.exit * .33, 12.09 + p.seed * .33);
        const figure = placeBinding(p, cast.blue);
        const streamRadius = (.42 + p.radius * .26) * (1 - form);
        const bx = mix((streamX - x) / r + streamRadius * p.dx, cast.blue.x + figure.x, form);
        const by = mix(-.66 + streamRadius * p.dy, figure.y, form);
        const outX = (p.dx * p.radius + .62) * 1.24 + bx * .49;
        const outY = -1.1 - p.radius * .63 + p.dy * .72;
        const shed = cast.blue.effort * (p.seed > .945 ? 1 : 0) *
          (.50 + .50 * Math.sin(t * 12 + p.phase));
        const px = x + r * (mix(bx, outX, release) + shed * (.25 + p.exit * .75));
        const py = y + r * (mix(by, outY, release) - shed * .26);
        const opacity = flick * (.51 + p.seed * .43) *
          (1 - ease(t, 11.07 + p.exit * .61, 12.41 + p.exit * .07)) *
          (1 - shed * .68) * (p.side === 0 && p.bone !== 'body' ? .82 : 1);
        grain(p, px, py, p.size, opacity, blueRamp[Math.round(16 - release * 13)], blueLines,
          p.filament && form > .82 && release < .12);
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

    const pinkThreads = Math.max(ease(t, 2.60, 3.23) * (1 - ease(t, 10.06, 10.88)),
      ease(t, 12.36, 12.86) * tailFade);
    ctx.lineWidth = .82;
    ctx.strokeStyle = pinkInk;
    ctx.globalAlpha = pinkThreads * .53;
    ctx.stroke(pinkLines);
    ctx.strokeStyle = blueInk;
    ctx.globalAlpha = .59 * ease(t, 5.84, 6.44) * (1 - ease(t, 10.19, 10.92));
    ctx.stroke(blueLines);
    accents(ctx, t, f, cast, Math.round(dustCount * .46));
    driftingPetals(ctx, t, f, trails);
    leadingStars(ctx, t, f, falling, rising);
    ctx.globalAlpha = 1;
  }

  return {
    draw,
    reduceDust() { dustCount = Math.min(68, dustCount); trails = Math.min(4, trails); },
    reduceDetail() { detail = 2; },
    dispose() { atmosphere.width = atmosphere.height = 0; }
  };
}
