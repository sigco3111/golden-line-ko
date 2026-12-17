// Routing and mission rules have no renderer or DOM dependency.
export const MISSION = Object.freeze({ seconds: 540, startingFuel: 43, startDistance: 1400, refillSeconds: 4, cruise: 18, approach: 165 });
export const freshRun = () => ({ phase: 'supply', elapsed: 0, coal: MISSION.startingFuel, refill: 0, failure: '' });

export function makeRoute({ layout, terrain, track }, originZ) {
  const first = layout.nextOfType('town', originZ);
  const next = layout.nextOfType('town', first.zc + 1);
  const station = seg => {
    const plan = terrain.features(seg).plan;
    return { name: plan.name, at: track.sOfZ(plan.station.zc) };
  };
  const supply = station(first), goal = station(next);
  return { supply, goal, start: supply.at - MISSION.startDistance };
}

// Boundary safety: the train cannot overshoot either station. Overusing the throttle still burns extra coal.
export function moveTrain(run, route, { position, speed, throttle, dt, maxSpeed }) {
  if (run.phase === 'won' || run.phase === 'lost') return { position, speed: 0 };
  const stop = route[run.phase].at;
  const distance = Math.max(0, stop - position);
  const cap = distance < MISSION.approach ? Math.sqrt(2 * 1.15 * distance) : maxSpeed;
  const wanted = Math.max(0, Math.min(maxSpeed, speed + throttle * 4.5 * dt));
  let nextSpeed = Math.min(wanted, cap);
  let nextPosition = Math.min(stop, position + nextSpeed * dt);
  if (distance < 0.65 && wanted > 0.05) { nextPosition = stop; nextSpeed = 0; }
  const docked = stop - nextPosition < 0.015;
  if (docked) nextSpeed = 0;
  run.elapsed += dt;
  if (run.elapsed >= MISSION.seconds) {
    run.phase = 'lost'; run.failure = 'time';
  } else if (docked) {
    if (run.phase === 'goal') run.phase = 'won';
    else if ((run.refill += dt) >= MISSION.refillSeconds) {
      run.coal = 100; run.phase = 'goal';
    }
  } else {
    // Fuel usage grows with speed squared per second. At 65 km/h the second leg takes roughly 42% coal.
    const rolling = nextSpeed > 0.01 ? 0.037 + 0.00040 * nextSpeed ** 2 : 0;
    const firing = throttle > 0 ? 0.24 : 0;
    run.coal = Math.max(0, run.coal - dt * (rolling + firing));
    if (run.coal <= 0) { run.phase = 'lost'; run.failure = 'coal'; }
  }
  return { position: nextPosition, speed: run.phase === 'lost' ? 0 : nextSpeed };
}
