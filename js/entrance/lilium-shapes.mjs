// Lilium: two whorls of three recurved tepals, six anthers and a central pistil.
export const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
export const tepalAngles = [-2.17, -1.13, -.08, 1.03, 2.11, 3.13];
const lengths = [1.18, 1.28, 1.35, 1.20, 1.29, 1.30];
const widths = [.24, .27, .22, .30, .23, .27];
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

// z is depth toward the viewer before the flower is tilted. The tapered
// cross section has a center rib, lifted margins and an asymmetric rolled tip.
function tepal(index, u, v, open) {
  const profile = Math.pow(Math.sin(Math.PI * u), .87);
  const edge = widths[index] * profile * v;
  const radial = .035 + lengths[index] * u * mix(.28, 1, open);
  const side = edge * mix(.53, 1, open) + .085 * u ** 2 * Math.sin(index * 2.6);
  const z = mix(1.07 * u, .62 * Math.sin(u * 2.5) - .36 * u ** 4, open)
    + .15 * profile * v * v + (index % 2) * .075 * u + .09 * v * u;
  const angle = tepalAngles[index] + .11 * u * (index % 2 ? 1 : -1);
  return point(Math.cos(angle) * radial - Math.sin(angle) * side,
    Math.sin(angle) * radial + Math.cos(angle) * side, z);
}

function center(index, u, v, open) {
  const pistil = index === 6;
  const angle = index * TAU / 6 + .31;
  const r = (pistil ? .055 : .43 + .07 * Math.sin(index * 1.7)) * u ** 1.5;
  const tip = u > .83 ? Math.sin(Math.PI * (u - .83) / .17) * v : 0;
  return point(
    r * Math.cos(angle) * open + tip * (pistil ? .055 : .12) * Math.cos(angle + .9),
    r * Math.sin(angle) * open + tip * (pistil ? .055 : .12) * Math.sin(angle + .9),
    (pistil ? .99 : .83 + .05 * Math.sin(index * 1.3)) * Math.min(1, u / .83)
  );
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
          { kind: 'hair', u, v: uv, petal, filament, lane: group * 13 + lane, k });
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
        { kind: 'contour', u: t, v, petal: part, filament: k % 3 === 0, lane: 78 + i, k });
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
