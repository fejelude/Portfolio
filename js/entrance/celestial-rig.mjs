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
  const scale = Math.min(width * (portrait ? .225 : .135), height * .155, 144);
  const x = width * (portrait ? .49 : .60);
  return {
    width, height, scale, x, y: height * (portrait ? .53 : .40),
    runDistance: Math.max(.35, Math.min((width - x) / scale - approachStart - .48, 3.8))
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
  const mutualBreath = Math.sin(t * 2.25) * .009;
  const runTime = clamp((t - 6.31) / 1.76);
  // Smooth position, slope and acceleration at both ends of the approach.
  const travel = runTime ** 3 * (10 + runTime * (-15 + runTime * 6));
  const approach = ease(t, 8.08, 8.85);
  const pinkX = -.66 + .22 * reach;
  const blueX = approachStart + distance * (1 - travel) - .22 * approach;
  const stride = Math.min(1.28, Math.max(.69, distance * .53));
  const phase = travel * distance / stride;
  const speed = distance * 30 * runTime ** 2 * (1 - runTime) ** 2 / 1.76;
  const anticipation = ease(t, 6.06, 6.30) * (1 - ease(t, 6.39, 6.69));
  const effort = ease(t, 6.29, 6.60) * (1 - ease(t, 7.70, 8.09));
  const bob = .10 * Math.abs(Math.sin(phase * tau)) ** 1.4 * effort;
  const lean = .28 * effort - .10 * anticipation;
  const blueRaise = bob - anticipation * .11 - mutualBreath * settle;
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
  return { pink, blue, phase, speed };
}

// Continuous cross-sections sampled in depth, not a visible construction mesh.
// Points keep their IDs and travel with the articulated surface throughout playback.
function profile(u, keys) {
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i];
      const q = ease(u, a[0], b[0]);
      return mix(a[1], b[1], q);
    }
  }
  return keys.at(-1)[1];
}

export function headPoint(rig, a, b, depth = 0) {
  const jaw = 1 - .30 * Math.max(0, b) ** 1.4;
  const yaw = (rig.turn || 0) * .48;
  const xx = a * .312 * jaw, zz = depth * .245;
  return {
    x: rig.headX + xx * Math.cos(yaw) + zz * Math.sin(yaw) + rig.tilt * b * .16,
    y: rig.headY + .35 + b * .372,
    depth: zz * Math.cos(yaw) - xx * Math.sin(yaw)
  };
}

export function hairPoint(p, rig, t) {
  const s = p.strand, u = p.u;
  // Root on the same cranial surface as the head. Several overlapping scalp
  // rows feed into the back and side locks; they do not form a flat curtain.
  const theta = mix(-1.33, 1.33, s);
  const row = p.layer;
  const polar = .23 + row * .77 + .17 * Math.abs(s * 2 - 1);
  const a = Math.sin(polar) * Math.sin(theta);
  const b = -Math.cos(polar);
  const z = -Math.sin(polar) * Math.cos(theta);
  const root = headPoint(rig, a, b, z);
  const side = Math.sin(theta);
  const yaw = (rig.turn || 0) * .48;
  const length = 1.70 + .12 * Math.cos(theta) + p.lengthOffset;
  const settle = ease(t, 7.12, 7.93) * (1 - ease(t, 8.27, 9.67));
  const lag = -.095 * settle * u ** 2 + .015 * Math.sin(t * 2.6 - u * 3.2 + row) * u ** 2;
  const taper = ease(u, .05, .31);
  const spread = mix(root.x - rig.headX, side * (.30 + row * .15), taper);
  const back = -(.18 + .19 * row) * taper;
  return {
    x: rig.headX + spread + back * Math.sin(yaw) + lag + .025 * side * u,
    y: root.y + length * u,
    depth: mix(root.depth, back, taper)
  };
}

