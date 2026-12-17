// Keep procedural English names and segment IDs intact; transliterate at the display boundary.
const starts = { Ash:'애시', Elm:'엘름', Mill:'밀', Kings:'킹스', Alder:'앨더', Raven:'레이븐', Stone:'스톤', Otter:'오터', Hollin:'홀린', Brack:'브랙', Wick:'윅', Thorn:'손', Marl:'말', Fern:'펀', Gold:'골드', Harrow:'해로', Linden:'린든', Cray:'크레이', Wren:'렌', Birch:'버치' };
const ends = { ford:'퍼드', combe:'컴', bury:'베리', wick:'윅', stead:'스테드', ley:'리', brook:'브룩', mere:'미어', holt:'홀트', by:'비', dale:'데일', worth:'워스', field:'필드', gate:'게이트', moor:'무어', thorpe:'소프' };
const titles = { 'Halt':'간이역', Junction:'분기점', Road:'로드', Vale:'베일', 'St. Anne':'세인트 앤' };
export function koreanStation(name) {
  const start = Object.keys(starts).find(s => name.startsWith(s));
  if (!start) return name;
  const [end, ...titleParts] = name.slice(start.length).split(' ');
  if (!ends[end]) return name;
  const title = titles[titleParts.join(' ')];
  return starts[start] + ends[end] + (title ? ` ${title}` : '');
}
