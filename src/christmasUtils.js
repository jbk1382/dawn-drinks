import { useState } from 'react';

// 🎄 크리스마스 에디션: 설정 기본값·기간 계산·기기별 선택 기억
export const XMAS_DEFAULTS = {
  xmasEnabled: false,
  xmasStart: '',          // 'YYYY-MM-DD' (비우면 바로 시작)
  xmasEnd: '',            // 'YYYY-MM-DD' (비우면 끝 없음)
  xmasTheme: true,        // 앱 색을 크리스마스 색으로
  xmasSnow: true,         // 화면에 눈 내리기
  xmasIntro: true,        // 하루 한 번 오프닝 애니메이션
  xmasHeadline: '메리 크리스마스 🎄',
  xmasSubtext: '크리스마스 한정 에디션 · 따뜻한 음료로 겨울을 녹여요',
};

export const XMAS_THEME = { P: '#b3202a', light: '#fff4f2', grad: '#1f7a45' };

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function xmasActive(s) {
  if (!s?.xmasEnabled) return false;
  const t = today();
  if (s.xmasStart && t < s.xmasStart) return false;
  if (s.xmasEnd && t > s.xmasEnd) return false;
  return true;
}

// 종료일까지 남은 날 (오늘이 종료일이면 0)
export function xmasDaysLeft(s) {
  if (!s?.xmasEnd) return null;
  const a = new Date(today() + 'T00:00:00'), b = new Date(s.xmasEnd + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

export function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// ─── 손님 기기별 '눈 끄기' 선택 기억 ──────────────────────────
const SNOW_KEY = 'daun_xmas_snow_off';
export function useSnowPref() {
  const [off, setOff] = useState(() => { try { return localStorage.getItem(SNOW_KEY) === '1'; } catch { return false; } });
  const toggle = () => setOff(v => { const n = !v; try { localStorage.setItem(SNOW_KEY, n ? '1' : '0'); } catch { /* 저장 불가 시 무시 */ } return n; });
  return [off, toggle];
}

const INTRO_KEY = 'daun_xmas_intro_seen';
export function shouldShowXmasIntro() {
  try { return localStorage.getItem(INTRO_KEY) !== today(); } catch { return false; }
}
export function markIntroSeen() { try { localStorage.setItem(INTRO_KEY, today()); } catch { /* 무시 */ } }

