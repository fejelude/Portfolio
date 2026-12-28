import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextSteps} from '../render/atlas/path.mjs';

test('the walking guide goes around walls and avoids steep drops',()=>{
 const blocked=(x,z)=>x>1&&x<2&&z<.7;
 const floor=(x,z)=>z<-.5?-2:0;
 const route=nextSteps({x:0,z:0},{x:4,z:0},blocked,floor);
 assert.ok(route.some(p=>p.z>.7));
 assert.ok(route.every(p=>!blocked(p.x,p.z)&&p.y===0));
 assert.ok(route.at(-1).x>3);
 assert.deepEqual(nextSteps({x:0,z:0},null,blocked,floor),[]);
 assert.ok(nextSteps({x:0,z:0},{x:2000,z:0},blocked,floor).length<=12);
});