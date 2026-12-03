import { cubic, makeDust, makeParticles, mix, tepalAngles } from './lilium-shapes.mjs';

export const duration = 4.65;
const violet = [167, 128, 245];
const rose = [224, 133, 179];
const blush = [255, 180, 214];
const pearl = [255, 236, 248];
const anther = [242, 169, 141];

function ease(t, a, b) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

function palette(...colors) {
  return colors.map(color => 'rgb(' + color.join(',') + ')');
}

function ramp(from, to) {
  // RMS blend keeps the lavender-to-rose transition luminous.
  return Array.from({ length: 17 }, (_, i) =>
    'rgb(' + from.map((c, j) => Math.round(Math.sqrt(mix(c * c, to[j] ** 2, i / 16)))).join(',') + ')');
}

const colors = ramp(violet, blush);
const [roseInk, blushInk, pearlInk, antherInk] = palette(rose, blush, pearl, anther);

export function composition(width, height, stage, identity) {
  const tall = width <= 740 && height > width;
  const short = height < 530;
  const hasStageSpace = tall && stage && height - stage.top > 190;
  const x = tall ? (hasStageSpace ? width * .55 : width * .75) : width * .65;
  const radius = tall
    ? Math.min(width * (hasStageSpace ? .29 : .17), hasStageSpace ? (height - stage.top) * .35 : 73)
    : Math.min(width * .13, height * (short ? .265 : .195), 185);
  const y = tall
    ? (hasStageSpace ? mix(stage.top, height, .45)
      : Math.min(height - radius * 1.27, (stage?.top ?? height * .85) - radius * .76))
    : height * (short ? .48 : .355);
  return {
    width, height, x, y, radius,
    endX: identity ? Math.min(width - 20, identity.right + 15) : width * .28,
    endY: identity ? identity.top + identity.height * .5 : height * .24
  };
}

function spark(ctx, x, y, a, color, size) {
  if (a < .015) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = a * .15;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 3.35, size * 2.5, -.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 1.25, size * .78, -.34, 0, Math.PI * 2);
  ctx.fill();
}

function lead(t, frame) {
  const u = ease(t, .48, 1.19);
  const { x, y, radius: r } = frame;
  return {
    x: x + r * cubic(-2.15, -1.54, -.69, -.18, u),
    y: y + r * cubic(.69, -.38, .09, -.72, u)
  };
}

