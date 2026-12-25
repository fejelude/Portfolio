import test from 'node:test';
import assert from 'node:assert/strict';
import {lowEconomyMonitor} from '../render/atlas/lighting/low-economy.mjs';

test('Low economy ignores still photographs, warmup and isolated stalls',()=>{
  const monitor=lowEconomyMonitor();
  for(const value of [0,NaN,Infinity,.9,.8,.7]){
    assert.equal(monitor.sample(value),false);
  }
  for(let i=0;i<36;i++){
    assert.equal(monitor.sample(i===6||i===25?.8:1/60),false);
  }
  assert.equal(monitor.active,false);
});

test('Low economy latches on sustained expensive frames and resets only on request',()=>{
  const monitor=lowEconomyMonitor();
  for(let i=0;i<11;i++)monitor.sample(.14);
  assert.equal(monitor.active,true);
  for(let i=0;i<90;i++)assert.equal(monitor.sample(1/60),true);
  monitor.reset();
  assert.equal(monitor.active,false);
  assert.equal(monitor.samples,0);
  for(let i=0;i<30;i++)assert.equal(monitor.sample(1/60),false);
});

test('Low economy catches queued GPU submissions with frequent long readbacks',()=>{
  const monitor=lowEconomyMonitor();
  for(let i=0;i<3;i++)monitor.sample(1/60);
  for(let i=0;i<12;i++)monitor.sample(i%3===0?.32:.016);
  assert.equal(monitor.active,true);
});
