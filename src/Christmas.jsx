import { useEffect, useRef, useState } from 'react';
import { XMAS_DEFAULTS, markIntroSeen, reducedMotion, today } from './christmasUtils';

// ─── 🎄 크리스마스 에디션 (기간 한정 꾸미기) ───────────────────
// 관리자에서 켜고, 시작일~종료일 사이에만 적용됩니다. 종료일이 지나면 평소 디자인으로 자동 복귀.

// ─── ❄️ 눈 내리기 (캔버스, 가볍게) ────────────────────────────
export function Snowfall({ count = 36 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const still = reducedMotion();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0, raf = 0, last = 0;
    const resize = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    // 동그란 눈 + 육각 눈결정(일부). 흰 바탕에서도 보이도록 옅은 하늘색 테두리를 그림
    const flakes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h,
      crystal: i % 4 === 0,
      r: i % 4 === 0 ? 4.5 + Math.random() * 3.5 : 1.6 + Math.random() * 2.4,
      v: 18 + Math.random() * 30, rot: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 1.2,
      sway: Math.random() * Math.PI * 2, a: 0.6 + Math.random() * 0.4,
    }));
    const drawCrystal = (x, y, r, rot, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = `rgba(110,160,215,${a})`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k, cx = Math.cos(ang), sy = Math.sin(ang);
        ctx.moveTo(0, 0); ctx.lineTo(cx * r, sy * r);
        const bx = cx * r * 0.55, by = sy * r * 0.55, b = r * 0.32;
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang + 0.7) * b, by + Math.sin(ang + 0.7) * b);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang - 0.7) * b, by + Math.sin(ang - 0.7) * b);
      }
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.restore();
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        const x = f.x + Math.sin(f.sway) * 6;
        if (f.crystal) { drawCrystal(x, f.y, f.r, f.rot, f.a); continue; }
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.fill();
        ctx.lineWidth = 0.9; ctx.strokeStyle = `rgba(120,165,215,${f.a * 0.85})`; ctx.stroke();
      }
    };
    const step = (t) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      for (const f of flakes) {
        f.y += f.v * dt; f.sway += dt * 1.2; f.rot += f.spin * dt;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      }
      draw();
      raf = requestAnimationFrame(step);
    };
    const onVis = () => {
      cancelAnimationFrame(raf); last = 0;
      if (!document.hidden && !still) raf = requestAnimationFrame(step);
    };
    if (still) draw(); else raf = requestAnimationFrame(step);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); };
  }, [count]);
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 900 }} />;
}

// ─── 공통 SVG 조각 ────────────────────────────────────────────
const BULB_COLORS = ['#ff4d4d', '#ffd54a', '#4dd2ff', '#7dff6a', '#ff8af0'];

function Tree({ x = 0, y = 0, s = 1 }) {
  const lights = [[0, -34], [-9, -20], [8, -16], [-14, -4], [12, -1], [-4, -8], [3, -26], [-18, 10], [16, 12], [0, 6]];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-4" y="18" width="8" height="9" rx="1.5" fill="#7a4a2a" />
      <path d="M0 -44 L-14 -18 L-8 -18 L-20 2 L-12 2 L-26 20 L26 20 L12 2 L20 2 L8 -18 L14 -18 Z" fill="#1d6b3a" stroke="#0f4a26" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M-14 -18 Q0 -12 14 -18 M-20 2 Q0 9 20 2" fill="none" stroke="#ffe7a0" strokeWidth="1.3" opacity="0.8" />
      {lights.map(([lx, ly], i) => (
        <circle key={i} className="xm-twinkle" style={{ animationDelay: `${(i * 0.37) % 1.8}s` }} cx={lx} cy={ly} r="2.3" fill={BULB_COLORS[i % BULB_COLORS.length]} />
      ))}
      <path className="xm-star" d="M0 -54 L3 -47 L10 -46 L5 -41 L6.5 -34 L0 -38 L-6.5 -34 L-5 -41 L-10 -46 L-3 -47 Z" fill="#ffd54a" stroke="#fff6c2" strokeWidth="0.8" />
    </g>
  );
}

