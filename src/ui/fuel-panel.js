import { MISSION } from '../world/fuel-mission.js';
import { koreanStation } from './korean.js';

const clock = seconds => {
  const t = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const distance = metres => metres > 995 ? `${(metres / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(metres))} m`;

export function showMissionLink() {
  const link = document.createElement('a');
  link.id = 'fuel-link';
  link.href = '?mode=fuel';
  link.textContent = '기관사 미션';
  document.body.append(link);
}

export function createFuelPanel({ route, onStart, onRetry }) {
  const root = document.createElement('div');
  root.id = 'fuel-panel';
  root.innerHTML = `
    <section class="fuel-brief" aria-label="기관사 미션 상태">
      <div class="fuel-eyebrow">기관사 미션</div>
      <h1>석탄이 떨어지기 전에</h1>
      <div class="fuel-readings">
        <div>석탄 <strong data-coal></strong><meter min="0" max="100" low="20" optimum="100" aria-label="남은 석탄"></meter></div>
        <div>남은 시간 <strong data-clock></strong></div>
        <div>속도 <strong data-speed></strong></div>
      </div>
      <div class="fuel-stop" data-stop></div><small data-tip></small>
    </section>
    <div class="fuel-actions" aria-label="운전 조작">
      <button type="button" data-drive="-1">감속 <kbd>S</kbd></button>
      <button type="button" data-drive="1">가속 <kbd>W</kbd></button>
    </div>
    <section class="fuel-card" aria-labelledby="fuel-title">
      <div class="fuel-eyebrow">더 골든 라인 · 기관사 미션 · 쉬움</div>
      <h2 id="fuel-title" tabindex="-1">석탄이 떨어지기 전에</h2>
      <p data-message></p>
      <button type="button" data-primary>출발</button>
      <a href="./">자유 탑승</a>
    </section>`;
  document.body.classList.add('fuel-mode');
  document.body.append(root);
  const $ = key => root.querySelector(key);
  const card = $('.fuel-card'), brief = $('.fuel-brief'), actions = $('.fuel-actions');
  const title = $('#fuel-title'), message = $('[data-message]'), primary = $('[data-primary]');
  const coal = $('[data-coal]'), meter = $('meter'), timer = $('[data-clock]'), speed = $('[data-speed]');
  const stop = $('[data-stop]'), tip = $('[data-tip]');
  const supply = koreanStation(route.supply.name), goal = koreanStation(route.goal.name);
  let phase = 'intro', held = null;
  primary.addEventListener('click', () => phase === 'intro' ? onStart() : onRetry());
  const clear = () => { held?.classList.remove('held'); held = null; };
  for (const btn of actions.querySelectorAll('button')) {
    btn.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); clear();
      btn.setPointerCapture(e.pointerId); held = btn; held.classList.add('held');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur']) btn.addEventListener(type, clear);
    btn.addEventListener('keydown', e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault(); clear(); held = btn; held.classList.add('held');
    });
  }
  window.addEventListener('blur', clear);
  const show = (kind, header, text, button) => {
    phase = kind; clear();
    card.hidden = false; actions.hidden = true; brief.hidden = true;
    title.textContent = header; message.textContent = text; primary.textContent = button;
    primary.disabled = kind === 'resetting';
    if (kind !== 'resetting') title.focus({ preventScroll: true });
  };
  show('intro', '석탄이 떨어지기 전에', `${supply}역에서 석탄을 채운 뒤 ${goal}역까지 달리세요. 제한 시간은 9분입니다. W/S 또는 화면 버튼을 길게 눌러 속도를 바꿀 수 있어요. 역에 가까워지면 자동으로 감속하고 정차합니다. 시속 60~75km로 달리면 연료와 시간이 넉넉합니다.`, '출발');
  return {
    get throttle() { return held ? Number(held.dataset.drive) : 0; },
    start() { phase = 'drive'; clear(); card.hidden = true; brief.hidden = false; actions.hidden = false; },
    resetting() { show('resetting', '다시 출발 준비', '출발 위치로 돌아가는 중입니다.', '준비 중'); },
    failedReset() { show('lost', '다시 출발하지 못했어요', '한 번 더 시도하거나 자유 탑승으로 돌아갈 수 있어요.', '다시 도전'); },
    update(run, at, velocity) {
      if (phase !== 'drive') return;
      if (run.phase === 'won') return show('won', '도착 성공!', `${goal}역 도착. 석탄 ${Math.ceil(run.coal)}%를 남기고 ${clock(run.elapsed)} 만에 완주했어요.`, '다시 도전');
      if (run.phase === 'lost') return show('lost', '운행 종료', run.failure === 'coal'
        ? '석탄이 떨어졌어요. 가속을 멈춰도 현재 속도를 유지하니, 시속 60~75km에 이르면 버튼을 떼 보세요.'
        : '제한 시간을 넘겼어요. 정차 구간에서는 자동 감속을 믿고 주행해 보세요.', '다시 도전');
      const fill = Math.ceil(run.coal), left = route[run.phase].at - at;
      coal.textContent = `${fill}%`; meter.value = fill; timer.textContent = clock(MISSION.seconds - run.elapsed);
      speed.textContent = `${Math.round(velocity * 3.6)} km/h`;
      stop.textContent = `${run.phase === 'supply' ? '보급역' : '목표역'} · ${run.phase === 'supply' ? supply : goal} · ${distance(left)}`;
      tip.textContent = left < 0.02 && run.phase === 'supply' ? `석탄 보급 중 · ${Math.ceil(MISSION.refillSeconds - run.refill)}초`
        : left < MISSION.approach ? '역 접근 · 자동 감속 중' : run.coal < 20 ? '석탄 부족 · 속도를 줄이면 더 오래 달릴 수 있어요' : '버튼을 떼면 현재 속도를 유지해요';
    },
  };
}
