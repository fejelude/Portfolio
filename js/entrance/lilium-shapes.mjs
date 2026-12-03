// Lilium: two whorls of three recurved tepals, six anthers and a central pistil.
export const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
export const tepalAngles = [-2.17, -1.13, -.08, 1.03, 2.11, 3.13];
const lengths = [1.27, 1.38, 1.43, 1.31, 1.36, 1.40];
const widths = [.28, .36, .29, .35, .30, .35];
const hairGroups = [5, 0, 4, 1, 3, 2];
const point = (x, y, z = 0) => ({ x, y, z });

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function cubic(a, b, c, d, t) {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
}

// Open contours for a three-quarter study. The face is left empty.
const contours = [
  [[-.34,-.57],[-.55,-.85],[-.29,-1.19],[.01,-1.10]],
  [[.01,-1.10],[.24,-1.10],[.38,-.87],[.38,-.70]],
  [[-.34,-.57],[-.39,-.46],[-.22,-.34],[-.18,-.32]],
  [[-.18,-.32],[-.15,-.17],[-.28,-.13],[-.47,-.04]],
  [[-.47,-.04],[-.69,.05],[-.66,.46],[-.60,.74]],
  [[-.54,.29],[-.54,.55],[-.32,.68],[-.38,.99]],
  [[.33,-.47],[.20,-.32],[.23,-.20],[.43,-.13]],
  [[.43,-.13],[.64,-.02],[.67,.30],[.63,.55]],
  [[.54,.39],[.47,.57],[.48,.78],[.56,1.02]]
];

function strand(s, t) {
  const rootY = -1.09 + .41 * Math.pow(Math.abs(s * 2 - 1), 1.85);
  const rootX = mix(-.29, .34, s);
  const tipX = mix(-.28, .51, s);
  const tipY = 1.01 - .15 * Math.abs(s * 2 - 1) + .03 * Math.sin(26 * s);
  return point(
    cubic(rootX, rootX + .11 * (s - .3), tipX - .035, tipX, t),
    mix(rootY, tipY, t),
    .22 * Math.sin(s * Math.PI) + .055 * t
  );
}

// The two alternating whorls have different breadth, cup depth and tip curl.
// Keep the six tepals individually readable, with a narrow shared throat.
function tepal(index, u, v, open) {
  const inner = index % 2;
  const profile = Math.sin(Math.PI * u) ** .76 * (1.09 - .23 * u);
  const spread = mix(.24, 1, open);
  const bend = Math.sin(u * Math.PI * .82);
  const recurved = Math.max(0, (u - .57) / .43) ** 2;
  const radial = .035 + lengths[index] * u * spread - .085 * recurved * open;
  const side = widths[index] * profile * v * mix(.46, 1, open)
    + .075 * u ** 2 * Math.sin(index * 2.6);
  const cup = .52 * bend + .085 * inner * Math.sin(Math.PI * u) - .48 * recurved;
  const z = mix(1.13 * u, cup, open)
    + (.11 + .065 * inner) * profile * v * v
    + .065 * v * u * Math.sin(index * 1.7 + .4);
  const angle = tepalAngles[index] + .12 * u * (inner ? 1 : -1);
  return point(Math.cos(angle) * radial - Math.sin(angle) * side,
    Math.sin(angle) * radial + Math.cos(angle) * side, z);
}

// Six slender curved filaments with elongated, warm anthers, and one
// taller central pistil. The terminal samples fill the anther rather than
// drawing a single dot or a second petal.
function center(index, u, v, open) {
  const pistil = index === 6;
  const angle = index * TAU / 6 + .31;
  const shaft = Math.min(1, u / .78);
  const head = Math.max(0, (u - .78) / .22);
  const r = (pistil ? .044 : .38 + .055 * Math.sin(index * 1.7)) * shaft ** 1.65 * mix(.27, 1, open);
  const tip = Math.sin(Math.PI * head) * v * (pistil ? .042 : .061);
  const axial = (pistil ? .035 : .17) * head;
  const z = (pistil ? 1.06 : .82 + .065 * Math.sin(index * 1.3)) * shaft
    + (pistil ? .035 : .065) * head;
  return point(
    (r + axial) * Math.cos(angle) - tip * Math.sin(angle),
    (r + axial) * Math.sin(angle) + tip * Math.cos(angle),
    z
  );
}

// Evaluate the actual curved surface during the opening, not a straight
// interpolation between independent endpoints. The outer whorl leads.
export function flowerSurface(kind, index, u, v, open) {
  return kind === 'tepal' ? tepal(index, u, v, open) : center(index, u, v, open);
}

export function makeParticles() {
  const random = seededRandom(0xc3dab1);
  const particles = [];
  function add(figure, closed, flower, details) {
    const seed = random();
    const angle = random() * TAU;
    const radius = .50 + 1.63 * Math.sqrt(random());
    particles.push({
      figure, closed, flower, seed, radius, phase: random() * TAU,
      dx: Math.cos(angle), dy: Math.sin(angle),
      size: .48 + 1.15 * random() ** 2, exit: random(), ...details
    });
  }

  for (let group = 0; group < 6; group++) {
    for (let lane = 0; lane < 13; lane++) {
      const filament = lane === 0 || lane === 12 || lane === 6;
      const across = (group + (lane + .5) / 13) / 6;
      const v = lane === 0 ? -.99 : lane === 12 ? .99 : (lane - 6) / 6.4;
      const petal = hairGroups[group];
      for (let k = 0; k < 27; k++) {
        const u = (k + .24 + .52 * random()) / 27;
        const uv = filament ? v : v + (random() - .5) * .12;
        const figure = strand(across + (random() - .5) * .007, u);
        add(figure, tepal(petal, u, uv, 0), tepal(petal, u, uv, 1),
          { kind: 'hair', u, v: uv, petal, filament, lane: group * 13 + lane, k,
            flowerKind: 'tepal', flowerFilament: filament });
      }
    }
  }

  for (let i = 0; i < contours.length; i++) {
    const contour = contours[i];
    for (let k = 0; k < 46; k++) {
      if (k > 33 && k < 37 && i % 2 === 0) continue;
      const t = (k + .4 * random()) / 46;
      const axis = key => cubic(...contour.map(p => p[key]), t);
      const figure = point(axis(0), axis(1), .08);
      const part = i % 7;
      const v = 2 * random() - 1;
      add(figure, center(part, t, v, 0), center(part, t, v, 1),
        { kind: 'contour', u: t, v, petal: part, filament: k % 3 === 0, lane: 78 + i, k,
          flowerKind: 'center', flowerFilament: t < .77 && i < 7 });
    }
  }
  return particles;
}

export function makeDust(count) {
  const random = seededRandom(0x91b87);
  return Array.from({ length: count }, () => ({
    x: random(), y: random(), z: random(), phase: random() * TAU,
    size: .42 + 1.4 * random() ** 3
  }));
}