function Gift({ x, y, w = 14, color = '#e53935', ribbon = '#ffd54a' }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-w * 0.8} width={w} height={w * 0.8} rx="1.5" fill={color} />
      <rect x={-w / 2 - 1} y={-w * 0.95} width={w + 2} height={w * 0.22} rx="1" fill={color} stroke="rgba(0,0,0,0.12)" strokeWidth="0.6" />
      <rect x="-1.4" y={-w * 0.95} width="2.8" height={w * 0.95} fill={ribbon} />
      <path d={`M0 ${-w * 0.95} c-5 -5 -8 0 0 0 c5 -5 8 0 0 0`} fill="none" stroke={ribbon} strokeWidth="1.6" />
    </g>
  );
}

// 썰매 + 루돌프 (오른쪽으로 날아감)
function Sleigh() {
  return (
    <g>
      {/* 루돌프 두 마리 */}
      {[0, 22].map((dx, i) => (
        <g key={i} transform={`translate(${dx} 0)`} className="xm-gallop" style={{ animationDelay: `${i * 0.18}s` }}>
          <ellipse cx="34" cy="2" rx="8" ry="4" fill="#8d5a3b" />
          <path d="M40 -1 l5 -6 l3 1 l-3 7z" fill="#8d5a3b" />
          <path d="M45 -7 l1 -5 M46 -9 l3 -2 M44 -9 l-3 -3" stroke="#5d3a22" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M29 5 l-2 5 M32 5 l-1 5 M37 5 l1 5 M39 5 l2 5" stroke="#5d3a22" strokeWidth="1.2" strokeLinecap="round" />
          {i === 1 && <circle className="xm-twinkle" cx="49" cy="-5" r="1.8" fill="#ff3b3b" />}
        </g>
      ))}
      <path d="M8 3 L30 1 M8 5 L52 2" stroke="#d9b38c" strokeWidth="0.7" />
      {/* 썰매 */}
      <path d="M-14 -4 h20 q4 0 4 5 v3 h-26 z" fill="#c62828" stroke="#ffd54a" strokeWidth="1" />
      <path d="M-18 10 q4 3 10 3 h18 q5 0 7 -4" fill="none" stroke="#ffd54a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M-10 7 v4 M4 7 v4" stroke="#ffd54a" strokeWidth="1.2" />
      {/* 산타 */}
      <circle cx="-4" cy="-9" r="4" fill="#ffd9c2" />
      <path d="M-9 -10 q5 -10 11 -2 z" fill="#e53935" />
      <circle cx="3" cy="-8" r="1.5" fill="#fff" />
      <path d="M-8 -7 q4 6 8 0" fill="#fff" />
      <rect x="-12" y="-6" width="9" height="6" rx="2" fill="#a1887f" />
    </g>
  );
}

