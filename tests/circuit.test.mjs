import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRun,trial,raceStep,step} from '../js/district/drive.mjs';
import {PLACES,accessible} from '../js/district/routes.mjs';

test('all city circuits are on roads, driveable and return to their start',()=>{
 for(const city of PLACES){
  const car=createRun(0,city);
  car.race=trial(city);
  const {points}=car.race;
  assert.deepEqual(points.at(-1),city.slice(2,4));
  assert.ok(points.every(([x,z])=>accessible(x,z)),city[0]);
  car.boost=true;
  for(let frame=0;car.race.gate<4&&frame<1800;frame++){
    const [x,z]=points[car.race.gate];
    const dx=x-car.x,dz=z-car.z;
    step(car,dx,dz,1/90);
    raceStep(car,1/90);
  }
  assert.equal(car.race.gate,4,city[0]);
 }
});