export function placeBinding(p, rig) {
  if (p.bone === 'head') return headPoint(rig, p.a, p.b, p.z);
  const depth = p.z || 0;
  if (p.bone === 'body') {
    const width = profile(p.u, [[0,.105],[.12,.14],[.26,.34],[.43,.35],[.66,.265],[.86,.33],[1,.23]]);
    const thickness = profile(p.u, [[0,.085],[.24,.16],[.49,.20],[.72,.145],[.94,.18],[1,.12]]);
    const yaw = (rig.turn || 0) * .32;
    const xx = p.v * width, zz = depth * thickness;
    return {x: rig.tilt * (1 - p.u) + xx * Math.cos(yaw) + zz * Math.sin(yaw),
      y: mix(-.38 + rig.top, .83, p.u), depth: zz * Math.cos(yaw) - xx * Math.sin(yaw)};
  }
  const chain = (p.bone === 'arm' ? rig.arms : rig.legs)[p.side];
  const [start, hinge, end] = chain;
  const t = p.u * 2;
  const roundness = p.bone === 'arm' ? .28 : .21;
  const before = 1 - roundness, after = 1 + roundness;
  let x, y, dx, dy;
  if (t < before || t > after) {
    const a = t <= 1 ? start : hinge, b = t <= 1 ? hinge : end;
    dx = b.x - a.x; dy = b.y - a.y;
    const u = t <= 1 ? t : t - 1;
    x = a.x + dx * u; y = a.y + dy * u;
  } else {
    const u = (t - before) / (after - before), m = 1 - u;
    const lx = mix(start.x, hinge.x, before), rx = mix(hinge.x, end.x, roundness);
    const ly = mix(start.y, hinge.y, before), ry = mix(hinge.y, end.y, roundness);
    x = m*m*lx + 2*m*u*hinge.x + u*u*rx;
    y = m*m*ly + 2*m*u*hinge.y + u*u*ry;
    dx = m*(hinge.x-lx) + u*(rx-hinge.x);
    dy = m*(hinge.y-ly) + u*(ry-hinge.y);
  }
  const arm = p.bone === 'arm';
  const width = profile(p.u, arm
    ? [[0,.142],[.18,.122],[.49,.085],[.64,.100],[.85,.06],[.94,.073],[1,.035]]
    : [[0,.185],[.19,.169],[.49,.105],[.66,.125],[.85,.079],[.94,.068],[1,.045]]);
  const length = Math.hypot(dx, dy) || 1;
  const foot = arm ? 0 : ease(p.u, .92, 1) * .13;
  return {x: x - dy / length * width * p.v + foot * (rig.effort === undefined ? 1 : -1),
    y: y + dx / length * width * p.v,
    depth: depth * width * .86 + (p.side ? -.085 : .085)};
}

export function rigBindings(pink) {
  const random = seededRandom(pink ? 0x8204b : 0x11ce);
  const bindings = [];
  function add(binding) {
    const angle = random() * tau;
    bindings.push({...binding, seed:random(), exit:random(), phase:random()*tau,
      size:.48 + random() ** 2 * 1.18, dx:Math.cos(angle), dy:Math.sin(angle),
      radius:.7+random()*1.6, filament:false});
  }
  // Stratified longitudinal samples with randomized azimuth and radial
  // depth. Surface-biased points establish the form; interior grain softens it.
  for (let k = 0; k < 430; k++) {
    const b = 1 - 2 * (k + random()) / 430;
    const angle = k * 2.399963229728653 + random() * .18;
    const r = Math.sqrt(1-b*b) * (random() < .78 ? 1 : Math.sqrt(random()));
    add({bone:'head', u:(b+1)/2, a:Math.cos(angle)*r,b,z:Math.sin(angle)*r,lane:100,k});
  }
  for (const bone of ['body','arm','leg']) {
    const sides = bone === 'body' ? 1 : 2;
    const count = bone === 'body' ? 650 : bone === 'arm' ? 300 : 395;
    for(let side=0;side<sides;side++) {
      for(let k=0;k<count;k++) {
        const u=(k+random())/count;
        const angle=k*2.399963229728653+random()*.35;
        const r=random()<.74 ? .91+.09*random() : Math.sqrt(random());
        add({bone,side,u,v:Math.cos(angle)*r,z:Math.sin(angle)*r,
          lane:(bone==='body'?110:bone==='arm'?130:160)+side*12+(k%7),k});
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