// ─── 🎬 배너 크리스마스 장면 (코드로 그린 반복 애니메이션) ──────
// 밤하늘·반짝이는 별·달 → 썰매가 날아가고, 전구 줄이 깜빡이고, 트리가 반짝임
export function XmasBannerScene() {
  const stars = [[24, 14], [70, 30], [118, 10], [165, 26], [212, 12], [250, 36], [300, 16], [338, 30], [96, 48], [190, 46]];
  const garland = Array.from({ length: 15 }, (_, i) => i);
  return (
    <svg className="xm-scene" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <defs>
        <linearGradient id="xmSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1b3d" />
          <stop offset="0.65" stopColor="#1c3463" />
          <stop offset="1" stopColor="#2b4a7a" />
        </linearGradient>
        <radialGradient id="xmMoon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.6" stopColor="#fff8dc" />
          <stop offset="1" stopColor="rgba(255,248,220,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="130" fill="url(#xmSky)" />
      <circle cx="240" cy="28" r="18" fill="url(#xmMoon)" opacity="0.9" />
      <circle cx="240" cy="28" r="10" fill="#fff6d0" />
      {stars.map(([x, y], i) => (
        <circle key={i} className="xm-twinkle" style={{ animationDelay: `${(i * 0.53) % 2.4}s` }} cx={x} cy={y} r={i % 3 ? 1 : 1.6} fill="#fff" />
      ))}
      {/* 날아가는 썰매 */}
      <g className="xm-fly"><g transform="scale(0.8)"><Sleigh /></g></g>
      {/* 눈 덮인 언덕 */}
      <path d="M0 112 Q60 96 130 108 T260 104 T360 110 V130 H0 Z" fill="#e9f1fb" />
      <path d="M0 120 Q90 108 180 118 T360 116 V130 H0 Z" fill="#ffffff" />
      {/* 왼쪽 아래 작은 트리들 (글자와 겹치지 않게 낮게) */}
      <Tree x={16} y={104} s={0.36} />
      <Tree x={38} y={110} s={0.28} />
      {/* 머그 아래 선물 */}
      <Gift x={276} y={120} w={11} color="#e53935" />
      <Gift x={346} y={121} w={10} color="#1e88e5" ribbon="#fff" />
      {/* 위쪽 전구 줄 */}
      <path d="M0 4 Q12 12 24 4 T48 4 T72 4 T96 4 T120 4 T144 4 T168 4 T192 4 T216 4 T240 4 T264 4 T288 4 T312 4 T336 4 T360 4" fill="none" stroke="#2e3b2e" strokeWidth="1.2" />
      {garland.map(i => (
        <g key={i} transform={`translate(${12 + i * 24} 9)`}>
          <rect x="-1.6" y="-2" width="3.2" height="2.4" fill="#555" />
          <ellipse className="xm-bulb" style={{ animationDelay: `${(i % 3) * 0.5}s` }} cx="0" cy="3" rx="2.6" ry="3.6" fill={BULB_COLORS[i % BULB_COLORS.length]} />
        </g>
      ))}
    </svg>
  );
}

// ─── 화면 맨 위 전구 줄 (모든 손님 화면) ─────────────────────────
export function XmasGarland() {
  const n = 20;
  const d = 'M0 2 ' + Array.from({ length: n }, (_, i) => `Q${i * 24 + 12} 12 ${(i + 1) * 24} 2`).join(' ');
  return (
    <svg className="xm-scene" viewBox="0 0 480 20" preserveAspectRatio="xMidYMin slice" aria-hidden="true"
      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 20, pointerEvents: 'none', zIndex: 60 }}>
      <path d={d} fill="none" stroke="#2f4a35" strokeWidth="1.3" />
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * 24 + 12} 7)`}>
          <rect x="-1.6" y="-1.5" width="3.2" height="2.4" fill="#4a4a4a" />
          <ellipse className="xm-bulb" style={{ animationDelay: `${(i % 3) * 0.5}s` }} cx="0" cy="3.4" rx="2.6" ry="3.6" fill={BULB_COLORS[i % BULB_COLORS.length]} />
        </g>
      ))}
    </svg>
  );
}

function House({ x, y, s = 1, wall = '#b5523b', roof = '#fff' }) {
  return (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-16" y="-20" width="32" height="20" fill={wall} />
    <path d="M-20 -19 L0 -36 L20 -19 Z" fill={roof} stroke="#dbe6f2" strokeWidth="1" />
    <rect className="xm-window" x="-10" y="-14" width="7" height="7" fill="#ffd54a" />
    <rect className="xm-window" style={{ animationDelay: '1.4s' }} x="3" y="-14" width="7" height="7" fill="#ffd54a" />
    <rect x="8" y="-36" width="5" height="10" fill="#6d4c41" />
  </g>
);
}

// ─── 홈 화면 아래 눈 덮인 마을 (빈 공간 채우기) ────────────────────
export function XmasVillage() {
  return (
    <svg className="xm-scene" viewBox="0 0 480 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 190, pointerEvents: 'none', zIndex: 0 }}>
      <path d="M0 120 Q80 92 170 112 T340 104 T480 112 V190 H0 Z" fill="#d7e6f6" />
      <Tree x={60} y={112} s={0.55} />
      <House x={130} y={128} s={1} />
      <Tree x={205} y={118} s={0.42} />
      <House x={300} y={126} s={0.9} wall="#3f6f9a" />
      <Tree x={420} y={112} s={0.6} />
      <path d="M0 150 Q120 128 240 146 T480 140 V190 H0 Z" fill="#f4f8fd" />
      {/* 눈사람 */}
      <g transform="translate(372 150)">
        <circle cx="0" cy="0" r="13" fill="#fff" stroke="#d3e1f0" />
        <circle cx="0" cy="-18" r="9" fill="#fff" stroke="#d3e1f0" />
        <rect x="-7" y="-31" width="14" height="4" fill="#333" /><rect x="-4.5" y="-41" width="9" height="11" fill="#333" />
        <circle cx="-3" cy="-20" r="1.2" fill="#333" /><circle cx="3" cy="-20" r="1.2" fill="#333" />
        <path d="M0 -17 l6 1.5 l-6 1.5z" fill="#ff8a3d" />
        <path d="M-8 -11 q8 4 16 0" stroke="#c62828" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M-12 -2 l-10 -8 M12 -2 l10 -8" stroke="#6d4c41" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <Gift x={95} y={168} w={14} color="#e53935" />
      <Gift x={112} y={170} w={11} color="#1e88e5" ribbon="#fff" />
      <Gift x={250} y={170} w={12} color="#2e7d32" />
    </svg>
  );
}

// 배너 오른쪽: 산타 모자 쓴 핫초코 머그
export function XmasMug({ size = 70 }) {
  return (
    <div style={{ flexShrink: 0, marginLeft: 8, lineHeight: 0 }}>
      <svg className="dk-icon" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        {[24, 31, 38].map((x, i) => (
          <path key={x} className="dk-steam" style={{ animationDelay: `${i * 0.7}s` }} d={`M${x} 26c-3-3 3-5 0-8s3-5 0-8`} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        ))}
        <path d="M45 36h4a6 6 0 0 1 0 12h-4" fill="none" stroke="#fff" strokeWidth="3.4" />
        <path d="M13 30h32v18a9 9 0 0 1-9 9H22a9 9 0 0 1-9-9z" fill="#c62828" />
        <path d="M13 38h32M13 44h32" stroke="#fff" strokeWidth="1.6" strokeDasharray="3 3" opacity="0.8" />
        <ellipse cx="29" cy="30.5" rx="16" ry="3.6" fill="#6b3a22" stroke="#fff" strokeWidth="1.6" />
        <circle cx="24" cy="30" r="2.2" fill="#fff" /><circle cx="31" cy="29.5" r="2" fill="#ffe0ec" /><circle cx="36" cy="30.5" r="1.8" fill="#fff" />
        <g className="dk-tilt">
          <path d="M9 32 q4 -18 22 -24 q8 4 6 14" fill="#e53935" />
          <circle cx="37" cy="23" r="3.4" fill="#fff" />
          <path d="M7 31 L33 27 L33 33 L7 37 Z" fill="#fff" strokeLinejoin="round" stroke="#fff" strokeWidth="2" />
        </g>
        <ellipse cx="29" cy="60" rx="20" ry="2.4" fill="rgba(255,255,255,0.75)" />
      </svg>
    </div>
  );
}

// ─── 🎁 오프닝 애니메이션 (하루 한 번, 탭하면 넘어감) ─────────────
export function XmasIntro({ onDone, schoolName = 'Cafe Daun' }) {
  const [closing, setClosing] = useState(false);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return; done.current = true;
    markIntroSeen(); setClosing(true);
    setTimeout(onDone, 450);
  };
  useEffect(() => { const t = setTimeout(finish, 4200); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div onClick={finish} role="button" aria-label="오프닝 닫기" className={closing ? 'xm-intro xm-intro-out' : 'xm-intro'}
      style={{ position: 'absolute', inset: 0, zIndex: 1200, background: 'radial-gradient(circle at 50% 35%, #24407a 0%, #0d1b3d 70%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden' }}>
      <Snowfall count={50} />
      <svg viewBox="0 0 200 200" width="210" height="210" aria-hidden="true" style={{ overflow: 'visible', position: 'relative', zIndex: 901 }}>
        {/* 빛 */}
        <defs><radialGradient id="xmGlow"><stop offset="0" stopColor="rgba(255,225,120,0.75)" /><stop offset="1" stopColor="rgba(255,225,120,0)" /></radialGradient></defs>
        <circle className="xm-glow" cx="100" cy="95" r="85" fill="url(#xmGlow)" />
        {/* 튀어나오는 별·하트 */}
        {[[-60, -70, '#ffd54a'], [55, -80, '#ff8af0'], [-30, -100, '#4dd2ff'], [35, -105, '#7dff6a'], [0, -120, '#fff']].map(([dx, dy, c], i) => (
          <g key={i} className="xm-pop" style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${1.25 + i * 0.08}s` }}>
            <path transform="translate(100 120) scale(0.9)" d="M0 -9 L2.6 -3 L9 -2.6 L4 1.6 L5.6 8 L0 4.6 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -3 Z" fill={c} />
          </g>
        ))}
        {/* 트리가 상자에서 올라옴 */}
        <g className="xm-rise"><Tree x={100} y={92} s={1.35} /></g>
        {/* 선물 상자 */}
        <g className="xm-box-shake">
          <rect x="62" y="120" width="76" height="56" rx="4" fill="#c62828" />
          <rect x="94" y="120" width="12" height="56" fill="#ffd54a" />
          <rect x="62" y="142" width="76" height="10" fill="#ffd54a" opacity="0.9" />
        </g>
        <g className="xm-lid">
          <rect x="56" y="106" width="88" height="16" rx="3" fill="#e53935" />
          <rect x="94" y="106" width="12" height="16" fill="#ffe57a" />
          <path d="M100 106 c-16 -18 -30 -4 0 0 c16 -18 30 -4 0 0" fill="none" stroke="#ffe57a" strokeWidth="5" strokeLinecap="round" />
        </g>
      </svg>
      <div className="xm-title" style={{ position: 'relative', zIndex: 901, textAlign: 'center', color: '#fff', marginTop: 6 }}>
        <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 1, textShadow: '0 2px 12px rgba(255,213,74,0.6)' }}>Merry Christmas</div>
        <div style={{ fontSize: 14, marginTop: 6, opacity: 0.9 }}>{schoolName} · 크리스마스 에디션 🎄</div>
      </div>
      <div style={{ position: 'absolute', bottom: 28, zIndex: 901, fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>화면을 누르면 시작해요</div>
    </div>
  );
}