export function createLilium(ctx, lowQuality = false) {
  const particles = makeParticles();
  const dust = makeDust(156);
  const axialDirections = [...tepalAngles, -Math.PI / 2].map(angle => [Math.cos(angle), Math.sin(angle)]);
  let dustCount = lowQuality ? 61 : dust.length;
  let stride = 1;

  function draw(t, frame) {
    const { width, height, x, y, radius: r, endX, endY } = frame;
    ctx.clearRect(0, 0, width, height);
    const firstLight = lead(t, frame);
    const ambient = ease(t, .02, .64) * (1 - ease(t, 3.77, 4.53));

    for (let i = 0; i < dustCount; i++) {
      const p = dust[i];
      const px = p.x * width + (6 + p.z * 23) * Math.sin(p.phase + t * .53);
      const py = mix(76, height, p.y) + (5 + p.z * 14) * Math.cos(p.phase + t * .57);
      const influence = Math.max(0, 1 - Math.hypot(px - firstLight.x, py - firstLight.y) / (r * .9))
        * ease(t, .52, .85) * (1 - ease(t, 1.18, 1.65));
      ctx.fillStyle = colors[Math.round(influence * 16)];
      ctx.globalAlpha = ambient * mix(.09 + p.z * .25, .68, influence);
      ctx.fillRect(px, py, p.size, p.size);
    }

    const bloom = ease(t, 2.75, 3.48);
    const yaw = -.33 + .31 * bloom + .03 * Math.sin(t * 2);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const pitch = .67 - .16 * bloom;
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const pink = ease(t, .62, 1.42);
    const trace = ease(t, .56, .79);
    const grainScale = Math.min(1.3, Math.max(.78, r / 115));
    const seams = new Path2D();
    const veins = new Path2D();
    let previousX, previousY, previousLane, previousIndex;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (stride > 1 && !p.filament && p.kind === 'hair' && i % stride === 0) continue;
      const { figure, closed, flower, u } = p;
      const hair = p.kind === 'hair';
      const delay = hair ? .15 + .20 * u : 0;
      const gather = ease(t, 1.00 + delay + p.seed * .17, 1.88 + delay + p.seed * .17);
      const weave = ease(t, 2.30 + (1 - u) * .24 + (hair ? p.lane % 13 / 13 : p.seed) * .09, 2.96 + p.petal * .012);
      const unfold = ease(t, 2.77 + (p.petal % 2) * .065 + .09 * u, 3.43 + .14 * u);
      const release = ease(t, 3.67 + (1 - u) * .23 + p.exit * .15, 4.45 + p.exit * .13);
      const visible = ease(t, .63 + p.exit * .49, 1.24 + p.exit * .36)
        * (1 - ease(t, 3.87 + p.exit * .12, 4.48 + p.exit * .13));
      if (visible < .015) continue;

      const flow = ease(t, .62, 1.25);
      const streamX = cubic(-2.33, -1.46, -.60, .14, flow) + p.dx * p.radius * (.48 - .26 * trace);
      const streamY = cubic(.63, -.30, .29, -.70, flow) + p.dy * p.radius * (.44 - .22 * trace);
      const bend = hair ? .040 * u ** 2 * Math.sin(t * 3 + p.figure.x * 3) : 0;
      const wind = Math.sin(p.phase + t * 3.1) * (.031 + .069 * (1 - gather));
      const halfway = Math.sin(gather * Math.PI);
      const fx = mix(streamX, figure.x + bend, gather) + wind * halfway;
      const fy = mix(streamY, figure.y, gather) + .11 * Math.cos(p.phase) * halfway;

      const mx = mix(closed.x, flower.x, unfold);
      const my = mix(closed.y, flower.y, unfold);
      const mz = mix(closed.z, flower.z, unfold);
      const viewX = mx * cy + mz * sy;
      const depth = (mz * cy - mx * sy) * cp + my * sp;
      const viewY = (my * cp - (mz * cy - mx * sy) * sp) + .20;
      const perspective = 1 / (1 - depth * .116);
      const unwinding = Math.sin(weave * Math.PI) * (hair ? u * .36 : .13);
      const bx = mix(fx, viewX * perspective, weave) + unwinding * axialDirections[p.petal][0];
      const by = mix(fy, viewY * perspective, weave) + unwinding * axialDirections[p.petal][1];
      const dx = bx + .44 * p.dx * p.radius + .91 * bx;
      const dy = by + .38 * p.dy * p.radius + .78 * by;
      const px = x + r * mix(bx, dx, release);
      const py = y + r * mix(by, dy, release);

      const pulse = hair && p.filament && t > 2.24
        ? Math.max(0, 1 - Math.abs(u - (t - 2.28) * 2.9 + p.seed * .07) * 6) * (1 - weave) : 0;
      const edge = Math.abs(p.v) > .91;
      const fleck = p.seed > .96;
      const connect = hair ? p.filament || p.lane % 4 === 0 : weave < .44 || weave > .82;
      if (connect && gather > .77 && release < .19) {
        if (p.lane === previousLane && p.k - previousIndex <= 2) {
          const path = (hair && (edge || p.lane % 13 === 6)) || !hair ? seams : veins;
          path.moveTo(previousX, previousY);
          path.lineTo(px, py);
        }
        previousX = px;
        previousY = py;
        previousLane = p.lane;
        previousIndex = p.k;
      }
      const lit = hair ? (.50 + p.seed * .43) * (p.filament ? 1 : .78) : .57 + p.seed * .34;
      const depthLight = mix(1, .77 + .18 * depth + .13 * (edge ? 1 : 0), weave);
      ctx.globalAlpha = Math.min(.97, visible * mix(.27, lit * depthLight, gather) + pulse * .39);
      const colorStep = Math.round(16 * pink * (1 - release));
      let ink = colors[colorStep];
      if (colorStep > 13 && gather > .64) {
        if (pulse > .31 || (fleck && edge)) ink = pearlInk;
        else if (!hair && weave > .85 && u > .83) ink = p.petal === 6 ? pearlInk : antherInk;
        else if (hair && weave > .65 && (u < .44 || p.seed < .18)) ink = roseInk;
        else if (p.filament || p.seed > .65) ink = blushInk;
      }
      ctx.fillStyle = ink;
      const size = p.size * grainScale * mix(1, perspective, weave);
      // Short, axial grains resolve into hair and petal veins at close range.
      if ((p.filament && gather > .72) || (fleck && release > .05)) {
        const ax = mix(.16, axialDirections[p.petal][0], weave);
        const ay = mix(1, axialDirections[p.petal][1], weave);
        ctx.beginPath();
        ctx.moveTo(px - ax * size, py - ay * size);
        ctx.lineTo(px + ay * size * .49, py - ax * size * .49);
        ctx.lineTo(px + ax * size, py + ay * size);
        ctx.lineTo(px - ay * size * .49, py + ax * size * .49);
        ctx.fill();
      } else {
        ctx.fillRect(px, py, size, size);
      }
    }

    const threadOpacity = ease(t, 1.70, 2.12) * (1 - ease(t, 3.68, 4.05));
    ctx.lineWidth = grainScale * .76;
    ctx.strokeStyle = blushInk;
    ctx.globalAlpha = threadOpacity * .39;
    ctx.stroke(seams);
    ctx.strokeStyle = roseInk;
    ctx.globalAlpha = threadOpacity * .22;
    ctx.stroke(veins);

    const seedOpacity = ease(t, .52, .69) * (1 - ease(t, 1.04, 1.33));
    for (let i = 9; i >= 1; i--) {
      const tail = lead(t - i * .011, frame);
      spark(ctx, tail.x, tail.y, seedOpacity * (.32 - i * .026), roseInk, .90);
    }
    spark(ctx, firstLight.x, firstLight.y, seedOpacity, pearlInk, 1.85);

    const last = ease(t, 3.74, 4.54);
    const lx = cubic(x - r * .23, x - r * 1.46, endX + r * .37, endX, last);
    const ly = cubic(y - r * .29, y + r * .42, endY - r * .29, endY, last);
    spark(ctx, lx, ly, ease(t, 3.69, 3.86) * (1 - ease(t, 4.44, duration)), blushInk, 1.67);
    ctx.globalAlpha = 1;
  }

  return {
    draw,
    reduceDust() { dustCount = Math.min(dustCount, 46); },
    reduceDetail() { stride = 3; }
  };
}
