import test from 'node:test';
import assert from 'node:assert/strict';
import { freshRun, makeRoute, moveTrain, MISSION } from '../src/world/fuel-mission.js';
import { createWorld } from '../src/world/world.js';
import { START_Z } from '../src/world/config.js';
import { koreanStation } from '../src/ui/korean.js';

const route = makeRoute(createWorld(), START_Z);
const simulate = (policy, run = freshRun()) => {
  let position = route.start, speed = 0, everRefilled = false;
  for (let i = 0; i <= MISSION.seconds * 20 + 10; i++) {
    ({position, speed} = moveTrain(run, route, {position, speed, throttle:policy(speed,run), dt:0.05, maxSpeed:36}));
    if (run.phase === 'goal' && !everRefilled) { assert.equal(run.coal,100); everRefilled = true; }
    if (run.phase === 'won' || run.phase === 'lost') break;
  }
  return {run,position,speed,everRefilled};
};
test('the correct first two stations, positive leg, stable name transliteration', () => {
  assert.equal(route.supply.at - route.start, 1400);
  assert.ok(route.goal.at > route.supply.at);
  assert.equal(koreanStation(route.supply.name), '손컴');
  assert.equal(koreanStation(route.goal.name), '해로베리 분기점');
});
test('easy settings allow a normal 65 km/h cruise to refill and arrive with margin', () => {
  const {run,position,speed,everRefilled} = simulate(v=>v<18 ? 1 : v>18.3 ? -1 : 0);
  assert.equal(run.phase,'won'); assert.equal(position,route.goal.at); assert.equal(speed,0);
  assert.ok(everRefilled); assert.ok(run.coal>=40); assert.ok(run.elapsed < MISSION.seconds - 120);
  console.log(`cruise finished at ${Math.round(run.elapsed)} s with ${Math.round(run.coal)}% coal`);
});
test('holding acceleration indefinitely consumes coal and fails', () => {
  const {run,speed} = simulate(()=>1);
  assert.equal(run.phase,'lost'); assert.equal(run.failure,'coal'); assert.equal(speed,0);
});
test('remaining stopped consumes no coal, but exceeds the deadline', () => {
  const {run,position} = simulate(()=>0);
  assert.equal(run.failure,'time'); assert.equal(run.coal,MISSION.startingFuel); assert.equal(position,route.start);
});
test('retry state is a clean mission independent of the previous run', () => {
  const old = simulate(()=>1).run;
  const clean = freshRun();
  assert.notEqual(old,clean); assert.deepEqual(clean,{phase:'supply',elapsed:0,coal:43,refill:0,failure:''});
});