// ─── 🎁 주문 완료 화면 장식: 빨간 선물 상자가 흔들리다 열리고, 트리가 솟아오르며 별이 터짐 ───
export function XmasSuccessArt() {
  return (
    <svg viewBox="0 0 200 200" width="190" height="190" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs><radialGradient id="xmGlow2"><stop offset="0" stopColor="rgba(255,225,120,0.8)" /><stop offset="1" stopColor="rgba(255,225,120,0)" /></radialGradient></defs>
      <circle className="xm-glow" style={{ animationDelay: '0.7s' }} cx="100" cy="95" r="88" fill="url(#xmGlow2)" />
      {[[-62, -66, '#ffd54a'], [58, -76, '#ff8af0'], [-30, -98, '#4dd2ff'], [34, -102, '#7dff6a'], [0, -118, '#fff'], [72, -30, '#ffd54a'], [-74, -26, '#fff']].map(([dx, dy, c], i) => (
        <g key={i} className="xm-pop" style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${0.75 + i * 0.07}s` }}>
          <path transform="translate(100 120) scale(0.9)" d="M0 -9 L2.6 -3 L9 -2.6 L4 1.6 L5.6 8 L0 4.6 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -3 Z" fill={c} />
        </g>
      ))}
      <g className="xm-rise" style={{ animationDelay: '0.8s' }}><Tree x={100} y={92} s={1.35} /></g>
      <g className="xm-box-shake" style={{ animationDelay: '0s' }}>
        <rect x="62" y="120" width="76" height="56" rx="4" fill="#c62828" />
        <rect x="94" y="120" width="12" height="56" fill="#ffd54a" />
        <rect x="62" y="142" width="76" height="10" fill="#ffd54a" opacity="0.9" />
      </g>
      <g className="xm-lid" style={{ animationDelay: '0.6s' }}>
        <rect x="56" y="106" width="88" height="16" rx="3" fill="#e53935" />
        <rect x="94" y="106" width="12" height="16" fill="#ffe57a" />
        <path d="M100 106 c-16 -18 -30 -4 0 0 c16 -18 30 -4 0 0" fill="none" stroke="#ffe57a" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// ─── 관리자 설정 섹션 ─────────────────────────────────────────
export function XmasSettings({ form, setForm, themeColor, Toggle, inputStyle }) {
  const on = !!form.xmasEnabled;
  const up = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const status = (() => {
    if (!on) return { text: '꺼져 있어요', color: '#888' };
    const t = today();
    if (form.xmasStart && t < form.xmasStart) return { text: `${form.xmasStart}부터 적용돼요`, color: '#e65100' };
    if (form.xmasEnd && t > form.xmasEnd) return { text: '기간이 끝나 평소 디자인으로 돌아갔어요', color: '#888' };
    return { text: `지금 적용 중${form.xmasEnd ? ` (${form.xmasEnd}까지)` : ''}`, color: '#2e7d32' };
  })();
  const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', fontSize: 13, color: '#333' };
  const label = { fontSize: 12, fontWeight: 600, color: '#555', margin: '10px 0 4px' };
  return (
    <div>
      <div style={row}><span style={{ fontWeight: 700 }}>크리스마스 에디션 사용</span><Toggle on={on} color={themeColor} onChange={() => up('xmasEnabled', !on)} /></div>
      <div style={{ fontSize: 12, fontWeight: 700, color: status.color, marginBottom: 6 }}>● {status.text}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}><div style={label}>시작일</div><input type="date" value={form.xmasStart || ''} onChange={e => up('xmasStart', e.target.value)} style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', minWidth: 0 }} /></div>
        <div style={{ flex: 1, minWidth: 0 }}><div style={label}>종료일 (이날까지)</div><input type="date" value={form.xmasEnd || ''} onChange={e => up('xmasEnd', e.target.value)} style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', minWidth: 0 }} /></div>
      </div>
      <div style={label}>배너 제목 (기간 중)</div>
      <input value={form.xmasHeadline ?? ''} onChange={e => up('xmasHeadline', e.target.value)} placeholder={XMAS_DEFAULTS.xmasHeadline} style={inputStyle} />
      <div style={label}>배너 설명 (기간 중)</div>
      <input value={form.xmasSubtext ?? ''} onChange={e => up('xmasSubtext', e.target.value)} placeholder={XMAS_DEFAULTS.xmasSubtext} style={inputStyle} />
      <div style={{ ...row, marginTop: 6 }}><span>🎨 앱 색을 크리스마스 색(빨강·초록)으로</span><Toggle on={form.xmasTheme !== false} color={themeColor} onChange={() => up('xmasTheme', form.xmasTheme === false)} /></div>
      <div style={row}><span>❄️ 화면에 눈 내리기</span><Toggle on={form.xmasSnow !== false} color={themeColor} onChange={() => up('xmasSnow', form.xmasSnow === false)} /></div>
      <div style={row}><span>🎁 오프닝 애니메이션 (기기마다 하루 한 번)</span><Toggle on={form.xmasIntro !== false} color={themeColor} onChange={() => up('xmasIntro', form.xmasIntro === false)} /></div>
      <div style={label}>배너 미리보기</div>
      <div style={{ borderRadius: 14, overflow: 'hidden', position: 'relative', minHeight: 100 }}>
        <XmasBannerScene />
        <div style={{ position: 'relative', zIndex: 1, padding: '16px 18px', color: '#fff', display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: 1, textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{form.xmasHeadline || XMAS_DEFAULTS.xmasHeadline}</div>
            <div style={{ fontSize: 11, marginTop: 4, opacity: 0.9 }}>{form.xmasSubtext || XMAS_DEFAULTS.xmasSubtext}</div>
          </div>
          <XmasMug size={50} />
        </div>
      </div>
      <div style={{ fontSize: 11, color: '#888', marginTop: 8, lineHeight: 1.6 }}>손님은 홈 화면의 ❄️ 버튼으로 자기 기기에서만 눈을 끌 수 있어요. 종료일이 지나면 자동으로 평소 디자인으로 돌아갑니다.</div>
    </div>
  );
}
