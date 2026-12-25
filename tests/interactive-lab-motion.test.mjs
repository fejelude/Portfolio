import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectionCamera, inspectionScalar, inspectionLabelOpacity } from '../js/interactive-worlds/lab.mjs';

const rad = degrees => degrees * Math.PI / 180;

test('manual camera movement follows the shortest orbit across ±180°', () => {
  const from = { yaw: rad(179), pitch: .1, zoom: 1 };
  const target = { yaw: rad(-179), pitch: .4, zoom: 1.4 };
  const next = inspectionCamera(from, target, 1 / 60);
  assert.ok(next.yaw > from.yaw);
  assert.ok(next.yaw < rad(181));
  assert.ok(next.pitch > .1 && next.pitch < .4);
  assert.ok(next.zoom > 1 && next.zoom < 1.4);
  assert.deepEqual(inspectionCamera(from, target, 0), target);
});

test('damped inspection camera and component fades have refresh-independent timing', () => {
  const from = { yaw: .2, pitch: -.2, zoom: .7 };
  const target = { yaw: 1.8, pitch: .7, zoom: 1.4 };
  const step = hz => {
    let view = from, opacity = 1;
    for (let n = 0; n < hz / 5; n++) {
      view = inspectionCamera(view, target, 1 / hz);
      opacity = inspectionScalar(opacity, .22, 1 / hz, 17);
    }
    return { ...view, opacity };
  };
  const a = step(30), b = step(120);
  for (const name of Object.keys(a)) assert.ok(Math.abs(a[name] - b[name]) < 1e-8, name);
  assert.equal(inspectionScalar(1, .22, 0, 17), .22);
  assert.ok(inspectionScalar(.22, 1, .03, 17) > .22);
  assert.equal(inspectionScalar(.99998, 1, .03), 1);
});

test('exploded view labels fade in gradually; a selected component is always legible', () => {
  assert.equal(inspectionLabelOpacity(0, ''), 0);
  assert.equal(inspectionLabelOpacity(.23, ''), 0);
  assert.ok(inspectionLabelOpacity(.3, '') > 0 && inspectionLabelOpacity(.3, '') < 1);
  assert.equal(inspectionLabelOpacity(.4, ''), 1);
  assert.equal(inspectionLabelOpacity(0, 'Rotor'), 1);
});
