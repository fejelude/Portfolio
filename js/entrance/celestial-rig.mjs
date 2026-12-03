import { cubic, mix, seededRandom } from './lilium-shapes.mjs';

export const clamp = t => Math.max(0, Math.min(1, t));

export function ease(t, start, end) {
  const u = clamp((t - start) / (end - start));
  return u * u * (3 - 2 * u);
}

const tau = Math.PI * 2;
const approachStart = .67;
const at = (x, y) => ({ x, y });
const joint = (a, b, t) => at(mix(a.x, b.x, t), mix(a.y, b.y, t));

export function composition(width, height) {
  const portrait = height > width;
  const scale = Math.min(width * (portrait ? .235 : .135), height * .158, 132);
  const x = width * (portrait ? .55 : .625);
  return {
    width, height, scale, x, y: height * (portrait ? .54 : .405),
    runDistance: Math.min((width - x) / scale - approachStart - .45, 3.8)
  };
}

function arm(shoulder, elbow, hand) {
  return [shoulder, elbow, hand];
}

// Place a knee from the upper and lower leg lengths. A ground-contact foot can
// stay put while the root continues forward over it.
function leg(hip, foot, facing) {
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  const length = Math.hypot(dx, dy) || 1;
  const reach = Math.min(length, 1.49);
  const along = reach * .5;
  const bend = Math.sqrt(.75 ** 2 - along ** 2);
  return [hip, at(hip.x + dx / length * along + dy / length * bend * facing,
    hip.y + dy / length * along - dx / length * bend * facing), foot];
}

function footstep(phase, step) {
  const u = ((phase % 1) + 1) % 1;
  const contact = .44;
  if (u < contact) return at((u - contact * .5) * step, 2.16);
  const swing = (u - contact) / (1 - contact);
  return at(mix(contact * step * .5, -contact * step * .5, ease(swing, 0, 1)),
    2.16 - .49 * Math.sin(Math.PI * swing) ** 1.13);
}

export function castPose(t, distance) {
  const notice = ease(t, 7.11, 8.03);
  const reach = ease(t, 7.64, 8.73);
  const settle = ease(t, 8.76, 9.28);
  const mutualBreath = Math.sin(t * 2.25) * .014;
  const runTime = clamp((t - 6.31) / 1.76);
  // Smooth position, slope and acceleration at both ends of the approach.
  const travel = runTime ** 3 * (10 + runTime * (-15 + runTime * 6));
  const approach = ease(t, 8.08, 8.85);
  const pinkX = -.66 + .22 * reach;
  const blueX = approachStart + distance * (1 - travel) - .22 * approach;
  const stride = Math.min(1.28, Math.max(.69, distance * .53));
  const phase = travel * distance / stride;
  const anticipation = ease(t, 6.06, 6.30) * (1 - ease(t, 6.39, 6.69));
  const effort = ease(t, 6.29, 6.60) * (1 - ease(t, 7.70, 8.09));
  const bob = .11 * Math.abs(Math.sin(phase * tau)) * effort;
  const lean = .28 * effort - .10 * anticipation;
  const blueRaise = bob - anticipation * .10 - mutualBreath * settle;
  const blueTop = -blueRaise;
  const swing = Math.sin((phase + .21) * tau) * effort;
  const pinkTop = mutualBreath * (.4 + .6 * settle) + .045 * reach;
  const tilt = .11 * notice + .13 * reach;
  const pinkShoulders = [at(-.32 + tilt, -.08 + pinkTop), at(.30 + tilt, -.13 + pinkTop)];
  const blueShoulders = [at(-.22 - lean, -.13 + blueTop), at(.24 - lean, -.07 + blueTop)];
  const pinkHands = [
    joint(at(-.43, .85), at(blueX - pinkX + .02, -.19 + blueTop), reach),
    joint(at(.45, .78), at(blueX - pinkX + .16, .32 + blueTop), reach)
  ];
  const blueHands = [
    joint(at(-.24 - .64 * swing, .74 - (.38 + .17 * swing) * effort), at(pinkX - blueX - .23, .20 + pinkTop), reach),
    joint(at(.08 + .58 * swing, .74 - (.38 - .17 * swing) * effort), at(pinkX - blueX + .04, .47 + pinkTop), reach)
  ];

  const pink = {
    x: pinkX, top: pinkTop, tilt, turn: notice, headX: .12 * reach, headY: -1.03 + pinkTop,
    arms: [
      arm(pinkShoulders[0], joint(at(-.54, .40), at(.29, -.29 + pinkTop), reach), pinkHands[0]),
      arm(pinkShoulders[1], joint(at(.51, .34), at(.75, .28 + pinkTop), reach), pinkHands[1])
    ],
    legs: [leg(at(-.19, .68), at(-.31, 2.16), 1), leg(at(.18, .69), at(.26, 2.16), 1)]
  };
  const blueFoot = (shift, offset) => {
    const foot = footstep(phase + shift, stride);
    return at(mix(offset, foot.x + offset * .47, effort), mix(2.16, foot.y, effort));
  };
  const blue = {
    x: blueX, top: blueTop, tilt: -lean - .08 * approach, turn: approach, headX: -lean - .18 * approach,
    headY: -.99 + blueTop, effort,
    arms: [
      arm(blueShoulders[0], joint(at(-.15 - lean + .33 * swing, .48 - .07 * effort),
        at(-.62, .08 + blueTop), reach), blueHands[0]),
      arm(blueShoulders[1], joint(at(.20 - lean - .30 * swing, .47 - .07 * effort),
        at(-.19, .51 + blueTop), reach), blueHands[1])
    ],
    legs: [
      leg(at(-.15, .70 + blueTop + .13 * effort), blueFoot(0, -.25), -1),
      leg(at(.16, .69 + blueTop + .13 * effort), blueFoot(.5, .24), -1)
    ]
  };
  return { pink, blue, phase };
}

// Each particle owns one bone and a position along and across it. This is
// evaluated after posing. No silhouette textures or visible rig are drawn.
export function placeBinding(p, rig) {
  if (p.bone === 'head') {
    const jaw = 1 - Math.max(0, p.b) * .25;
    return at(rig.headX + p.a * (.35 - rig.turn * .065) * jaw + rig.tilt * p.b * .20,
      rig.headY + .35 + p.b * .38);
  }
  if (p.bone === 'body') {
    const torsoWidth = p.u < .19
      ? mix(.098, .345, ease(p.u, 0, .19))
      : .35 - .10 * p.u + .068 * Math.sin(p.u * Math.PI * 2);
    return at(rig.tilt * (1 - p.u) + p.v * torsoWidth + .05 * p.u,
      mix(-.29 + rig.top, .83, p.u));
  }
  const chain = (p.bone === 'arm' ? rig.arms : rig.legs)[p.side];
  const [start, hinge, end] = chain;
  const t = p.u * 2;
  let x, y, dx, dy;
  // Round the joint over a short arc so the bent limb has one continuous
  // contour. The two ends remain attached to their posed joints.
  const roundness = p.bone === 'arm' ? .28 : .21;
  const before = 1 - roundness, after = 1 + roundness;
  if (t < before || t > after) {
    const a = t <= 1 ? start : hinge, b = t <= 1 ? hinge : end;
    dx = b.x - a.x;
    dy = b.y - a.y;
    const u = t <= 1 ? t : t - 1;
    x = a.x + dx * u;
    y = a.y + dy * u;
  } else {
    const u = (t - before) / (after - before);
    const m = 1 - u;
    const leftX = mix(start.x, hinge.x, before), rightX = mix(hinge.x, end.x, roundness);
    const leftY = mix(start.y, hinge.y, before), rightY = mix(hinge.y, end.y, roundness);
    x = m * m * leftX + 2 * m * u * hinge.x + u * u * rightX;
    y = m * m * leftY + 2 * m * u * hinge.y + u * u * rightY;
    dx = m * (hinge.x - leftX) + u * (rightX - hinge.x);
    dy = m * (hinge.y - leftY) + u * (rightY - hinge.y);
  }
  const trim = 1 - .61 * ease(p.u, .91, 1);
  const width = trim * (p.bone === 'arm' ? mix(.125, .064, p.u) : mix(.168, .082, p.u));
  const length = Math.hypot(dx, dy) || 1;
  return at(x - dy / length * width * p.v, y + dx / length * width * p.v);
}

export function rigBindings(pink) {
  const random = seededRandom(pink ? 0x8204b : 0x11ce);
  const bindings = [];
  function add(binding) {
    const angle = random() * tau;
    bindings.push({ ...binding, seed: random(), exit: random(), phase: random() * tau,
      size: .55 + random() ** 2 * 1.1, dx: Math.cos(angle), dy: Math.sin(angle), radius: .7 + random() * 1.6 });
  }
  // Open-faced rims with a light interior grain.
  if (!pink) {
    for (let lane = 0; lane < 4; lane++) {
      for (let k = 0; k <= 61; k++) {
        const angle = k / 61 * tau;
        const r = 1 - lane * .11 + (lane === 0 ? 0 : (random() - .5) * .10);
        add({ bone: 'head', u: k / 61, a: Math.cos(angle) * r, b: Math.sin(angle) * r,
          lane: 100 + lane, k, filament: lane === 0 });
      }
    }
  }
  for (const bone of ['body', 'arm', 'leg']) {
    if (pink && bone === 'body') continue;
    const sides = bone === 'body' ? 1 : 2;
    for (let side = 0; side < sides; side++) {
      const lanes = bone === 'body' ? 13 : 7;
      const samples = bone === 'body' ? 29 : pink ? 33 : 39;
      for (let j = 0; j < lanes; j++) {
        const filament = j === 0 || j === lanes - 1;
        for (let k = 0; k < samples; k++) {
          const u = (k + (filament ? .47 : random())) / samples;
          const v = -1 + 2 * j / (lanes - 1) + (filament ? 0 : (random() - .5) * .17);
          const lane = (bone === 'body' ? 110 : bone === 'arm' ? 130 : 160) + side * 12 + j;
          add({ bone, side, u, v, lane, k, filament });
        }
      }
    }
  }
  return bindings;
}

export function starPoint(progress, frame) {
  const { x, y, width, height } = frame;
  return {
    x: cubic(width * .48, width * .29, x + width * .16, x, progress),
    y: cubic(height * .06, height * .19, y * .74, y, progress)
  };
}
