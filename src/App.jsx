import { useState, useEffect, useRef } from "react";
import { db } from './firebase';
import { doc, getDoc, setDoc, deleteDoc, collection, addDoc, getDocs, query, where, runTransaction, onSnapshot } from 'firebase/firestore';
import React from 'react';

import { BannerFx, BannerFxSettings } from './BannerFx';
import { BannerDrink, BannerDrinkPicker } from './BannerDrink';
import { Snowfall, XmasGarland, XmasVillage, XmasBannerScene, XmasMug, XmasIntro, XmasSuccessArt, XmasSettings } from './Christmas';
import { XMAS_DEFAULTS, XMAS_THEME, xmasActive, useSnowPref, shouldShowXmasIntro } from './christmasUtils';

let P = "#1a7a4a";
let PLIGHT = "#f0faf4";
let PGRAD = "#2ea76a"; // 전역 테마 색상들
// ─── Error Boundary ────────────────────────────────────────
class ErrorBoundary extends React.Component {
  constructor(props){super(props);this.state={hasError:false,error:null};}
  static getDerivedStateFromError(e){return {hasError:true,error:e};}
  componentDidCatch(e,i){console.error('Error:',e,i);}
  render(){
    if(this.state.hasError) return(
      <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:24,gap:16}}>
        <div style={{fontSize:36}}>⚠️</div>
        <div style={{fontSize:15,fontWeight:700,color:'#333'}}>오류가 발생했습니다</div>
        <div style={{fontSize:11,color:'#888',textAlign:'center'}}>{this.state.error?.message}</div>
        <button onClick={()=>this.setState({hasError:false,error:null})} style={{padding:'10px 24px',border:'none',borderRadius:20,background:'#1a7a4a',color:'#fff',fontSize:14,fontWeight:700,cursor:'pointer'}}>돌아가기</button>
      </div>
    );
    return this.props.children;
  }
}
const THEME_PRESETS = [
  {id:'green',   name:'에메랄드 🌿', P:'#1a7a4a', light:'#f0faf4', grad:'#2ea76a'},
  {id:'blue',    name:'오션 🌊',     P:'#1565c0', light:'#e3f2fd', grad:'#1976d2'},
  {id:'pink',    name:'블로썸 🌸',   P:'#c2185b', light:'#fce4ec', grad:'#e91e8c'},
  {id:'orange',  name:'선셋 🌅',     P:'#e65100', light:'#fff3e0', grad:'#fb8c00'},
  {id:'purple',  name:'라벤더 💜',   P:'#6a1b9a', light:'#f3e5f5', grad:'#8e24aa'},
  {id:'teal',    name:'민트 🫧',     P:'#00695c', light:'#e0f2f1', grad:'#00897b'},
  {id:'red',     name:'로즈 🌹',     P:'#b71c1c', light:'#ffebee', grad:'#c62828'},
  {id:'brown',   name:'초콜릿 🍫',   P:'#4e342e', light:'#efebe9', grad:'#6d4c41'},
  {id:'indigo',  name:'인디고 ✨',   P:'#283593', light:'#e8eaf6', grad:'#3949ab'},
  {id:'gold',    name:'골드 ⭐',     P:'#f57f17', light:'#fffde7', grad:'#fbc02d'},
  {id:'darkgreen',name:'포레스트 🌲', P:'#1b5e20', light:'#e8f5e9', grad:'#2e7d32'},
  {id:'navy',    name:'네이비 ⚓',   P:'#0d47a1', light:'#e3f2fd', grad:'#1565c0'},
];
const FONT_OPTIONS = [
  {id:'noto',   name:'기본체',     value:"'Noto Sans KR',sans-serif"},
  {id:'gothic', name:'나눔고딕',   value:"'Nanum Gothic',sans-serif"},
  {id:'myeong', name:'나눔명조',   value:"'Nanum Myeongjo',serif"},
  {id:'black',  name:'검은고딕',   value:"'Black Han Sans',sans-serif"},
  {id:'jua',    name:'주아체',     value:"'Jua',sans-serif"},
  {id:'gaegu',  name:'개구체',     value:"'Gaegu',cursive"},
];
// P is set dynamically per component via getTheme()
// ─── 효과음 ────────────────────────────────────────────────
function playCartSound() {
  try {
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    ctx.resume().then(() => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime+0.12);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime+0.4);
      setTimeout(()=>ctx.close(), 600);
    });
  } catch {}
}
function playOrderSound() {
  try {
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    ctx.resume().then(() => {
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq,i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + i*0.18;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.3, t+0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t+0.4);
        osc.start(t); osc.stop(t+0.4);
      });
      setTimeout(()=>ctx.close(), 1500);
    });
  } catch {}
}

function getTheme(settings) {
  return THEME_PRESETS.find(t=>t.id===(settings?.themeId||'green')) || THEME_PRESETS[0];
}
const fmt = (n) => n.toLocaleString("ko-KR") + "원";
const WDAY = ['일','월','화','수','목','금','토'];
const WDAY_FULL = ['일요일','월요일','화요일','수요일','목요일','금요일','토요일'];

// ─── Storage ─────────────────────────────────────────────────
function getStoredUser() { try { return localStorage.getItem('hb_user'); } catch { return null; } }
function setStoredUser(n) { try { localStorage.setItem('hb_user', n); } catch {} }
function getQuizPassed() { try { return sessionStorage.getItem('hb_quiz_passed') === '1'; } catch { return false; } }
function setQuizPassedStore() { try { sessionStorage.setItem('hb_quiz_passed','1'); } catch {} }
// 장애이해 미션: 이벤트(미션 ID)마다 기기당 한 번
const missionKey = id => `daun_mission_${id}`;
function getMissionDone(id) { try { return localStorage.getItem(missionKey(id)) === '1'; } catch { return false; } }
function setMissionDone(id) { try { localStorage.setItem(missionKey(id),'1'); } catch { /* 저장 불가(사생활 모드 등) 시 무시 */ } }
const LEGACY_MISSION_URL = "/missions/vision/index.html"; // 예전 게임 (이 저장소 안)
// 미션 게임 주소: 같은 사이트 안(/missions/...)이든 다른 사이트(https://...vercel.app)든 됩니다.
// 게임이 완료 신호를 이 앱으로 보낼 수 있도록 from=앱주소 를 붙여 엽니다.
function missionSrc(url, missionId) {
  const base = url || '/missions/vision/index.html';
  return `${base}${base.includes('?') ? '&' : '?'}mission=${encodeURIComponent(missionId)}&from=${encodeURIComponent(window.location.origin)}`;
}
function missionOrigin(url) {
  try { return new URL(url || '/', window.location.href).origin; } catch { return window.location.origin; }
}

// ─── 장애이해 미션 쿠폰 (학생마다 겹치지 않게 순서대로) ─────────────
// Firestore 'missionCoupons/{미션ID}' = { codes:[...], next:0, issued:[{code,userName,at}] }
// 보너스 쿠폰('coupons' 컬렉션)과는 따로 관리합니다. 번호 목록은 코드에 두지 않고 관리자 화면에서 등록합니다.
const missionCouponKey = id => `daun_mission_coupon_${id}`;
// 미션 쿠폰 = 1회용 보너스 쿠폰. 종류는 관리자 설정(missionCouponType)을 따름
//  'all'  : 운영시간·휴무일·한도 모두 풀어 줌 (기본값)
//  'limit': 하루·월 한도만 풀어 줌
let missionCouponType = 'all';
function setMissionCouponType(t) { missionCouponType = t === 'limit' ? 'limit' : 'all'; }
function missionBonusCoupon(missionId, at) {
  return { active: true, maxUses: 1, usedCount: 0, type: missionCouponType, createdAt: at, source: 'mission', missionId };
}
// 이번 접속에서 확인한 쿠폰은 기억해 두고 바로 적용 (서버 왕복 없이)
const couponCache = new Map();
// 이 기기에 저장된 미션 쿠폰: { round, code }  (예전 형식: 코드 문자열)
function readSavedMissionCoupon(missionId) {
  try {
    const raw = localStorage.getItem(missionCouponKey(missionId)); if (!raw) return null;
    if (raw.startsWith('{')) return JSON.parse(raw);
    return { round: null, code: raw };
  } catch { return null; }
}
function getSavedMissionCoupon(missionId) {
  const s = missionId && readSavedMissionCoupon(missionId);
  if (!s) return null;
  try { if (localStorage.getItem('daun_coupon_used_' + s.code) === '1') return null; } catch { /* 무시 */ }
  return s.code;
}
function markCouponUsed(code) {
  couponCache.delete(code);
  try { localStorage.setItem('daun_coupon_used_' + code, '1'); } catch { /* 무시 */ }
}
// 보너스 쿠폰 목록에 없는 번호가 '이미 발급된 미션 쿠폰'이면 그 자리에서 보너스 쿠폰으로 등록 (이 기능 전에 발급된 번호용)
async function adoptIssuedMissionCoupon(code) {
  try {
    const snap = await getDocs(collection(db, 'missionCoupons'));
    for (const d of snap.docs) {
      const hit = (d.data().issued || []).find(r => r.code === code);
      if (hit) { await setDoc(doc(db, 'coupons', code), missionBonusCoupon(d.id, hit.at || new Date().toISOString())); return true; }
    }
  } catch (e) { console.error('미션 쿠폰 확인 실패', e); }
  return false;
}
// 같은 기기에서 동시에 두 번 요청돼도(게임의 쿠폰 요청 + 완료 신호 등) 한 장만 발급되게 묶음
const missionIssuing = new Map();
function issueMissionCoupon(missionId, userName) {
  if (!missionIssuing.has(missionId)) missionIssuing.set(missionId, issueMissionCouponOnce(missionId, userName).finally(() => missionIssuing.delete(missionId)));
  return missionIssuing.get(missionId);
}
// 주문 직전에 이 기기의 미션 쿠폰을 준비: 이미 쓴 쿠폰이 있으면 새로 주지 않음(1인 1개), 없으면 순서대로 발급
async function ensureMissionCoupon(missionId, userName) {
  const saved = readSavedMissionCoupon(missionId);
  if (saved) {
    let used = false; try { used = localStorage.getItem('daun_coupon_used_' + saved.code) === '1'; } catch { /* 무시 */ }
    if (used) {
      // 같은 회차에서 이미 쓴 경우만 막음 (관리자가 '쿠폰 발급 초기화'를 했다면 새 회차라 다시 받을 수 있음)
      try { const p = (await getDoc(doc(db, 'missionCoupons', missionId))).data(); if ((p?.round || null) === (saved.round || null)) return { used: true }; }
      catch { return { used: true }; }
    }
  }
  return issueMissionCoupon(missionId, userName);
}
async function issueMissionCouponOnce(missionId, userName) {
  const saved = readSavedMissionCoupon(missionId);
  const ref = doc(db, 'missionCoupons', missionId);
  let round = null;
  try {
    const code = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('NO_POOL');
      const d = snap.data(), codes = d.codes || [], next = d.next || 0;
      round = d.round || null;
      if (saved && (saved.round || null) === round && (d.issued || []).some(r => r.code === saved.code)) return saved.code;
      if (next >= codes.length) throw new Error('EMPTY');
      const now = new Date().toISOString();
      tx.update(ref, { next: next + 1, issued: [...(d.issued || []), { code: codes[next], userName: userName || '', at: now }] });
      // 주문창의 '보너스 쿠폰' 칸에서 바로 쓸 수 있게 1회용 보너스 쿠폰으로도 등록
      tx.set(doc(db, 'coupons', codes[next]), missionBonusCoupon(missionId, now));
      return codes[next];
    });
    try { localStorage.setItem(missionCouponKey(missionId), JSON.stringify({ round, code })); } catch { /* 무시 */ }
    couponCache.set(code, { ok: true, code, type: missionCouponType });
    return { code };
  } catch (e) {
    if (e.message === 'NO_POOL') return { error: '쿠폰 목록이 아직 등록되지 않았어요.' };
    if (e.message === 'EMPTY') return { error: '준비된 쿠폰이 모두 발급됐어요.' };
    console.error('미션 쿠폰 발급 실패', e);
    return { error: '쿠폰 발급 중 오류가 났어요.' };
  }
}
async function getMissionCouponPool(missionId) {
  const snap = await getDoc(doc(db, 'missionCoupons', missionId));
  return snap.exists() ? snap.data() : null;
}
async function saveMissionCouponPool(missionId, codes) {
  const now = new Date().toISOString();
  await setDoc(doc(db, 'missionCoupons', missionId), { codes, next: 0, issued: [], round: now, updatedAt: now });
}
// 쿠폰 발급 초기화: 발급 기록을 비우고 처음 번호부터 다시 나눠 줌. 이미 나간 번호는 보너스 쿠폰에서도 지움.
async function resetMissionCouponPool(missionId) {
  const ref = doc(db, 'missionCoupons', missionId);
  const snap = await getDoc(ref); if (!snap.exists()) return 0;
  const issued = snap.data().issued || [];
  await Promise.all(issued.map(r => deleteDoc(doc(db, 'coupons', r.code)).catch(() => {})));
  issued.forEach(r => couponCache.delete(r.code));
  const now = new Date().toISOString();
  await setDoc(ref, { next: 0, issued: [], round: now, updatedAt: now }, { merge: true });
  try { localStorage.removeItem(missionCouponKey(missionId)); } catch { /* 무시 */ }
  return issued.length;
}

// 서버(또는 기기 저장본)의 설정에 빠진 값을 기본값으로 채움
function normalizeSettings(st) {
  return {
          ...INIT_SETTINGS, ...st,
          school: { ...INIT_SETTINGS.school, ...(st.school||{}) },
          banner: { ...INIT_SETTINGS.banner, ...(st.banner||{}) },
          deliveryHours: { ...INIT_DH, ...(st.deliveryHours||{}) },
          adminPassword: st.adminPassword || INIT_SETTINGS.adminPassword,
          themeId: st.themeId || INIT_SETTINGS.themeId,
          // 예전 게임 주소가 자동으로 저장돼 있던 경우 → 도트판으로. 관리자가 직접 고른 주소는 그대로.
          missionUrl: (!st.missionUrl || (st.missionUrl === LEGACY_MISSION_URL && !st.missionUrlManual)) ? INIT_SETTINGS.missionUrl : st.missionUrl,
          dailyLimit: st.dailyLimit ?? INIT_SETTINGS.dailyLimit,
          slotLimit: st.slotLimit ?? INIT_SETTINGS.slotLimit,
          orderStartEnabled: st.orderStartEnabled ?? INIT_SETTINGS.orderStartEnabled,
          orderStartTime: st.orderStartTime || INIT_SETTINGS.orderStartTime,
          quizEnabled: st.quizEnabled ?? INIT_SETTINGS.quizEnabled,
          quizTitle: st.quizTitle || INIT_SETTINGS.quizTitle,
          quizQuestions: (st.quizQuestions && st.quizQuestions.length) ? st.quizQuestions : INIT_SETTINGS.quizQuestions,
          consentText: st.consentText ?? INIT_SETTINGS.consentText,
        };
}
// ─── 마지막으로 받은 설정·메뉴를 기기에 저장 (다음에 켤 때 옛날 기본값 대신 바로 보여 주기) ───
// 관리자 비밀번호는 저장하지 않음
const BOOT_CACHE_KEY = 'daun_boot_cache_v1';
function readBootCache() { try { return JSON.parse(localStorage.getItem(BOOT_CACHE_KEY) || 'null'); } catch { return null; } }
function writeBootCache(part) {
  try {
    const cur = readBootCache() || {};
    const next = { ...cur, ...part, at: new Date().toISOString() };
    if (next.settings) { const { adminPassword: _pw, ...rest } = next.settings; next.settings = rest; } // eslint-disable-line no-unused-vars
    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(next));
  } catch { /* 저장 공간 부족 등은 무시 */ }
}
async function getStoredSettings() {
  try { const s=await getDoc(doc(db,'config','settings')); return s.exists()?s.data():null; } catch { return null; }
}
async function saveStoredSettings(s) {
  try { await setDoc(doc(db,'config','settings'),s); return true; } catch(e) { console.error('설정저장실패',e); return false; }
}
async function getStoredDrinks() {
  try {
    const s=await getDoc(doc(db,'config','drinks'));
    if(!s.exists()) return null;
    const list = s.data().list||null;
    if(!list) return null;
    // base64 이미지 자동 정리 (1MB 초과 방지)
    const hasBase64 = list.some(d=>d.image?.startsWith('data:'));
    if(hasBase64) {
      const clean = list.map(d=>({...d, image: d.image?.startsWith('data:')?'':d.image||''}));
      try { await setDoc(doc(db,'config','drinks'),{list:clean}); } catch {}
      return clean;
    }
    return list;
  } catch { return null; }
}
async function saveStoredDrinks(list) {
  try {
    // base64 이미지는 URL로 교체 (용량 문제 방지)
    const safe = list.map(d=>({...d, image: d.image?.startsWith('data:')?'':d.image||''}));
    await setDoc(doc(db,'config','drinks'),{list:safe});
    return true;
  } catch(e) {
    console.error('음료저장실패',e?.code,e?.message);
    return false;
  }
}
async function getStoredCats() {
  try { const s=await getDoc(doc(db,'config','cats')); return s.exists()?(s.data().list||null):null; } catch { return null; }
}
async function saveStoredCats(list) {
  try { await setDoc(doc(db,'config','cats'),{list}); return true; } catch { return false; }
}
async function getUserOrders(name) {
  try {
    const q = query(collection(db,'orders'), where('userName','==',name));
    const snap = await getDocs(q);
    const orders = [];
    snap.forEach(d => orders.push({...d.data(), id:d.id}));
    return orders.sort((a,b)=>new Date(b.orderTime)-new Date(a.orderTime));
  } catch { return []; }
}
async function pushOrder(name, order) {
  try { await addDoc(collection(db,'orders'),{...order,userName:name}); } catch(e) { console.error('pushOrder error:',e); }
}
// 월 주문 한도 관리 (localStorage - 기기별)
const MONTHLY_LIMIT = 10000; // 월 개인 한도 (기본값)
// 휴무 모드
const CLOSED_PRESETS = {
  winter: { emoji:'☃️', title:'겨울방학 동안 쉬어요', message:'따뜻한 방학 보내세요! 새 학기에 맛있는 음료로 다시 만나요.' },
  summer: { emoji:'🏖️', title:'여름방학 동안 쉬어요', message:'시원한 방학 보내세요! 개학하면 다시 만나요.' },
  exam:   { emoji:'📚', title:'시험 기간이라 쉬어요', message:'시험 잘 보세요! 시험이 끝나면 다시 문을 열어요.' },
  other:  { emoji:'🔧', title:'잠시 쉬어 가요', message:'지금은 주문을 받지 않아요. 곧 다시 만나요.' },
};
function closedActive(s) {
  if (!s?.closedEnabled) return false;
  const t = localDateStr();
  if (s.closedStart && t < s.closedStart) return false;
  if (s.closedEnd && t > s.closedEnd) return false;
  return true;
}
function closedInfo(s) {
  const p = CLOSED_PRESETS[s?.closedReason] || CLOSED_PRESETS.other;
  return { emoji:p.emoji, title:s?.closedTitle || p.title, message:s?.closedMessage || p.message, reopen:s?.closedReopen || '' };
}
function ClosedScreen({ info, schoolName, onAdmin }) {
  return (
    <div style={{flex:1,position:'relative',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'32px 28px',textAlign:'center',background:`linear-gradient(170deg,${PLIGHT} 0%,#ffffff 70%)`}}>
      <div style={{fontSize:13,fontWeight:700,color:P,marginBottom:18}}>{schoolName}</div>
      <div style={{fontSize:80,lineHeight:1}}>{info.emoji}</div>
      <div style={{fontSize:22,fontWeight:800,color:'#222',marginTop:18,lineHeight:1.4}}>{info.title}</div>
      <div style={{fontSize:14,color:'#666',marginTop:10,lineHeight:1.7,whiteSpace:'pre-line'}}>{info.message}</div>
      {info.reopen&&<div style={{marginTop:22,padding:'10px 18px',borderRadius:20,background:P,color:'#fff',fontSize:14,fontWeight:700}}>📅 {info.reopen}에 다시 열어요</div>}
      <div style={{marginTop:22,fontSize:12,color:'#aaa'}}>지금은 주문을 받지 않아요</div>
      <button onClick={onAdmin} aria-label="관리자" style={{position:'absolute',right:14,bottom:14,width:36,height:36,borderRadius:18,border:'1px solid #eee',background:'#fff',fontSize:16,opacity:0.6,cursor:'pointer'}}>⚙️</button>
    </div>
  );
}
// 관리자 설정의 월 한도: 'on' 항상 적용 / 'off' 해제 / 'period' 정한 기간에만 해제. 해제 중이면 null
function monthlyLimitOf(s) {
  const amount = Number(s?.monthlyLimitAmount) > 0 ? Number(s.monthlyLimitAmount) : MONTHLY_LIMIT;
  const mode = s?.monthlyLimitMode || 'on';
  if (mode === 'off') return null;
  if (mode === 'period') {
    const t = localDateStr();
    const from = s.monthlyLimitOffStart || '', to = s.monthlyLimitOffEnd || '';
    if ((!from || t >= from) && (!to || t <= to) && (from || to)) return null;
  }
  return amount;
}
const DAILY_DRINK_LIMIT = 15;  // 하루 전체 음료 한도

// 하루 음료 잔수 — 누적 카운터 방식(드리프트 위험) 대신
// 실제 'orders' 컬렉션에서 오늘 날짜의 주문만 매번 다시 계산합니다.
// 이렇게 하면 주문을 삭제/추가해도 항상 정확한 숫자가 나옵니다.
function getTodayKey() {
  const n=new Date();
  return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
}
function getDateKeyFromISO(iso) {
  try { const n=new Date(iso); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`; } catch { return getTodayKey(); }
}
async function getDailyData() {
  try {
    const todayKey = getTodayKey();
    const snap = await getDocs(collection(db,'orders'));
    let count=0; const drinkCounts={}; const slotCounts={};
    snap.forEach(d=>{
      const o = d.data();
      if (getDateKeyFromISO(o.orderTime) !== todayKey) return;
      (o.items||[]).forEach(item=>{
        const qty = item.qty||0;
        count += qty;
        drinkCounts[item.name] = (drinkCounts[item.name]||0) + qty;
      });
      // 10분 슬롯 한도는 '잔 수' 기준 (2잔 주문은 2자리를 씀)
      if (o.deliveryTime) slotCounts[o.deliveryTime] = (slotCounts[o.deliveryTime]||0) + (o.items||[]).reduce((n,i)=>n+(i.qty||0),0);
    });
    return { count, drinkCounts, slotCounts };
  } catch { return {count:0, drinkCounts:{}, slotCounts:{}}; }
}
async function getDailyCount() {
  const d = await getDailyData(); return d.count||0;
}
async function getDrinkDailyCount(drinkName) { // ⚠️ 주문 저장 데이터에 id가 없어 항상 '음료 이름'으로 집계됩니다
  const d = await getDailyData(); return (d.drinkCounts||{})[drinkName]||0;
}
async function getSlotCounts() {
  const d = await getDailyData(); return d.slotCounts||{};
}
// 이번 달 개인 사용 금액 — localStorage(기기별) 대신 실제 'orders' 기록에서 매번 다시 계산합니다.
// 기기를 바꾸거나 캐시를 지워도 항상 정확한 금액이 나옵니다. (보너스 쿠폰으로 주문한 건은 집계에서 제외)
function getMonthKeyStr() {
  const n=new Date(); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`;
}
async function getMonthlyUsed(name) {
  if (!name) return 0;
  try {
    // 주문서에 적힌 '주문자 이름' 기준 (다른 사람 휴대폰으로 주문해도 그 사람 한도에 들어가게)
    const snap = await getDocs(query(collection(db,'orders'), where('name','==',name)));
    const orders = []; snap.forEach(d=>orders.push(d.data()));
    const mk = getMonthKeyStr();
    return orders
      .filter(o => !o.bonusCouponCode && (o.orderTime||'').slice(0,7)===mk)
      .reduce((s,o)=>s+(o.totalPrice||0), 0);
  } catch { return 0; }
}

// ─── 보너스 / 운영시간 초월 쿠폰 ───────────────────────────────
// type: 'limit' = 보너스 쿠폰(월·일 한도 초과 허용) / 'time' = 운영시간 초월 쿠폰(접수시작·슬롯마감 + 한도까지 모두 허용)
// 쿠폰은 Firestore 'coupons' 컬렉션에 코드(대문자)를 문서ID로 저장합니다.
function genCouponCode() {
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s=''; for(let i=0;i<6;i++) s+=chars[Math.floor(Math.random()*chars.length)];
  return s;
}
async function createCoupon(maxUses=1, type='limit') {
  let code;
  for(let tries=0; tries<5; tries++) {
    code = genCouponCode();
    const exists = await getDoc(doc(db,'coupons',code));
    if (!exists.exists()) break;
  }
  await setDoc(doc(db,'coupons',code), { active:true, maxUses, usedCount:0, type, createdAt:new Date().toISOString() });
  return code;
}
async function listCoupons() {
  try {
    const snap = await getDocs(collection(db,'coupons'));
    const list=[]; snap.forEach(d=>list.push({code:d.id, type:'limit', ...d.data()}));
    return list.sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
  } catch { return []; }
}
async function toggleCoupon(code, active) {
  try { await setDoc(doc(db,'coupons',code), {active}, {merge:true}); } catch {}
}
async function deleteCoupon(code) {
  try { const { deleteDoc } = await import('firebase/firestore'); await deleteDoc(doc(db,'coupons',code)); } catch {}
}
// 주문 직전 검증만 (사용횟수 증가 없음). expectedType을 넘기면 종류까지 일치해야 통과합니다.
async function checkCoupon(codeRaw, expectedType=null) {
  const code = (codeRaw||'').trim().toUpperCase();
  if (!code) return { ok:false, message:'코드를 입력해주세요' };
  const cached = couponCache.get(code);
  if (cached && (!expectedType || cached.type === expectedType)) return cached;
  try {
    let snap = await getDoc(doc(db,'coupons',code));
    if (!snap.exists() && await adoptIssuedMissionCoupon(code)) snap = await getDoc(doc(db,'coupons',code));
    if (!snap.exists()) return { ok:false, message:'존재하지 않는 쿠폰입니다' };
    const c = snap.data();
    let type = c.type||'limit';
    if (c.source === 'mission') type = missionCouponType; // 미션 쿠폰 혜택은 관리자 설정을 따름
    if (type==='time') type='all'; // 이전 명칭 호환
    if (!c.active) return { ok:false, message:'비활성화된 쿠폰입니다' };
    if (c.maxUses>0 && (c.usedCount||0)>=c.maxUses) return { ok:false, message:'사용 횟수가 모두 소진된 쿠폰입니다' };
    if (expectedType && type!==expectedType) {
      return { ok:false, message:'이 쿠폰은 다른 용도로 발급된 쿠폰입니다' };
    }
    return { ok:true, code, type };
  } catch { return { ok:false, message:'확인 중 오류가 발생했습니다' }; }
}
// 실제 주문 확정 시 사용횟수 1 증가 (재검증 포함)
async function redeemCoupon(codeRaw) {
  const check = await checkCoupon(codeRaw);
  if (!check.ok) return check;
  try {
    const ref = doc(db,'coupons',check.code);
    const snap = await getDoc(ref);
    const c = snap.data();
    await setDoc(ref, { usedCount:(c.usedCount||0)+1 }, {merge:true});
    return { ok:true };
  } catch { return { ok:false, message:'쿠폰 사용 처리 중 오류' }; }
}

async function deleteOrder(orderId) {
  try {
    const { deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(db,'orders',orderId));
    return true;
  } catch(e) {
    // localStorage fallback
    try {
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key?.startsWith('hb_orders:')){
          const orders=JSON.parse(localStorage.getItem(key)||'[]');
          const filtered=orders.filter(o=>String(o.id)!==String(orderId));
          localStorage.setItem(key,JSON.stringify(filtered));
        }
      }
      return true;
    } catch { return false; }
  }
}
async function getAllOrders() {
  try {
    const snap = await getDocs(collection(db,'orders'));
    const orders = [];
    snap.forEach(d => orders.push({...d.data(), id:d.id}));
    return orders.sort((a,b)=>new Date(b.orderTime)-new Date(a.orderTime));
  } catch { return []; }
}

// ─── Notifications ────────────────────────────────────────────
async function sendTelegram(token, chatId, text) {
  if (!token || !chatId) return { ok: false, error: "설정 미완료" };
  try {
    const r = await fetch('/api/telegram', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, chatId, text }),
    });
    const d = await r.json();
    return { ok: d.ok, error: d.description };
  } catch (e) { return { ok: false, error: e.message }; }
}
async function sendKakao(accessToken, text) {
  if (!accessToken) return { ok: false, error: "토큰 없음" };
  try {
    const tmpl = JSON.stringify({ object_type: "text", text, link: { web_url: "", mobile_web_url: "" } });
    const r = await fetch("https://kapi.kakao.com/v2/api/talk/memo/default/send", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Bearer ${accessToken}` },
      body: `template_object=${encodeURIComponent(tmpl)}`,
    });
    return { ok: r.ok };
  } catch { return { ok: false, error: "CORS 제한" }; }
}
function buildAdminMsg(info, cart, total, schoolName) {
  const items = cart.map(i => `• ${i.drink.name} (${i.selectedSize.label}) ×${i.qty} — ${fmt(i.totalPrice)}\n  ${Object.values(i.optionChoices).join(", ")}`).join("\n");
  const extra = info.extraRequest?.trim() ? `\n📝 요청: ${info.extraRequest.trim()}` : '';
  return `📦 [${schoolName}] 새 주문!\n👤 ${info.name}  📍 ${info.location}${extra}\n📅 ${cleanLabel(info.deliveryLabel)} ${info.deliveryTime}\n\n${items}\n\n💰 합계: ${fmt(total)}\n⏰ ${new Date().toLocaleString("ko-KR")}`;
}

// ─── Date / Time ──────────────────────────────────────────────
const ALL_TIME_OPTIONS = (() => {
  const o = [];
  for (let h = 8; h <= 18; h++) [0,10,20,30,40,50].forEach(m => { if (!(h===18&&m>0)) o.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`); });
  return o;
})();
function parseTimeMin(t) { const [h,m] = t.split(':').map(Number); return h*60+m; }
// 과거 저장 데이터에 남아있는 '오늘/내일' 접두어 제거 (표시용)
function cleanLabel(label) { return (label||'').replace(/^(오늘|내일)\s+/, ''); }
function getDeliveryDates() {
  return [0].map(offset => {
    const d = new Date(); d.setDate(d.getDate()+offset);
    const m=d.getMonth()+1, day=d.getDate(), wd=WDAY[d.getDay()];
    return { value: d.toISOString().split('T')[0], label: `${m}월 ${day}일 (${wd})`, tag: '오늘', dow: d.getDay() };
  });
}
function getTimeSlotsForDay(cfg, isToday) {
  if (!cfg?.enabled) return [];
  const s=parseTimeMin(cfg.start), e=parseTimeMin(cfg.end);
  if (s>=e) return [];
  const buf = isToday ? (() => { const n=new Date(); return n.getHours()*60+n.getMinutes()+15; })() : -1;
  const blocked = cfg.blockedSlots||[];
  const slots=[];
  for (let m=s; m<=e; m+=10) {
    if (isToday && m<=buf) continue;
    const t=`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
    if (!blocked.includes(t)) slots.push(t);
  }
  return slots;
}
// ─── 쿠폰 전용 주문 이벤트 ────────────────────────────────────
// 켜져 있으면 쿠폰 없는 일반 주문은 막고, 쿠폰 주문은 설정한 시간대 안에서만 받습니다.
// 기기 시간 기준 오늘 날짜 'YYYY-MM-DD' (toISOString은 UTC라 아침 9시 전에는 하루 어긋남)
function localDateStr(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
// 손님에게 보여 줄 사이즈: 숨김 사이즈는 빼고, 행사용 일괄 사이즈가 적용 중이면 그 사이즈만
function sizeOnlyActive(s) {
  if (!s?.sizeOnlyEnabled || !s.sizeOnlyLabel) return null;
  if (s.sizeOnlyDate && s.sizeOnlyDate !== localDateStr()) return null;
  return s.sizeOnlyLabel;
}
function visibleSizes(drink, s) {
  const all = drink?.sizes || [];
  const only = sizeOnlyActive(s);
  if (only) { const hit = all.filter(z => z.label === only); if (hit.length) return hit.slice(0, 1); } // 행사 사이즈가 있으면 그것만 (숨김이어도)
  const shown = all.filter(z => !z.hidden);
  return shown.length ? shown : all.slice(0, 1); // 모두 숨겼으면 첫 사이즈라도 보여 줌
}
// 테이크아웃 전용: 켜져 있고 (날짜가 비었거나) 오늘이 지정 날짜면 배달 주문을 막음
function isTakeoutOnly(s) {
  if (!s?.takeoutOnlyEnabled) return false;
  return !s.takeoutOnlyDate || s.takeoutOnlyDate === localDateStr();
}
function couponOnlyStatus(s) {
  if (!s?.couponOnlyEnabled) return null;
  if (s.couponOnlyDate && s.couponOnlyDate !== localDateStr()) return null; // 이벤트 날짜가 아니면 꺼진 것으로 봄
  // 주문 접수 시작 = 관리자 '⏰ 주문 접수 시작 시간' 설정(쿠폰도 동일하게 적용) / start~end = 배달 가능 시간
  // 주문은 접수 시작부터 배달 마지막 시간까지 받음
  const orderStart = s.orderStartEnabled && s.orderStartTime ? s.orderStartTime : null;
  const start = s.couponOnlyStart || '10:30', end = s.couponOnlyEnd || '14:30';
  const n = new Date(), now = n.getHours()*60 + n.getMinutes();
  const before = !!orderStart && now < parseTimeMin(orderStart), after = now > parseTimeMin(end);
  return { orderStart, start, end, before, after, open: !before && !after };
}
// 이벤트 시간대 안의 배달 시간(10분 단위, 지금 이후)
function getCouponOnlySlots(ev) {
  if (!ev) return [];
  const n = new Date(), now = n.getHours()*60 + n.getMinutes();
  const s = parseTimeMin(ev.start), e = parseTimeMin(ev.end), slots = [];
  for (let m = s; m <= e; m += 10) if (m >= now) slots.push(`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`);
  return slots;
}
function groupByDate(orders) { return orders.reduce((g,o) => { const k=o.orderTime?o.orderTime.split('T')[0]:'?'; (g[k]=g[k]||[]).push(o); return g; }, {}); }
function groupByMonth(orders) { return orders.reduce((g,o) => { const k=o.orderTime?o.orderTime.substring(0,7):'?'; (g[k]=g[k]||[]).push(o); return g; }, {}); }
function groupByCustomer(orders) { return orders.reduce((g,o) => { const k=o.name||'미상'; (g[k]=g[k]||[]).push(o); return g; }, {}); }
function fmtDate(k) { if(k==='?') return '날짜 미상'; const d=new Date(k+'T00:00:00'); return d.toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'}); }
function fmtMonth(k) { if(k==='?') return '날짜 미상'; const [y,m]=k.split('-'); return `${y}년 ${parseInt(m)}월`; }

// ─── Initial Data ─────────────────────────────────────────────
const INIT_CATS = [
  {id:"best",label:"추천",icon:"⭐",visible:true},{id:"coffee",label:"커피",icon:"☕",visible:true},
  {id:"ade",label:"에이드",icon:"🍋",visible:true},{id:"smoothie",label:"스무디",icon:"🥤",visible:true},
  {id:"tea",label:"티/음료",icon:"🍵",visible:true},
];
const INIT_DRINKS = [
  {id:1,categoryId:"best",name:"딸기 스무디",nameEn:"Strawberry Smoothie",price:3500,description:"신선한 딸기로 만든 달콤한 스무디",image:"https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=300&q=80",tags:["BEST"],options:[{id:"ice",label:"얼음",choices:["적게","보통","많이"],default:"보통"},{id:"sweet",label:"당도",choices:["덜 달게","보통","달게"],default:"보통"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500}]},
  {id:2,categoryId:"best",name:"초코 라떼",nameEn:"Choco Latte",price:3000,description:"진한 초콜릿과 우유가 어우러진 라떼",image:"https://images.unsplash.com/photo-1517578239113-b03992dcdd25?w=300&q=80",tags:["BEST"],options:[{id:"ice",label:"얼음",choices:["적게","보통","많이"],default:"보통"},{id:"milk",label:"우유",choices:["일반 우유","두유","오트 밀크"],default:"일반 우유"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500}]},
  {id:3,categoryId:"coffee",name:"아메리카노",nameEn:"Americano",price:2500,description:"깔끔하고 진한 에스프레소 아메리카노",image:"https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=300&q=80",tags:[],options:[{id:"ice",label:"얼음",choices:["적게","보통","많이"],default:"보통"},{id:"shot",label:"샷",choices:["1샷","2샷"],default:"1샷"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500},{label:"XL",ml:591,price:1000}]},
  {id:4,categoryId:"ade",name:"레몬 에이드",nameEn:"Lemon Ade",price:3200,description:"상큼한 레몬으로 만든 청량한 에이드",image:"https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=300&q=80",tags:[],options:[{id:"ice",label:"얼음",choices:["적게","보통","많이"],default:"보통"},{id:"sweet",label:"당도",choices:["덜 달게","보통","달게"],default:"보통"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500}]},
  {id:5,categoryId:"smoothie",name:"망고 스무디",nameEn:"Mango Smoothie",price:3800,description:"달콤한 망고로 만든 열대 스무디",image:"https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?w=300&q=80",tags:[],options:[{id:"ice",label:"얼음",choices:["적게","보통","많이"],default:"보통"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500}]},
  {id:6,categoryId:"tea",name:"캐모마일 티",nameEn:"Chamomile Tea",price:2800,description:"은은한 향의 캐모마일 허브티",image:"https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=300&q=80",tags:[],options:[{id:"temp",label:"온도",choices:["HOT","ICE"],default:"HOT"},{id:"sweet",label:"당도",choices:["무가당","보통","달게"],default:"무가당"}],sizes:[{label:"M",ml:355,price:0},{label:"L",ml:473,price:500}]},
];
const DEFAULT_BLOCKED=['12:00','12:10','12:20'];
const INIT_DH = {0:{enabled:false,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},1:{enabled:true,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},2:{enabled:true,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},3:{enabled:true,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},4:{enabled:true,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},5:{enabled:true,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED},6:{enabled:false,start:"10:30",end:"14:30",blockedSlots:DEFAULT_BLOCKED}};
const INIT_SETTINGS = {
  ...XMAS_DEFAULTS,
  school: { name: "다운고등학교", icon: "🏫", nameColor: '', fontId: 'noto' },
  themeId: 'green',
  banner: { headline: "음료를 주문하세요 🍹", subtext: "매일 신선하게 준비됩니다", image: "", serviceLabel: "음료 주문 서비스", serviceLabelStyle:{size:12,color:'',bold:false,italic:false,underline:false}, headlineStyle:{size:22,color:'',bold:true,italic:false,underline:false}, subtextStyle:{size:13,color:'',bold:false,italic:false,underline:false} },
  telegram: { enabled: false, token: "", chatId: "" },
  kakao: { enabled: false, accessToken: "" },
  deliveryHours: INIT_DH,
  adminPassword: "admin1234",
  dailyLimit: 15,
  slotLimit: 3,
  orderStartEnabled: false,
  orderStartTime: "08:00",
  couponOnlyEnabled: false,   // 쿠폰 전용 주문 이벤트
  couponOnlyStart: "10:30",      // 배달 가능 시작 (주문 접수 시작은 orderStartTime 설정을 따름)
  couponOnlyEnd: "14:30",
  sizeOnlyEnabled: false,     // 행사용 일괄 사이즈 (모든 음료를 한 사이즈로만 판매)
  sizeOnlyLabel: "M",
  sizeOnlyDate: "",           // 적용 날짜(YYYY-MM-DD). 이 날에만 적용되고 지나면 자동으로 꺼짐
  closedEnabled: false,      // 🏖️ 휴무 모드: 켜면 손님에게는 안내 화면만 (관리자는 ⚙️로 들어감)
  closedReason: 'winter',    // winter 겨울방학 / summer 여름방학 / exam 시험 기간 / other 임시 휴무
  closedStart: '',           // 비우면 바로
  closedEnd: '',             // 이날까지 닫고 다음 날 자동으로 다시 열림 (비우면 끌 때까지)
  closedTitle: '',
  closedMessage: '',
  closedReopen: '',          // 손님에게 보여 줄 다시 여는 날 (예: 3월 4일)
  monthlyLimitMode: 'on',     // 1인 월 주문 한도: 'on' 적용 / 'off' 해제 / 'period' 기간 동안만 해제
  monthlyLimitAmount: 10000,
  monthlyLimitOffStart: '',
  monthlyLimitOffEnd: '',
  takeoutOnlyEnabled: false,  // 테이크아웃만 받기 (축제 등)
  takeoutOnlyDate: "",        // 적용 날짜(YYYY-MM-DD). 이 날에만 적용되고 지나면 자동으로 꺼짐
  couponOnlyDate: "",         // 이벤트 날짜(YYYY-MM-DD). 이 날에만 적용되고 지나면 자동으로 꺼짐
  quizEnabled: false,
  quizTitle: "스쿨카페 이용 안내",
  quizQuestions: [
    { q: "스쿨카페는 누가 만들어 주나요?", options: ["통합교육지원반 학생들", "외부 업체", "급식실", "도서관"], answer: 0 },
    { q: "주문한 음료는 정해진 시간에 어떻게 받나요?", options: ["아무 때나 가져간다", "선택한 수령 시간에 맞춰 받는다", "다음 날 받는다", "친구가 대신 가져간다"], answer: 1 },
  ],
  consentText: "주문 시 입력한 이름과 주문 내역이 스쿨카페 운영(주문 확인·수령 안내) 목적으로만 사용되는 것에 동의합니다.",
  missionEnabled: false,
  missionId: "vision-2026-11",
  missionUrl: "https://gg-vi.vercel.app", // 8비트 도트판 게임 (jbk1382/gg-vi)
};

// ─── APP ──────────────────────────────────────────────────────
export default function App() {
  const [booting, setBooting] = useState(() => { const c = readBootCache(); return !(c?.settings && c?.drinks); }); // 저장본이 있으면 바로 시작
  const [dailyCountApp, setDailyCountApp] = useState(0);
  useEffect(()=>{ getDailyCount().then(setDailyCountApp); },[]);
  const [userName, setUserName] = useState(null);
  const [quizPassed, setQuizPassed] = useState(() => getQuizPassed());
  const [screen, setScreen] = useState("home");
  const [selCat, setSelCat] = useState(null);
  const [selDrink, setSelDrink] = useState(null);
  const [cart, setCart] = useState([]);
  // 기기에 저장된 마지막 설정·메뉴가 있으면 그것으로 시작 (옛날 기본 화면이 잠깐 뜨지 않게)
  const [bootCache] = useState(() => { const c = readBootCache(); return c?.settings && c?.drinks ? c : null; });
  const [drinks, setDrinks] = useState(() => bootCache?.drinks || INIT_DRINKS);
  const [cats, setCats] = useState(() => bootCache?.cats || INIT_CATS);
  const [settings, setSettings] = useState(() => bootCache ? normalizeSettings(bootCache.settings) : INIT_SETTINGS);
  const [editDrink, setEditDrink] = useState(null);
  const [orderModal, setOrderModal] = useState(false);
  const [successOrder, setSuccessOrder] = useState(null);
  const [adminTab, setAdminTab] = useState("drinks");
  const [toast, setToast] = useState(null);
  const [adminLoginModal, setAdminLoginModal] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [missionOpen, setMissionOpen] = useState(false);
  const [snowOff, toggleSnow] = useSnowPref();
  const [showIntro, setShowIntro] = useState(() => shouldShowXmasIntro());
  const [slowBoot, setSlowBoot] = useState(false);       // 처음 켤 때 연결이 느림
  const [freshSettings, setFreshSettings] = useState(false); // 이번 접속에서 서버 설정을 받았는지

  // 시작: ① 기기에 저장된 마지막 설정·메뉴로 바로 화면 표시 → ② 서버 최신값으로 갱신
  // 저장된 값이 없고 연결이 느리면 옛날 기본 화면 대신 '불러오는 중'을 계속 보여 줌
  useEffect(() => {
    const hasCache = !!bootCache;
    const slow = setTimeout(() => setSlowBoot(true), 10000);
    let gotSettings = false, gotData = false;
    const done = () => { if (gotSettings && gotData) { clearTimeout(slow); setBooting(false); } };
    Promise.resolve(getStoredUser()).then(u => { if (u) setUserName(u); });
    Promise.all([getStoredDrinks(), getStoredCats()]).then(([d, c]) => {
      if (d) setDrinks(d);
      if (c) setCats(c);
      if (d || c) writeBootCache({ ...(d ? { drinks: d } : {}), ...(c ? { cats: c } : {}) });
      if (d || hasCache) { gotData = true; done(); }
    });
    // 설정은 실시간으로 받음: 관리자가 바꾸면 열려 있는 기기에도 바로 반영
    const unsub = onSnapshot(doc(db, 'config', 'settings'), snap => {
      if (snap.exists()) { const st = snap.data(); setSettings(normalizeSettings(st)); writeBootCache({ settings: st }); }
      setFreshSettings(true);
      gotSettings = true; done();
    }, err => {
      console.error('설정 실시간 수신 실패', err);
      getStoredSettings().then(st => { if (st) { setSettings(normalizeSettings(st)); writeBootCache({ settings: st }); setFreshSettings(true); gotSettings = true; done(); } });
    });
    return () => { unsub(); clearTimeout(slow); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 화면으로 돌아왔을 때: 메뉴 새로 받기 + 새 버전이 배포됐으면 (주문 중이 아닐 때) 새로고침
  const safeToReloadRef = useRef(false);
  const isAdminRef = useRef(false);
  useEffect(() => {
    safeToReloadRef.current = screen === 'home' && cart.length === 0 && !orderModal && !missionOpen && !isAdmin;
    isAdminRef.current = isAdmin;
  }, [screen, cart.length, orderModal, missionOpen, isAdmin]);
  useEffect(() => {
    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!isAdminRef.current) {
        Promise.all([getStoredDrinks(), getStoredCats()]).then(([d, c]) => {
          if (isAdminRef.current) return; // 관리자가 편집 중이면 덮어쓰지 않음
          if (d) setDrinks(d); if (c) setCats(c);
          if (d || c) writeBootCache({ ...(d ? { drinks: d } : {}), ...(c ? { cats: c } : {}) });
        });
      }
      try {
        const mine = document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src');
        const html = await (await fetch('/', { cache: 'no-store' })).text();
        const latest = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
        if (mine && latest && !mine.endsWith(latest) && safeToReloadRef.current) window.location.reload();
      } catch { /* 오프라인 등은 무시 */ }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // 저장은 명시적 동작에서만 처리 (자동저장 제거)

  const xmas = xmasActive(settings);
  const thm = (xmas && settings.xmasTheme !== false) ? XMAS_THEME : getTheme(settings);
  P = thm.P; PLIGHT = thm.light; PGRAD = thm.grad; // 전역 테마 업데이트
  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2500); };
  setMissionCouponType(settings.missionCouponType);
  const cartCount = cart.length;
  const cartTotal = cart.reduce((s,i) => s+i.totalPrice, 0);

  const handleLogin = async (name) => { await setStoredUser(name); setUserName(name); };
  const addToCart = (item) => {
    // 쿠폰 전용 이벤트 중에는 1잔만: 수량은 1로 고정하고, 이미 담긴 음료가 있으면 더 담지 않음
    if (couponOnlyStatus(settings)) {
      if (cart.length > 0) { notify("Cart에 이미 1잔이 담겨 있어요 (쿠폰 주문은 1잔만 가능해요)"); return; }
      const unit = item.qty > 0 ? item.totalPrice / item.qty : item.totalPrice;
      item = { ...item, qty: 1, totalPrice: unit };
    }
    setCart(p => [...p,{...item,cartId:Date.now()}]); playCartSound(); notify("Cart에 담겼습니다 🛒"); setScreen("list");
  };

  const handleOrder = async (info) => {
    if (closedActive(settings)) { alert(`🏖️ 지금은 휴무 중이에요\n\n${closedInfo(settings).title}`); return; }
    // 테이크아웃 전용 날에는 배달 주문을 받지 않음
    if (isTakeoutOnly(settings)) {
      if (!info.isTakeout) { alert('🛍️ 오늘은 테이크아웃만 가능해요\n\n수령 방법을 테이크아웃으로 선택해 주세요.'); return; }
      info = { ...info, location: '🛍️ 테이크아웃: 1층 통합교육지원반' };
    }
    // 보너스 쿠폰 서버측 재검증 — 다른 사람이 먼저 써버렸을 가능성 대비, type도 다시 확인
    let bonus = null;
    if (info.bonusCouponCode) {
      const recheck = await checkCoupon(info.bonusCouponCode);
      if (!recheck.ok) { alert(`⚠️ 보너스 쿠폰 사용 불가\n\n${recheck.message}`); return; }
      bonus = recheck; // {ok, code, type}
    }
    const bypassesTime = bonus?.type === 'all';
    const bypassesLimit = bonus && (bonus.type === 'all' || bonus.type === 'limit');
    // 쿠폰 전용 이벤트: 쿠폰 없이는 주문 불가, 이벤트 시간대 밖이면 주문 불가
    const ev = couponOnlyStatus(settings);
    if (ev) {
      if (!bonus) { alert(`🎟️ 지금은 쿠폰 전용 주문 이벤트 중입니다\n\n쿠폰을 적용해야 주문할 수 있어요.`); return; }
      // 이벤트 중 쿠폰 주문은 1인 1잔
      if (cart.reduce((n,i)=>n+(i.qty||0),0) > 1) { alert(`⚠️ 쿠폰 주문은 1잔만 가능해요\n\nCart에 음료를 1잔만 남기고 다시 주문해 주세요.`); return; }
      const evNow = couponOnlyStatus(settings);
      if (!evNow.open) { alert(evNow.before ? `⏰ 아직 주문 접수 시간이 아니에요\n\n주문 접수: ${evNow.orderStart}부터` : `⏰ 오늘 쿠폰 주문 시간이 끝났어요\n\n${isTakeoutOnly(settings)?'수령':'배달'} 가능 시간: ${ev.start} ~ ${ev.end}`); return; }
    }
    // 10분 슬롯 한도(잔 수) — 주문창을 연 뒤 다른 사람이 먼저 채웠을 수 있어 저장 직전에 다시 확인
    // (운영시간 초월 쿠폰은 건너뜀, 단 쿠폰 전용 이벤트 중에는 모두 적용)
    if (ev || !bypassesTime) {
      const slotLimit = settings.slotLimit ?? 3;
      const qty = cart.reduce((n,i)=>n+(i.qty||0),0);
      if (slotLimit > 0) {
        const used = ((await getDailyData()).slotCounts||{})[info.deliveryTime] || 0;
        if (used + qty > slotLimit) {
          const remain = Math.max(0, slotLimit - used);
          alert(`⚠️ ${info.deliveryTime} 시간대 자리가 부족해요\n\n방금 다른 주문이 먼저 들어와 남은 자리가 ${remain}잔이에요 (10분당 최대 ${slotLimit}잔).\n${remain>0?'잔 수를 줄이거나 ':''}다른 시간을 골라 주세요.`);
          return;
        }
      }
    }

    // ⓪ 주문 접수 시작 시간 체크 (전체 허용형 보너스 쿠폰 적용 시 건너뜀)
    if (!ev && !bypassesTime && settings.orderStartEnabled && settings.orderStartTime) {
      const now = new Date();
      const [sh, sm] = settings.orderStartTime.split(':').map(Number);
      const startMin = sh*60+sm;
      const nowMin = now.getHours()*60+now.getMinutes();
      if (nowMin < startMin) {
        alert(`⏰ 아직 주문 접수 시간이 아닙니다\n\n오늘 주문 접수 시작: ${settings.orderStartTime}\n\n해당 시간 이후에 다시 주문해주세요.`);
        return;
      }
    }
    // ① 월 개인 한도 체크 (보너스 쿠폰 적용 시 건너뜀)
    const mLimit = monthlyLimitOf(settings);
    if (!bypassesLimit && mLimit) {
      const monthlyUsed = await getMonthlyUsed(info.name||userName);
      if (monthlyUsed + cartTotal > mLimit) {
        const remain = mLimit - monthlyUsed;
        alert(`⚠️ 이번 달 주문 한도 초과\n\n이번 달 사용: ${fmt(monthlyUsed)} / ${fmt(mLimit)}\n남은 한도: ${remain>0?fmt(remain):'없음'}\n\n월 주문 한도(${fmt(mLimit)})를 초과하여 주문할 수 없습니다.\n다음 달 1일부터 다시 주문 가능합니다.`);
        return;
      }
    }
    // ② 하루 전체 잔수 한도 체크 (보너스 쿠폰 적용 시 건너뜀 — 단, 쿠폰 전용 이벤트 중에는 쿠폰도 관리자 한도를 따름)
    const newDrinkQty = cart.reduce((s,i)=>s+i.qty, 0);
    let dailyData = null;
    if (!bypassesLimit || ev) {
      dailyData = await getDailyData();
      const dailyCount = dailyData.count||0;
      const todayLimit = settings.dailyLimit ?? DAILY_DRINK_LIMIT;
      if (dailyCount + newDrinkQty > todayLimit) {
        const remain = todayLimit - dailyCount;
        alert(`⚠️ 오늘 주문 가능한 잔 수 초과\n\n오늘 주문된 잔수: ${dailyCount}잔 / ${todayLimit}잔\n남은 잔수: ${remain>0?remain+'잔':'없음'}\n\n오늘은 더 이상 주문할 수 없습니다.\n내일 다시 시도해주세요.`);
        return;
      }
    }
    // ③ 음료별 개별 하루 판매 한도 체크 (보너스 쿠폰 적용 시 건너뜀 — 단, 이벤트 중에는 적용)
    if (!bypassesLimit || ev) {
      if (!dailyData) dailyData = await getDailyData();
      const drinkCounts = dailyData.drinkCounts||{};
      for (const item of cart) {
        const maxForDrink = item.drink.dailyMax || 0;
        if (maxForDrink > 0) {
          const used = drinkCounts[item.drink.name] || 0;
          if (used + item.qty > maxForDrink) {
            const remain = Math.max(0, maxForDrink - used);
            alert(`⚠️ '${item.drink.name}' 오늘 판매 한도 초과\n\n오늘 판매된 수량: ${used}잔 / ${maxForDrink}잔\n남은 수량: ${remain>0?remain+'잔':'없음'}\n\n해당 메뉴는 오늘 더 이상 주문할 수 없습니다.`);
            return;
          }
        }
      }
    }
    const order = { id:Date.now(), name:info.name, location:info.location, extraRequest:info.extraRequest||'', deliveryDate:info.deliveryDate, deliveryTime:info.deliveryTime, deliveryLabel:info.deliveryLabel, items:cart.map(i=>({name:i.drink.name,size:i.selectedSize.label,qty:i.qty,options:Object.values(i.optionChoices),price:i.totalPrice})), totalPrice:cartTotal, orderTime:new Date().toISOString(), status:"주문완료", bonusCouponCode:bonus?.code||null };
    await pushOrder(userName, order);
    if (bonus) { await redeemCoupon(bonus.code); markCouponUsed(bonus.code); }
    // 이번 달 사용 금액은 별도 누적 없이 주문 기록에서 매번 다시 계산됩니다 (정확성 보장)
    // 하루 잔수는 별도 누적 없이 주문 목록에서 매번 다시 계산됩니다 (정확성 보장)
    const msg = buildAdminMsg(info, cart, cartTotal, settings.school?.name||'');
    if (settings.telegram.enabled && settings.telegram.token) await sendTelegram(settings.telegram.token, settings.telegram.chatId, msg);
    if (settings.kakao.enabled && settings.kakao.accessToken) await sendKakao(settings.kakao.accessToken, msg);
    setCart([]); setOrderModal(false); setSuccessOrder(order); playOrderSound();
  };

  const handleSaveSettings = async (s) => { setSettings(s); await saveStoredSettings(s); notify("설정 저장됨 ✅"); };

  // 주문하기: 미션 이벤트가 켜져 있고 아직 안 했으면 미션 먼저
  // 미션을 마친 기기(게임 완료·스킵·예전에 해 본 기기)에 쿠폰을 순서대로 발급해 주문창에 바로 적용
  const openOrderWithMissionCoupon = async () => {
    if (settings.missionEnabled && settings.missionId) {
      const r = await ensureMissionCoupon(settings.missionId, userName);
      if (r?.code) notify('🎟️ 미션 쿠폰이 주문창에 적용됐어요');
      else if (r?.used) notify('✅ 이 기기는 미션 쿠폰을 이미 사용했어요');
      else if (r?.error) notify('⚠️ ' + r.error);
    }
    setOrderModal(true);
  };
  const handleCheckout = () => {
    if (settings.missionEnabled && settings.missionId && !getMissionDone(settings.missionId)) { setMissionOpen(true); return; }
    openOrderWithMissionCoupon();
  };

  // 미션 게임(iframe)이 보내는 메시지 받기: 쿠폰 요청, 완료
  useEffect(() => {
    const gameOrigin = missionOrigin(settings.missionUrl || INIT_SETTINGS.missionUrl);
    const onMsg = async (e) => {
      if (e.origin !== window.location.origin && e.origin !== gameOrigin) return;
      if (e.data?.missionId !== settings.missionId) return;
      if (e.data.type === 'DAUN_MISSION_EXIT') { setMissionOpen(false); return; } // 게임 안 ✕ 버튼
      if (e.data.type === 'DAUN_COUPON_REQUEST') {
        const r = await issueMissionCoupon(settings.missionId, userName);
        try { e.source?.postMessage({ type: 'DAUN_COUPON', missionId: settings.missionId, ...r }, e.origin); } catch { /* 창이 닫힘 */ }
        return;
      }
      if (e.data.type !== 'DAUN_MISSION_COMPLETE') return;
      setMissionDone(settings.missionId);
      setMissionOpen(false);
      openOrderWithMissionCoupon(); // 스킵으로 끝나도 쿠폰 발급
      try { await addDoc(collection(db,'missionLogs'), { missionId: settings.missionId, userName: userName||'', ...(e.data.result||{}), at: new Date().toISOString() }); }
      catch (err) { console.error('미션 기록 실패', err); }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [settings.missionId, settings.missionUrl, userName]);

  if (booting) return <div style={S.shell}><div style={{...S.phone,display:'flex',alignItems:'center',justifyContent:'center'}}><div style={{textAlign:'center'}}><div style={{fontSize:48}}>🥤</div><div style={{color:'#888',marginTop:10}}>로딩 중...</div>{slowBoot&&<div style={{marginTop:14,fontSize:13,color:'#666',lineHeight:1.6}}>인터넷 연결이 느려요. 잠시만 기다려 주세요.<br/><button onClick={()=>window.location.reload()} style={{marginTop:10,padding:'8px 18px',border:'none',borderRadius:18,background:P,color:'#fff',fontSize:13,fontWeight:700,cursor:'pointer'}}>다시 시도</button></div>}</div></div></div>;
  // 🏖️ 휴무 모드: 손님에게는 안내 화면만. 관리자는 ⚙️ → 비밀번호로 들어가 평소처럼 관리
  const inAdmin = isAdmin && (screen==='admin' || screen==='adminEdit');
  if (closedActive(settings) && !inAdmin) return (
    <div style={S.shell}><div style={S.phone}>
      <ClosedScreen info={closedInfo(settings)} schoolName={settings.school?.name||'Cafe Daun'} onAdmin={()=>{ if(!freshSettings){ notify('설정을 불러오는 중이에요. 잠시 후 다시 눌러 주세요'); return; } setAdminLoginModal(true); }} />
      {adminLoginModal && <AdminLoginModal correctPassword={settings.adminPassword||"admin1234"} onSuccess={()=>{setAdminLoginModal(false);setIsAdmin(true);setAdminTab("orders");setScreen("admin");}} onCancel={()=>setAdminLoginModal(false)} />}
      {toast && <div style={S.toast}>{toast}</div>}
    </div></div>
  );
  if (settings.quizEnabled && !quizPassed && !inAdmin) return <div style={S.shell}><div style={S.phone}><QuizConsentScreen title={settings.quizTitle} questions={settings.quizQuestions} consentText={settings.consentText} onPass={()=>{ setQuizPassedStore(); setQuizPassed(true); }} /></div></div>;
  if (!userName && !inAdmin) return <div style={S.shell}><div style={S.phone}><LoginScreen onLogin={handleLogin} /></div></div>;
  if (successOrder) return <div style={S.shell}><div style={S.phone}><OrderSuccessScreen order={successOrder} xmas={xmas} snow={settings.xmasSnow !== false && !snowOff} onDone={()=>{setSuccessOrder(null);setScreen("home");}} /></div></div>;

  return (
    <div style={S.shell}>
      <div style={(xmas && !['admin','adminEdit'].includes(screen)) ? {...S.phone,background:'linear-gradient(180deg,#e6effa 0%,#f3f7fc 60%,#fbfdff 100%)'} : S.phone}>
        {screen==="home"     && <HomeScreen school={settings.school} banner={settings.banner} categories={cats.filter(c=>c.visible)} onSelect={cat=>{setSelCat(cat);setScreen("list");}} onAdmin={()=>{ if(!freshSettings){ notify('설정을 불러오는 중이에요. 잠시 후 다시 눌러 주세요'); return; } if(isAdmin){setAdminTab("drinks");setScreen("admin");}else{setAdminLoginModal(true);} }} cartCount={cartCount} onCart={()=>setScreen("cart")} userName={userName} onHistory={()=>setScreen("history")} dailyLimit={settings.dailyLimit??15} deliveryHours={settings.deliveryHours} monthlyLimit={monthlyLimitOf(settings)} limitSettings={settings} xmas={xmas ? settings : null} snowOff={snowOff} onToggleSnow={toggleSnow} />}
        {screen==="list"     && <ListScreen category={selCat} drinks={drinks.filter(d=>{ if(d.visible===false) return false; if(!selCat) return true; if(selCat.label?.includes('추천')||selCat.icon==='⭐') return d.featured===true||d.categoryId===selCat.id; return d.categoryId===selCat.id; })} onBack={()=>setScreen("home")} onSelect={d=>{setSelDrink(d);setScreen("detail");}} cartCount={cartCount} onCart={()=>setScreen("cart")} />}
        {screen==="detail"   && selDrink && <DetailScreen drink={{...selDrink, sizes: visibleSizes(selDrink, settings)}} onBack={()=>setScreen("list")} onAddToCart={addToCart} qtyLocked={!!couponOnlyStatus(settings)} />}
        {screen==="cart"     && <CartScreen cart={cart} totalPrice={cartTotal} onBack={()=>setScreen("home")} onRemove={id=>setCart(p=>p.filter(i=>i.cartId!==id))} onCheckout={handleCheckout} />}
        {screen==="history"  && <HistoryScreen userName={userName} onBack={()=>setScreen("home")} />}
        {screen==="admin"    && <AdminScreen drinks={drinks} cats={cats} settings={settings} activeTab={adminTab} onTabChange={setAdminTab} onBack={()=>{setScreen("home");setIsAdmin(false);}} onEdit={d=>{setEditDrink(d);setScreen("adminEdit");}} onNew={()=>{setEditDrink(null);setScreen("adminEdit");}} onDelete={async id=>{
  const updated=drinks.filter(d=>d.id!==id);
  const ok=await saveStoredDrinks(updated);
  if(ok){setDrinks(updated);notify("삭제됨");}
  else notify("⚠️ 삭제 실패");
}} onToggleCat={id=>{setCats(p=>{const next=p.map(c=>c.id===id?{...c,visible:!c.visible}:c);saveStoredCats(next);return next;});}} onUpdateCat={(id,u)=>{setCats(p=>{const next=p.map(c=>c.id===id?{...c,...u}:c);saveStoredCats(next);return next;});}} onAddCat={newCat=>{setCats(p=>{const next=[...p,{...newCat,id:Date.now().toString(),visible:true}];saveStoredCats(next);return next;});}} onSaveSettings={handleSaveSettings} onReorder={arr=>{setDrinks(arr);saveStoredDrinks(arr);}} onToggleVisible={id=>{setDrinks(p=>{const next=p.map(d=>d.id===id?{...d,visible:d.visible===false?true:false}:d);saveStoredDrinks(next);return next;});}} onSaveDrinks={()=>saveStoredDrinks(drinks).then(ok=>{})} onOrderDeleted={()=>getDailyCount().then(setDailyCountApp)} onReorderCats={newCats=>{setCats(newCats);saveStoredCats(newCats);}} />}
        {screen==="adminEdit"&& <ErrorBoundary><AdminEditScreen drink={editDrink} cats={cats} onBack={()=>setScreen("admin")} onSave={async d=>{
  const id = d.id || Date.now().toString();
  const drink = {...d, id};
  const updated = d.id ? drinks.map(x=>x.id===d.id?drink:x) : [...drinks, drink];
  const ok = await saveStoredDrinks(updated);
  if(ok) {
    setDrinks(updated);
    notify("✅ 저장 완료!");
    setScreen("admin");
  } else {
    notify("⚠️ 저장 실패! 네트워크 확인 필요");
  }
}} /></ErrorBoundary>}
        {adminLoginModal && <AdminLoginModal correctPassword={settings.adminPassword||"admin1234"} onSuccess={()=>{setAdminLoginModal(false);setIsAdmin(true);setAdminTab("drinks");setScreen("admin");}} onCancel={()=>setAdminLoginModal(false)} />}
        {orderModal && <OrderModal monthlyLimit={monthlyLimitOf(settings)} totalPrice={cartTotal} userName={userName} deliveryHours={settings.deliveryHours} dailyLimit={settings.dailyLimit??15} slotLimit={settings.slotLimit??3} orderStartEnabled={settings.orderStartEnabled} orderStartTime={settings.orderStartTime} onCancel={()=>setOrderModal(false)} onConfirm={handleOrder} cart={cart} couponOnly={couponOnlyStatus(settings)} takeoutOnly={isTakeoutOnly(settings)} missionCoupon={settings.missionEnabled ? getSavedMissionCoupon(settings.missionId) : null} />}
        {missionOpen && (
          <div style={{position:'fixed',inset:0,zIndex:1000,background:'#fff',display:'flex',flexDirection:'column'}}>
            <iframe src={missionSrc(settings.missionUrl||INIT_SETTINGS.missionUrl, settings.missionId)} title="장애이해 미션" allow="autoplay; clipboard-write" style={{flex:1,border:0,width:'100%',height:'100%'}} />
          </div>
        )}
        {toast && <div style={S.toast}>{toast}</div>}
        {xmas && !['admin','adminEdit'].includes(screen) && !missionOpen && <XmasGarland />}
        {xmas && settings.xmasSnow !== false && !snowOff && screen !== 'admin' && screen !== 'adminEdit' && !missionOpen && <Snowfall />}
        {xmas && settings.xmasIntro !== false && showIntro && <XmasIntro schoolName={settings.school?.name || 'Cafe Daun'} onDone={()=>setShowIntro(false)} />}
        {!["detail","adminEdit","admin"].includes(screen) && (()=>{
          const dlimit=settings.dailyLimit??15;
          const dRemain=dlimit-dailyCountApp;
          const dPct=Math.min(100,Math.round(dailyCountApp/dlimit*100));
          return (
            <div style={{background:dRemain<=0?'#ffebee':dRemain<=3?'#fff3e0':PLIGHT,padding:'8px 16px',borderTop:'1px solid rgba(0,0,0,0.06)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
                <span style={{fontSize:11,fontWeight:700,color:'#555'}}>🧋 오늘 주문 현황</span>
                <span style={{fontSize:11,fontWeight:800,color:dRemain<=0?'#c62828':dRemain<=3?'#e65100':P}}>{dailyCountApp}잔 / {dlimit}잔</span>
              </div>
              <div style={{background:'rgba(0,0,0,0.08)',borderRadius:3,height:4}}>
                <div style={{width:`${dPct}%`,height:'100%',borderRadius:3,background:dRemain<=0?'#c62828':dRemain<=3?'#e65100':P,transition:'width 0.5s'}} />
              </div>
              {dRemain<=0&&<div style={{fontSize:10,color:'#c62828',marginTop:3}}>⚠️ 오늘 주문 마감</div>}
            </div>
          );
        })()}
        {!["detail","adminEdit","admin"].includes(screen) && <BottomNav screen={screen} setScreen={setScreen} cartCount={cartCount} />}
      </div>
    </div>
  );
}

// ─── ADMIN LOGIN MODAL ────────────────────────────────────────
function AdminLoginModal({ correctPassword, onSuccess, onCancel }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const submit = () => {
    if (pw === correctPassword) { onSuccess(); }
    else { setErr("비밀번호가 틀렸습니다"); setPw(""); }
  };
  return (
    <div style={S.overlay}>
      <div style={{background:'#fff',borderRadius:20,padding:'28px 24px',width:280,margin:'auto',boxShadow:'0 10px 40px rgba(0,0,0,0.2)'}}>
        <div style={{textAlign:'center',marginBottom:20}}>
          <div style={{fontSize:36}}>🔐</div>
          <div style={{fontSize:17,fontWeight:800,color:'#111',marginTop:8}}>관리자 인증</div>
          <div style={{fontSize:12,color:'#888',marginTop:4}}>관리자 비밀번호를 입력하세요</div>
        </div>
        <input type="password" value={pw} onChange={e=>{setPw(e.target.value);setErr("");}} onKeyDown={e=>e.key==='Enter'&&submit()} placeholder="비밀번호 입력" autoFocus style={{...S.mInput,textAlign:'center',letterSpacing:4}} />
        {err&&<div style={{color:'#e53935',fontSize:13,marginBottom:10,textAlign:'center'}}>⚠️ {err}</div>}
        <div style={{display:'flex',gap:10}}>
          <button onClick={onCancel} style={{flex:1,height:46,borderRadius:23,border:'1.5px solid #ddd',background:'#f5f5f5',fontSize:15,fontWeight:700,cursor:'pointer',color:'#333'}}>취소</button>
          <button onClick={submit} style={{flex:1,height:46,borderRadius:23,border:'none',background:P,color:'#fff',fontSize:15,fontWeight:700,cursor:'pointer'}}>확인</button>
        </div>
      </div>
    </div>
  );
}

// ─── QUIZ + CONSENT (첫 화면) ─────────────────────────────────
function QuizConsentScreen({ title, questions=[], consentText, onPass }) {
  const [picked,setPicked] = useState({});
  const [checked,setChecked] = useState(false);
  const [tried,setTried] = useState(false);
  const qs = questions.filter(x=>x && x.q && (x.options||[]).filter(Boolean).length>=2);
  const allAnswered = qs.every((_,i)=>picked[i]!==undefined);
  const allCorrect = qs.every((x,i)=>picked[i]===x.answer);
  const needConsent = !!(consentText && consentText.trim());
  const canGo = allAnswered && (!needConsent || checked);
  const go = () => {
    setTried(true);
    if (!allCorrect) { setPicked(p=>{ const n={...p}; qs.forEach((x,i)=>{ if(n[i]!==x.answer) delete n[i]; }); return n; }); return; }
    if (needConsent && !checked) return;
    onPass();
  };
  return (
    <div style={{flex:1,overflowY:'auto',padding:'28px 22px 32px',background:'#fff'}}>
      <div style={{textAlign:'center',marginBottom:20}}>
        <div style={{fontSize:48}}>📋</div>
        <div style={{fontSize:20,fontWeight:800,color:P,marginTop:8}}>{title||'이용 안내'}</div>
        <div style={{fontSize:13,color:'#888',marginTop:6,lineHeight:1.6}}>간단한 퀴즈를 풀고 동의하면<br/>주문을 시작할 수 있어요</div>
      </div>
      {qs.map((x,i)=>(
        <div key={i} style={{background:'#f8f8f8',borderRadius:14,padding:14,marginBottom:12}}>
          <div style={{fontSize:14,fontWeight:700,marginBottom:10,lineHeight:1.5}}>Q{i+1}. {x.q}</div>
          {(x.options||[]).map((o,oi)=>o?(
            <button key={oi} onClick={()=>setPicked(p=>({...p,[i]:oi}))} style={{display:'block',width:'100%',textAlign:'left',padding:'11px 12px',marginBottom:6,borderRadius:10,border:`1.5px solid ${picked[i]===oi?P:'#ddd'}`,background:picked[i]===oi?PLIGHT:'#fff',color:'#222',fontSize:14,cursor:'pointer',fontWeight:picked[i]===oi?700:400}}>{o}</button>
          ):null)}
        </div>
      ))}
      {tried&&!allCorrect&&<div style={{fontSize:13,color:'#e53935',textAlign:'center',marginBottom:10,fontWeight:700}}>틀린 문제가 있어요. 다시 선택해 보세요! 🙂</div>}
      {needConsent&&(
        <div onClick={()=>setChecked(c=>!c)} style={{display:'flex',alignItems:'flex-start',gap:10,padding:14,borderRadius:14,border:`1.5px solid ${checked?P:'#ddd'}`,background:checked?PLIGHT:'#fff',marginBottom:16,cursor:'pointer'}}>
          <div style={{width:22,height:22,borderRadius:6,border:`2px solid ${checked?P:'#bbb'}`,background:checked?P:'#fff',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,flexShrink:0,marginTop:1}}>{checked?'✓':''}</div>
          <div style={{fontSize:13,lineHeight:1.6,color:'#333'}}>{consentText}</div>
        </div>
      )}
      <button onClick={go} disabled={!canGo} style={{width:'100%',height:50,borderRadius:25,border:'none',background:canGo?P:'#e0e0e0',color:'#fff',fontSize:16,fontWeight:700,cursor:canGo?'pointer':'default'}}>확인하고 계속하기 →</button>
    </div>
  );
}

// ─── LOGIN ────────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [name,setName] = useState("");
  const go = () => { if(name.trim()) onLogin(name.trim()); };
  return (
    <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:32,background:'#fff'}}>
      <div style={{fontSize:64}}>🥤</div>
      <div style={{fontSize:22,fontWeight:800,color:P,marginTop:16}}>다운고 음료 주문</div>
      <div style={{fontSize:13,color:'#888',marginTop:6,marginBottom:36,textAlign:'center',lineHeight:1.7}}>이름을 입력하면 주문 내역이<br/>개인별로 저장됩니다</div>
      <input value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&go()} placeholder="이름 입력 (예: 홍길동)" autoFocus style={{...S.mInput,textAlign:'center',fontSize:16}} />
      <button onClick={go} disabled={!name.trim()} style={{width:'100%',height:50,borderRadius:25,border:'none',background:name.trim()?P:'#e0e0e0',color:'#fff',fontSize:16,fontWeight:700,cursor:name.trim()?'pointer':'default'}}>시작하기 →</button>
    </div>
  );
}

// ─── HOME ─────────────────────────────────────────────────────
function HomeScreen({ school, banner, categories, onSelect, onAdmin, cartCount, onCart, userName, onHistory, dailyLimit=15, deliveryHours={}, monthlyLimit=null, limitSettings={}, xmas=null, snowOff=false, onToggleSnow }) {
  // 이번 달 바우처(월 주문 한도) 사용액: 홈에 올 때마다 주문 기록에서 다시 계산
  const [mUsed, setMUsed] = useState(null);
  useEffect(() => { let alive = true; getMonthlyUsed(userName).then(v => { if (alive) setMUsed(v); }); return () => { alive = false; }; }, [userName]);
  const icon = school?.icon || '🏫';
  const schoolName = school?.name || '학교 음료 주문';
  const nameColor = school?.nameColor || P;
  const fontOpt = FONT_OPTIONS.find(f=>f.id===(school?.fontId||'noto')) || FONT_OPTIONS[0];
  const bannerImg = banner?.image;
  const X = !!xmas; // 크리스마스: 밤하늘 배경 + 유리 느낌 카드 + 아래 눈 마을
  return (
    <div style={X ? {...S.screen,position:'relative',background:'linear-gradient(180deg,#0e1f42 0%,#1b3766 55%,#2d5488 100%)'} : S.screen}>
      {X && <XmasVillage />}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:X?'20px 20px 6px':'10px 20px 6px',position:'relative',zIndex:1}}>
        <div>
          <div style={{fontSize:18,fontWeight:800,color:X?'#fff':nameColor,fontFamily:fontOpt.value,textShadow:X?'0 0 10px rgba(255,213,74,0.45)':'none'}}>{icon} {schoolName}</div>
          <div style={{fontSize:11,color:X?'rgba(255,255,255,0.75)':'#888'}}>안녕하세요, {userName}님 {X?'🎅':'👋'}</div>
        </div>
        <div style={{display:'flex',gap:8}}>
          {xmas && xmas.xmasSnow !== false && <button onClick={onToggleSnow} aria-label={snowOff?'눈 켜기':'눈 끄기'} title={snowOff?'눈 켜기':'눈 끄기'} style={{...S.iconBtn,opacity:snowOff?0.45:1}}>❄️</button>}
          {cartCount>0 && <button onClick={onCart} style={{...S.iconBtn,position:'relative'}}>🛒<span style={S.badge}>{cartCount}</span></button>}
          <button onClick={onAdmin} style={S.iconBtn}>⚙️</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:'auto',minHeight:0,position:'relative',zIndex:1,paddingBottom:X?120:0}}>
        {/* 배너 */}
        {xmas ? (
        <div style={{margin:'10px 16px 14px',borderRadius:18,overflow:'hidden',position:'relative',minHeight:120,flexShrink:0,background:'#0d1b3d',border:'1px solid rgba(255,255,255,0.18)',boxShadow:'0 6px 18px rgba(0,0,0,0.35)'}}>
          <XmasBannerScene />
          <div style={{padding:'22px 20px 26px',color:'#fff',position:'relative',zIndex:1,display:'flex',alignItems:'center'}}>
            <div style={{flex:1,textShadow:'0 1px 5px rgba(0,0,0,0.65)'}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:1.5,color:'#ffd54a',marginBottom:4}}>CHRISTMAS EDITION</div>
              <div style={{fontSize:19,fontWeight:800,lineHeight:1.35}}>{xmas.xmasHeadline || XMAS_DEFAULTS.xmasHeadline}</div>
              <div style={{fontSize:12,marginTop:6,opacity:0.92}}>{xmas.xmasSubtext || XMAS_DEFAULTS.xmasSubtext}</div>
            </div>
            <XmasMug />
          </div>
        </div>
        ) : (
        <div style={{margin:'10px 16px',borderRadius:18,background:`linear-gradient(135deg,${P},${PGRAD})`,overflow:'hidden',position:'relative',minHeight:110,flexShrink:0}}>
          <BannerFx banner={banner} themeColor={P} />
          {bannerImg && <img src={bannerImg} alt="" onError={e=>e.target.style.display='none'} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',opacity:0.25}} />}
          <div style={{padding:'18px 22px',color:'#fff',position:'relative',zIndex:1,display:'flex',alignItems:'center'}}>
            <div style={{flex:1}}>
              <div style={{fontSize:banner?.serviceLabelStyle?.size||12,opacity:0.85,marginBottom:4,color:banner?.serviceLabelStyle?.color||'rgba(255,255,255,0.9)',fontWeight:banner?.serviceLabelStyle?.bold?800:400,fontStyle:banner?.serviceLabelStyle?.italic?'italic':'normal',textDecoration:banner?.serviceLabelStyle?.underline?'underline':'none'}}>{banner?.serviceLabel||'음료 주문 서비스'}</div>
              <div style={{fontSize:19,fontWeight:800,lineHeight:1.35}}>{banner?.headline || `${schoolName} 음료를 주문하세요 🍹`}</div>
              <div style={{fontSize:banner?.subtextStyle?.size||12,marginTop:6,opacity:0.85,color:banner?.subtextStyle?.color||'rgba(255,255,255,0.85)',fontWeight:banner?.subtextStyle?.bold?700:400,fontStyle:banner?.subtextStyle?.italic?'italic':'normal',textDecoration:banner?.subtextStyle?.underline?'underline':'none'}}>{banner?.subtext || '매일 신선하게 준비됩니다'}</div>
            </div>
            <BannerDrink id={banner?.drinkIcon} />
          </div>
        </div>
        )}
        <button onClick={onHistory} style={{margin:'0 16px 12px',padding:'11px 16px',background:X?'rgba(255,255,255,0.12)':'#f0faf4',border:X?'1px solid rgba(255,255,255,0.22)':`1px solid ${P}30`,borderRadius:12,display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',width:'calc(100% - 32px)'}}>
          <div style={{display:'flex',alignItems:'center',gap:8}}><span>📋</span><span style={{fontSize:14,fontWeight:600,color:X?'#fff':P}}>내 주문 내역 보기</span></div>
          <span style={{color:X?'#fff':'#555',fontSize:18}}>›</span>
        </button>

        {(()=>{ // 내 바우처 카드
          const X2=X; const box={margin:'0 16px 14px',padding:'12px 16px',borderRadius:12,background:X2?'rgba(255,255,255,0.12)':PLIGHT,border:X2?'1px solid rgba(255,255,255,0.22)':`1px solid ${P}30`};
          const tc=X2?'#fff':'#333', sub=X2?'rgba(255,255,255,0.75)':'#888';
          const used=mUsed??0; const month=new Date().getMonth()+1;
          if (!monthlyLimit) return (
            <div style={box}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:14,fontWeight:700,color:tc}}>💳 {month}월 바우처</span>
                <span style={{fontSize:13,fontWeight:800,color:X2?'#ffd54a':P}}>한도 해제 중 🎉</span>
              </div>
              <div style={{fontSize:12,color:sub,marginTop:4}}>{limitSettings.monthlyLimitMode==='period'&&limitSettings.monthlyLimitOffEnd?`${limitSettings.monthlyLimitOffEnd.slice(5).replace('-','/')}까지 금액 제한 없이 주문할 수 있어요`:'지금은 금액 제한 없이 주문할 수 있어요'} · 이번 달 사용 {mUsed==null?'…':fmt(used)}</div>
            </div>
          );
          const remain=Math.max(0,monthlyLimit-used); const pct=Math.min(100,Math.round(used/monthlyLimit*100));
          const col=remain<=0?'#e53935':remain<3000?'#fb8c00':(X2?'#7ee2a8':P);
          return (
            <div style={box}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <span style={{fontSize:14,fontWeight:700,color:tc}}>💳 {month}월 바우처</span>
                <span style={{fontSize:13,fontWeight:800,color:col}}>{mUsed==null?'확인 중…':`남은 금액 ${fmt(remain)}`}</span>
              </div>
              <div style={{background:X2?'rgba(255,255,255,0.2)':'rgba(0,0,0,0.08)',borderRadius:4,height:7}}>
                <div style={{width:`${mUsed==null?0:pct}%`,height:'100%',borderRadius:4,background:col,transition:'width 0.5s'}} />
              </div>
              <div style={{fontSize:11,color:sub,marginTop:5}}>사용 {mUsed==null?'…':fmt(used)} / {fmt(monthlyLimit)}{remain<=0&&mUsed!=null?' · 이번 달 한도를 다 썼어요':''}</div>
            </div>
          );
        })()}

        <div style={{padding:'4px 20px 10px',fontSize:15,fontWeight:700,color:X?'#fff':'#222'}}>{X?'🎄 카테고리':'카테고리'}</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,padding:'0 16px 16px'}}>
          {categories.map(cat => (
            <button key={cat.id} onClick={()=>onSelect(cat)} style={{background:X?'rgba(255,255,255,0.12)':'#f8f8f8',border:X?'1px solid rgba(255,255,255,0.2)':'none',borderTop:X?'3px solid rgba(255,255,255,0.85)':'none',borderRadius:14,padding:'14px 4px',display:'flex',flexDirection:'column',alignItems:'center',cursor:'pointer',color:'#111',backdropFilter:X?'blur(2px)':'none'}}>
              <div style={{fontSize:30,marginBottom:5}}>{cat.icon}</div>
              <div style={{fontSize:12,fontWeight:600,color:X?'#fff':'#333'}}>{cat.label}</div>
            </button>
          ))}
          <button onClick={()=>onSelect(null)} style={{background:`linear-gradient(135deg,${P},${PGRAD})`,border:'none',borderRadius:14,padding:'14px 4px',display:'flex',flexDirection:'column',alignItems:'center',cursor:'pointer'}}>
            <div style={{fontSize:30,marginBottom:5}}>📋</div>
            <div style={{fontSize:12,fontWeight:600,color:'#fff'}}>전체</div>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── LIST ─────────────────────────────────────────────────────
function ListScreen({ category, drinks, onBack, onSelect, cartCount, onCart }) {
  const [drinkCounts, setDrinkCounts] = useState({});
  useEffect(()=>{ getDailyData().then(d=>setDrinkCounts(d.drinkCounts||{})); },[]);
  const isSoldOut = (d) => d.dailyMax>0 && (drinkCounts[d.name]||0)>=d.dailyMax;
  return (
    <div style={S.screen}>
      <div style={S.navBar}><button onClick={onBack} style={S.backBtn}>‹</button><span style={S.navTitle}>{category?category.label:"전체 메뉴"}</span><button onClick={onCart} style={{...S.iconBtn,position:'relative'}}>🛒{cartCount>0&&<span style={S.badge}>{cartCount}</span>}</button></div>
      <div style={{flex:1,overflowY:'auto',minHeight:0}}>
        {drinks.length===0&&<div style={S.empty}>등록된 음료가 없습니다</div>}
        {drinks.map(d=>(
          <button key={d.id} onClick={()=>!isSoldOut(d)&&onSelect(d)} style={{width:'100%',background:'none',border:'none',borderBottom:'1px solid #f5f5f5',display:'flex',alignItems:'center',padding:'14px 16px',cursor:isSoldOut(d)?'not-allowed':'pointer',gap:14,textAlign:'left',color:'#111',opacity:isSoldOut(d)?0.5:1}}>
            <DrinkImg src={d.image} alt={d.name} style={{width:80,height:80,borderRadius:50,objectFit:'cover',background:'#f5f5f5',flexShrink:0}} />
            <div style={{flex:1}}>
              {d.tagsEnabled!==false&&d.tags?.length>0&&<div style={{display:'flex',gap:4,marginBottom:4}}>{d.tags.map(t=><span key={t} style={{fontSize:10,fontWeight:700,padding:'2px 7px',borderRadius:6,background:d.tagStyle?.bg||'#fff3e0',color:d.tagStyle?.text||'#e65100'}}>{d.tagLabel||t}</span>)}</div>}
              <div style={{fontSize:15,fontWeight:700,color:'#111'}}>{d.name}</div>
              <div style={{fontSize:12,color:'#999',marginTop:1}}>{d.nameEn}</div>
              <div style={{fontSize:14,fontWeight:700,color:P,marginTop:4}}>{fmt(d.price)}</div>
            </div>
            <span style={{fontSize:22,color:'#ccc'}}>›</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── DETAIL ───────────────────────────────────────────────────
function DetailScreen({ drink, onBack, onAddToCart, qtyLocked=false }) {
  const [selSz,setSelSz]=useState(drink.sizes[0]);
  const [qty,setQty]=useState(1);
  const [opts,setOpts]=useState(()=>Object.fromEntries(drink.options.map(o=>[o.id,o.default])));
  const total=(drink.price+selSz.price)*qty;
  return (
    <div style={{...S.screen,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <div style={{flex:1,overflowY:'auto',minHeight:0,paddingBottom:8}}>
      <div style={{height:240,background:'#f8f8f8',position:'relative',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
        <button onClick={onBack} style={{position:'absolute',top:12,left:12,background:'rgba(255,255,255,0.9)',border:'none',borderRadius:50,width:36,height:36,fontSize:24,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'#333'}}>‹</button>
        <DrinkImg src={drink.image} alt={drink.name} style={{width:180,height:180,objectFit:'cover',borderRadius:20}} />
      </div>
      <div style={{padding:'16px 20px'}}>
        {drink.tagsEnabled!==false&&drink.tags?.length>0&&<div style={{display:'flex',gap:4,marginBottom:6}}>{drink.tags.map(t=><span key={t} style={{fontSize:10,fontWeight:700,padding:'2px 7px',borderRadius:6,background:drink.tagStyle?.bg||'#fff3e0',color:drink.tagStyle?.text||'#e65100'}}>{drink.tagLabel||t}</span>)}</div>}
        <div style={{fontSize:22,fontWeight:800}}>{drink.name}</div>
        <div style={{fontSize:13,color:'#999',marginTop:2}}>{drink.nameEn}</div>
        <div style={{fontSize:13,color:'#666',marginTop:8,lineHeight:1.55}}>{drink.description}</div>
        <div style={{padding:'14px 0 8px',fontSize:15,fontWeight:700}}>컵 선택</div>
        <div style={{display:'flex',gap:10}}>
          {drink.sizes.map(sz=>(
            <button key={sz.label} onClick={()=>setSelSz(sz)} style={{flex:1,border:`2px solid ${selSz.label===sz.label?P:'#e0e0e0'}`,borderRadius:14,padding:'10px 4px',background:selSz.label===sz.label?'#f0faf4':'none',display:'flex',flexDirection:'column',alignItems:'center',cursor:'pointer',gap:2}}>
              <span style={{fontSize:22}}>🥤</span><div style={{fontWeight:700,fontSize:14,color:selSz.label===sz.label?P:'#333'}}>{sz.label}</div>
              <div style={{fontSize:11,color:'#888'}}>{sz.ml}ml</div>
              {sz.price>0&&<div style={{fontSize:10,color:P}}>+{fmt(sz.price)}</div>}
            </button>
          ))}
        </div>
        {drink.options.length>0&&<>
          <div style={{padding:'14px 0 8px',fontSize:15,fontWeight:700}}>퍼스널 옵션</div>
          {drink.options.map(opt=>(
            <div key={opt.id} style={{marginBottom:14}}>
              <div style={{fontSize:14,fontWeight:600,marginBottom:8}}>{opt.label}</div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                {opt.choices.map(c=><button key={c} onClick={()=>setOpts(p=>({...p,[opt.id]:c}))} style={{border:`1.5px solid ${opts[opt.id]===c?P:'#ddd'}`,borderRadius:20,padding:'6px 14px',fontSize:12,cursor:'pointer',background:opts[opt.id]===c?P:'#fff',color:opts[opt.id]===c?'#fff':'#555'}}>{c}</button>)}
              </div>
            </div>
          ))}
        </>}
      </div>
      </div>
      {/* 하단 고정 액션바 */}
      <div style={{flexShrink:0,background:'#fff',padding:'10px 16px',borderTop:'1px solid #f0f0f0',display:'flex',gap:10,alignItems:'center'}}>
        <button style={{width:46,height:46,borderRadius:50,border:'1.5px solid #ddd',background:'#fff',fontSize:20,cursor:'pointer',color:'#e53935',flexShrink:0}}>♡</button>
        <div style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
          <button onClick={()=>setQty(q=>Math.max(1,q-1))} style={{width:32,height:32,borderRadius:50,border:'1.5px solid #ccc',background:'#f5f5f5',fontSize:18,cursor:'pointer',color:'#333',display:'flex',alignItems:'center',justifyContent:'center'}}>−</button>
          <span style={{fontSize:15,fontWeight:700,minWidth:20,textAlign:'center'}}>{qty}</span>
          <button onClick={()=>!qtyLocked&&setQty(q=>q+1)} disabled={qtyLocked} aria-label={qtyLocked?'이벤트 중에는 1잔만 주문할 수 있어요':'수량 늘리기'} style={{width:32,height:32,borderRadius:50,border:'1.5px solid #ccc',background:'#f5f5f5',fontSize:18,cursor:qtyLocked?'not-allowed':'pointer',color:qtyLocked?'#ccc':'#333',opacity:qtyLocked?0.5:1,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        </div>
        <button onClick={onBack} style={{flex:1,height:46,borderRadius:24,border:'1.5px solid #ddd',background:'#fff',fontSize:15,fontWeight:700,cursor:'pointer',color:'#333'}}>닫기</button>
        <button onClick={()=>onAddToCart({drink,selectedSize:selSz,optionChoices:opts,qty,totalPrice:total})} style={{flex:2,height:46,borderRadius:24,border:'none',background:P,color:'#fff',fontSize:15,fontWeight:700,cursor:'pointer'}}>담기 {fmt(total)}</button>
      </div>
    </div>
  );
}

// ─── CART ─────────────────────────────────────────────────────
function CartScreen({ cart, totalPrice, onBack, onRemove, onCheckout }) {
  return (
    <div style={S.screen}>
      <div style={S.navBar}><button onClick={onBack} style={S.backBtn}>‹</button><span style={S.navTitle}>Cart</span><span style={{width:36}}/></div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,padding:'0 16px'}}>
        {cart.length===0&&<div style={S.empty}>Cart가 비어있습니다 🛒</div>}
        {cart.map(item=>(
          <div key={item.cartId} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderBottom:'1px solid #f5f5f5'}}>
            <DrinkImg src={item.drink.image} alt="" style={{width:60,height:60,borderRadius:12,objectFit:'cover',background:'#f5f5f5'}} />
            <div style={{flex:1}}>
              <div style={{fontWeight:700,fontSize:14}}>{item.drink.name}</div>
              <div style={{fontSize:12,color:'#888',marginTop:2}}>{item.selectedSize.label} · {Object.values(item.optionChoices).join(' · ')}</div>
              <div style={{fontSize:13,color:P,fontWeight:700,marginTop:2}}>{fmt(item.totalPrice)} × {item.qty}</div>
            </div>
            <button onClick={()=>onRemove(item.cartId)} style={{background:'none',border:'none',color:'#ccc',fontSize:18,cursor:'pointer'}}>✕</button>
          </div>
        ))}
      </div>
      {cart.length>0&&(
        <div style={{padding:16,borderTop:'1px solid #f0f0f0',flexShrink:0}}>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:12}}>
            <span style={{fontSize:15,fontWeight:600}}>합계</span>
            <span style={{fontSize:20,fontWeight:800,color:P}}>{fmt(totalPrice)}</span>
          </div>
          <button onClick={onCheckout} style={{width:'100%',height:50,borderRadius:24,border:'none',background:P,color:'#fff',fontSize:16,fontWeight:700,cursor:'pointer'}}>주문하기</button>
        </div>
      )}
    </div>
  );
}

// ─── ORDER MODAL ──────────────────────────────────────────────
function OrderModal({ monthlyLimit=MONTHLY_LIMIT, totalPrice, userName, deliveryHours, dailyLimit=15, slotLimit=3, orderStartEnabled=false, orderStartTime="08:00", onCancel, onConfirm, cart, couponOnly=null, takeoutOnly=false, missionCoupon=null }) {
  const [dailyCount, setDailyCount] = useState(0);
  const [slotCounts, setSlotCounts] = useState({});
  // 주문창을 열어 둔 동안에도 15초마다 남은 자리를 새로 받아 옴 (다른 사람 주문 반영)
  useEffect(() => {
    let alive = true;
    const load = () => getDailyData().then(d=>{ if(!alive) return; setDailyCount(d.count||0); setSlotCounts(d.slotCounts||{}); });
    load(); const iv = setInterval(load, 15000);
    return () => { alive = false; clearInterval(iv); };
  }, []);
  const [monthlyUsed, setMonthlyUsed] = useState(0);
  const newQty = cart ? cart.reduce((s,i)=>s+i.qty,0) : 0;
  // 잔 수 기준: 이번 주문의 잔 수가 남은 자리에 다 들어가야 고를 수 있음
  const slotRemain = (t) => Math.max(0, slotLimit - (slotCounts[t]||0));
  const isSlotFull = (t) => slotLimit>0 && slotRemain(t) < Math.max(1, newQty);
  const dailyRemain = dailyLimit - dailyCount;
  const isBeforeStart = (() => {
    if (couponOnly || !orderStartEnabled || !orderStartTime) return false;
    const n = new Date(); const [sh,sm] = orderStartTime.split(':').map(Number);
    return (n.getHours()*60+n.getMinutes()) < (sh*60+sm);
  })();
  const dates = getDeliveryDates();
  const [name,setName]=useState(userName);
  const [location,setLocation]=useState("");
  const [extraRequest,setExtraRequest]=useState("");
  const [date,setDate]=useState(dates[0]);
  const [isTakeout, setIsTakeout] = useState(takeoutOnly); // 테이크아웃 전용 날에는 처음부터 테이크아웃
  const dw = takeoutOnly ? '수령' : '배달'; // 테이크아웃 전용 날에는 '배달' 대신 '수령'으로 표시
  // 쿠폰: ① 보너스(한도 초과 허용) ② 운영시간 초월(시간+한도 모두 허용) — 서로 독립적으로 발급/적용
  // 보너스 쿠폰 — 입력칸 하나, 코드의 종류(type)에 따라 자동으로 풀어주는 범위가 달라짐
  const [bonusInput,setBonusInput]=useState(missionCoupon||''); // 미션 쿠폰이 있으면 미리 입력
  const [bonusState,setBonusState]=useState(null); // null | {ok,message,code,type}
  const [bonusChecking,setBonusChecking]=useState(false);
  const applyBonusCoupon=async()=>{ if(!bonusInput.trim())return; setBonusChecking(true); setBonusState(await checkCoupon(bonusInput)); setBonusChecking(false); };
  const clearBonusCoupon=()=>{ setBonusState(null); setBonusInput(''); };
  // 미션 쿠폰이 준비돼 있으면 [적용]을 누르지 않아도 바로 적용
  useEffect(()=>{ if(missionCoupon) applyBonusCoupon(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bonusApplied = bonusState?.ok===true;
  const bonusType = bonusState?.type; // 'limit' | 'all'
  const bonusBypassesTime = bonusApplied && bonusType==='all';
  const bonusBypassesLimit = bonusApplied && (bonusType==='all' || bonusType==='limit');
  // 슬롯(10분당 주문 수) 한도를 건너뛰는지: 쿠폰 전용 이벤트 중에는 어떤 쿠폰도 건너뛰지 못함
  const slotBypass = bonusBypassesTime && !couponOnly;

  const isToday=date.value===dates[0].value;
  const rawSlots=couponOnly ? getCouponOnlySlots(couponOnly) : getTimeSlotsForDay(deliveryHours[date.dow], isToday);
  // 운영시간 초월(전체 허용) 보너스 쿠폰 적용 시: 휴무·마감과 무관하게 전체 시간대를 선택 가능하게 함
  const slots = !couponOnly && bonusBypassesTime && rawSlots.length===0 ? ALL_TIME_OPTIONS : rawSlots;
  const [time,setTime]=useState(()=>{ const s=couponOnly?getCouponOnlySlots(couponOnly):getTimeSlotsForDay(deliveryHours[dates[0].dow],true); return s[0]||''; });
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  // 시간대가 비어있다가 쿠폰 적용으로 슬롯이 새로 생기면 기본 시간을 채워줌
  useEffect(()=>{ if(!time && slots.length>0) setTime(slots[0]); }, [bonusBypassesTime, slots.length]);
  // 이벤트 중 처음 골라진 시간이 이미 마감이면 비어 있는 첫 시간으로 옮김
  useEffect(()=>{ if(couponOnly && time && isSlotFull(time)){ const f=slots.find(t=>!isSlotFull(t)); if(f) setTime(f); } }, [slotCounts]);
  const dayEnabled=couponOnly ? true : deliveryHours[date.dow]?.enabled;

  const submit=async()=>{ if(!name.trim()){setErr("이름을 입력해주세요");return;} if(!isTakeout&&!location.trim()){setErr("배달 장소를 입력해주세요");return;} if(!time){setErr(`${dw} 가능한 시간이 없습니다`);return;} setErr(""); setLoading(true); await onConfirm({name:name.trim(),location:isTakeout?'🛍️ 테이크아웃: 1층 통합교육지원반':location.trim(),extraRequest:extraRequest.trim(),deliveryDate:date.value,deliveryLabel:date.label,deliveryTime:time,isTakeout,bonusCouponCode:bonusApplied?bonusState.code:null}); setLoading(false); };
  // 이번 달 사용 금액은 기기와 무관하게 실제 주문 기록에서 매번 다시 불러옵니다
  useEffect(() => {
    let active = true;
    const target = (name||userName||'').trim();
    if (!target) { setMonthlyUsed(0); return; }
    const t = setTimeout(() => { getMonthlyUsed(target).then(v=>{ if(active) setMonthlyUsed(v); }); }, 300);
    return () => { active=false; clearTimeout(t); };
  }, [name, userName]);
  const monthlyRemain = monthlyLimit ? monthlyLimit - monthlyUsed : Infinity; // 월 한도 해제 중이면 무제한
  const limitBlocked = dailyRemain<=0 || monthlyRemain<=0;
  const timeBlocked = isBeforeStart || isSlotFull(time) || !dayEnabled;
  // 쿠폰 전용 이벤트 중에는 쿠폰 적용 + 이벤트 시간대 안이어야 주문 가능
  const couponOnlyTooMany = !!couponOnly && newQty > 1; // 이벤트 중 쿠폰 주문은 1잔만
  const couponOnlyDailyFull = !!couponOnly && dailyCount + newQty > dailyLimit; // 이벤트 중에도 하루 잔 수 한도는 그대로
  const couponOnlyBlocked = !!couponOnly && (!bonusApplied || !couponOnly.open || couponOnlyTooMany || couponOnlyDailyFull);
  const canOrder=!!time&&!couponOnlyBlocked&&(slotBypass || !timeBlocked)&&(bonusBypassesLimit || !limitBlocked);
  return (
    <div style={S.overlay}>
      <div style={{background:'#fff',borderRadius:'22px 22px 0 0',padding:'16px 20px 32px',position:'absolute',bottom:0,left:0,right:0,maxHeight:'90%',overflowY:'auto'}}>
        <div style={{width:36,height:4,background:'#ddd',borderRadius:2,margin:'0 auto 16px'}} />
        <div style={{fontWeight:800,fontSize:17,marginBottom:16}}>주문 정보 입력</div>
        {couponOnlyTooMany&&(
          <div style={{background:'#ffebee',border:'1.5px solid #ef9a9a',borderRadius:12,padding:'12px 14px',marginBottom:14,display:'flex',alignItems:'center',gap:10}}>
            <span style={{fontSize:20}}>☕</span>
            <div style={{fontSize:13,fontWeight:700,color:'#c62828'}}>쿠폰 주문은 1잔만 가능해요</div>
          </div>
        )}
        {couponOnly&&(
          <div style={{background:couponOnly.open?PLIGHT:'#fff3e0',border:`1.5px solid ${couponOnly.open?P:'#ffcc80'}`,borderRadius:12,padding:'12px 14px',marginBottom:14,display:'flex',alignItems:'center',gap:10}}>
            <span style={{fontSize:20}}>🎟️</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:couponOnly.open?P:'#e65100'}}>쿠폰 전용 주문 이벤트 중</div>
              <div style={{fontSize:12,color:'#666',marginTop:2}}>{couponOnly.open?'아래에서 쿠폰을 적용해야 주문할 수 있어요.':couponOnly.before?'아직 주문 접수 시간이 아니에요.':'오늘 쿠폰 주문 시간이 끝났어요.'}<br/>{couponOnly.orderStart?`주문 접수 ${couponOnly.orderStart}부터 · `:''}{dw} {couponOnly.start} ~ {couponOnly.end}</div>
            </div>
          </div>
        )}
        {isBeforeStart&&(
          <div style={{background:'#fff3e0',border:'1.5px solid #ffcc80',borderRadius:12,padding:'12px 14px',marginBottom:14,display:'flex',alignItems:'center',gap:10}}>
            <span style={{fontSize:20}}>⏰</span>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:'#e65100'}}>아직 주문 접수 시간이 아닙니다</div>
              <div style={{fontSize:12,color:'#a05a00',marginTop:2}}>오늘 주문 접수 시작: {orderStartTime} 부터</div>
            </div>
          </div>
        )}
        <div style={S.fLabel}>주문자 이름</div>
        <input value={name} onChange={e=>{setName(e.target.value);setErr("");}} placeholder="이름" style={S.mInput} />
        <div style={S.fLabel}>수령 방법</div>
        <div style={{display:'flex',gap:8,marginBottom:12}}>
          <button onClick={()=>!takeoutOnly&&setIsTakeout(false)} disabled={takeoutOnly} style={{flex:1,padding:'10px 0',border:`2px solid ${!isTakeout?P:'#e0e0e0'}`,borderRadius:12,background:takeoutOnly?'#f5f5f5':!isTakeout?PLIGHT:'#fff',color:takeoutOnly?'#bbb':!isTakeout?P:'#666',fontSize:13,fontWeight:700,cursor:takeoutOnly?'not-allowed':'pointer'}}>
            🚚 배달{takeoutOnly&&' (오늘 쉬어요)'}
          </button>
          <button onClick={()=>{setIsTakeout(true);setLocation('');setErr('');}} style={{flex:1,padding:'10px 0',border:`2px solid ${isTakeout?P:'#e0e0e0'}`,borderRadius:12,background:isTakeout?PLIGHT:'#fff',color:isTakeout?P:'#666',fontSize:13,fontWeight:700,cursor:'pointer'}}>
            🛍️ 테이크아웃
          </button>
        </div>
        {takeoutOnly&&<div style={{fontSize:12,color:'#e65100',marginTop:-6,marginBottom:10,paddingLeft:4}}>오늘은 테이크아웃만 가능해요</div>}
        <div style={S.fLabel}>{dw} 장소</div>
        <input value={location} onChange={e=>{setLocation(e.target.value);setErr("");}} placeholder={isTakeout?'테이크아웃: 1층 통합교육지원반':'예) 3학년 2반, 교무실'} disabled={isTakeout} style={{...S.mInput,background:isTakeout?'#f5f5f5':'#fff',color:isTakeout?'#aaa':'#111',cursor:isTakeout?'not-allowed':'text'}} />
        {isTakeout&&<div style={{fontSize:12,color:P,marginTop:-8,marginBottom:10,paddingLeft:4}}>🛍️ 테이크아웃: 1층 통합교육지원반</div>}
        <div style={S.fLabel}>기타 요청사항 (선택)</div>
        <input value={extraRequest} onChange={e=>setExtraRequest(e.target.value)} placeholder="예) 빨대 빼주세요, 뜨겁게 해주세요" style={{...S.mInput,marginBottom:16}} />
        <div style={{display:'flex',alignItems:'center',gap:8,background:'#f8f8f8',borderRadius:12,padding:'10px 14px',marginBottom:14}}>
          <span style={{fontSize:16}}>📅</span>
          <span style={{fontSize:13,fontWeight:700,color:'#444'}}>오늘 {date.label} 주문 (사전 예약 불가)</span>
        </div>
        <div style={S.fLabel}>{dw} 시간</div>
        {!dayEnabled && !bonusBypassesTime ? <div style={{padding:'12px 14px',background:'#fff3e0',borderRadius:12,marginBottom:16,fontSize:13,color:'#e65100'}}>⚠️ {WDAY_FULL[date.dow]}은 {dw} 운영일이 아닙니다</div>
         : slots.length===0 ? <div style={{padding:'12px 14px',background:'#fff3e0',borderRadius:12,marginBottom:16,fontSize:13,color:'#e65100'}}>⚠️ {couponOnly?`오늘 ${dw} 가능 시간(${couponOnly.start} ~ ${couponOnly.end})이 지났습니다.`:'오늘 주문 가능한 시간이 지났습니다. 내일을 선택해주세요.'}</div>
         : <div style={{marginBottom:14}}>
             {!dayEnabled&&bonusBypassesTime&&<div style={{fontSize:11,color:P,marginBottom:6}}>🎁 보너스 쿠폰으로 휴무일에도 시간 선택이 가능합니다</div>}
             {/* 시간대 그룹 선택 */}
             <div style={{display:'flex',gap:6,marginBottom:8,flexWrap:'wrap'}}>
               {[...new Set(slots.map(s=>s.split(':')[0]))].map(h=>{
                 const hourSlots=slots.filter(s=>s.startsWith(h+':'));
                 const allFull=!slotBypass && hourSlots.every(s=>isSlotFull(s));
                 return <button key={h} onClick={()=>{ const first=slotBypass?hourSlots[0]:hourSlots.find(s=>!isSlotFull(s)); if(first) setTime(first); }} disabled={allFull} style={{padding:'5px 12px',border:`1.5px solid ${allFull?'#eee':time?.startsWith(h+':')?P:'#e0e0e0'}`,borderRadius:20,background:allFull?'#f5f5f5':time?.startsWith(h+':')?P:'#fff',color:allFull?'#bbb':time?.startsWith(h+':')?'#fff':'#555',fontSize:12,fontWeight:700,cursor:allFull?'not-allowed':'pointer'}}>
                   {h}시{allFull?'(마감)':''}
                 </button>;
               })}
             </div>
             {/* 선택된 시간대의 분 선택 */}
             {time&&<div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
               {slots.filter(s=>s.startsWith(time.split(':')[0]+':')).map(s=>{
                 const full=!slotBypass && isSlotFull(s); const remain=slotRemain(s);
                 return <button key={s} onClick={()=>!full&&setTime(s)} disabled={full} style={{padding:'6px 12px',border:`1.5px solid ${full?'#eee':time===s?P:'#e0e0e0'}`,borderRadius:20,background:full?'#f5f5f5':time===s?P:'#fff',color:full?'#bbb':time===s?'#fff':'#555',fontSize:12,fontWeight:time===s?700:400,cursor:full?'not-allowed':'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:1}}>
                   <span>{s}</span>
                   <span style={{fontSize:9,opacity:0.8}}>{slotBypass?'쿠폰 적용':remain<=0?'마감':full?`${remain}잔만 남음`:`${remain}잔 남음`}</span>
                 </button>;
               })}
             </div>}
           </div>}
        {time&&(dayEnabled||bonusBypassesTime)&&<div style={{background:'#f0faf4',borderRadius:12,padding:'10px 14px',marginBottom:14,display:'flex',alignItems:'center',gap:8}}><span style={{fontSize:18}}>📅</span><div><div style={{fontSize:12,color:'#888'}}>선택된 {dw} 일시</div><div style={{fontSize:14,fontWeight:700,color:P}}>{date.label} {time}</div></div></div>}
        {err&&<div style={{color:'#e53935',fontSize:13,marginBottom:10}}>⚠️ {err}</div>}
        {/* 하루 잔수 한도 표시 */}
        {(()=>{ const pct=Math.min(100,Math.round(dailyCount/dailyLimit*100));
          return (<div style={{background:dailyRemain<=0?'#ffebee':dailyRemain<=3?'#fff3e0':'#f0faf4',borderRadius:12,padding:'10px 14px',marginBottom:8}}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
              <span style={{fontSize:12,color:'#666'}}>🧋 오늘 주문 현황</span>
              <span style={{fontSize:12,fontWeight:700,color:dailyRemain<=0?'#c62828':dailyRemain<=3?'#e65100':P}}>{dailyCount}잔 / {dailyLimit}잔</span>
            </div>
            <div style={{background:'#e0e0e0',borderRadius:4,height:6}}>
              <div style={{width:`${pct}%`,height:'100%',borderRadius:4,background:dailyRemain<=0?'#c62828':dailyRemain<=3?'#e65100':P}} />
            </div>
            {dailyRemain<=0&&<div style={{fontSize:11,color:'#c62828',marginTop:4}}>⚠️ 오늘 주문 마감 ({dailyLimit}잔 완료)</div>}
            {dailyRemain>0&&dailyRemain<=3&&<div style={{fontSize:11,color:'#e65100',marginTop:4}}>⚠️ 오늘 남은 잔수: {dailyRemain}잔</div>}
          </div>);
        })()}
        {/* 월 한도 표시 */}
        {monthlyLimit && (()=>{ const used=monthlyUsed; const remain=monthlyRemain; const pct=Math.min(100,Math.round(used/monthlyLimit*100));
          return (<div style={{background:remain<=0?'#ffebee':remain<3000?'#fff3e0':'#f0faf4',borderRadius:12,padding:'10px 14px',marginBottom:12}}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
              <span style={{fontSize:12,color:'#666'}}>이번달 사용</span>
              <span style={{fontSize:12,fontWeight:700,color:remain<=0?'#c62828':remain<3000?'#e65100':P}}>{fmt(used)} / {fmt(monthlyLimit)}</span>
            </div>
            <div style={{background:'#e0e0e0',borderRadius:4,height:6}}>
              <div style={{width:`${pct}%`,height:'100%',borderRadius:4,background:remain<=0?'#c62828':remain<3000?'#e65100':P}} />
            </div>
            {remain<=0&&<div style={{fontSize:11,color:'#c62828',marginTop:4}}>⚠️ 월 한도 초과 - 주문 불가</div>}
            {remain>0&&remain<3000&&<div style={{fontSize:11,color:'#e65100',marginTop:4}}>⚠️ 남은 한도: {fmt(remain)}</div>}
          </div>);
        })()}
        {/* 보너스 쿠폰 — 입력칸 하나, 한도 또는 운영시간 제한이 있을 때 노출 */}
        {(couponOnly||limitBlocked||timeBlocked||bonusApplied)&&(
          <div style={{borderRadius:12,padding:'12px 14px',marginBottom:12,background:bonusApplied?'#f0faf4':'#fafafa',border:`1.5px solid ${bonusApplied?P:'#e0e0e0'}`}}>
            {bonusApplied ? (
              <div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontSize:16}}>🎁</span>
                    <div style={{fontSize:13,fontWeight:700,color:P}}>보너스 쿠폰 적용됨 ({bonusState.code})</div>
                  </div>
                  <button onClick={clearBonusCoupon} style={{fontSize:11,padding:'4px 10px',border:'1px solid #ddd',borderRadius:10,background:'#fff',color:'#888',cursor:'pointer'}}>취소</button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{fontSize:12,fontWeight:700,color:'#555',marginBottom:8}}>🎁 보너스 쿠폰이 있나요?</div>
                <div style={{display:'flex',gap:8}}>
                  <input value={bonusInput} onChange={e=>{setBonusInput(e.target.value.toUpperCase());setBonusState(null);}} placeholder="쿠폰 코드 입력" style={{flex:1,padding:'9px 12px',border:'1.5px solid #ddd',borderRadius:10,fontSize:13,letterSpacing:1,textTransform:'uppercase'}} onKeyDown={e=>e.key==='Enter'&&applyBonusCoupon()} />
                  <button onClick={applyBonusCoupon} disabled={bonusChecking||!bonusInput.trim()} style={{padding:'9px 16px',border:'none',borderRadius:10,background:bonusInput.trim()?P:'#ccc',color:'#fff',fontSize:13,fontWeight:700,cursor:bonusInput.trim()?'pointer':'default'}}>{bonusChecking?'확인중...':'적용'}</button>
                </div>
                {missionCoupon&&bonusInput===missionCoupon&&!bonusState&&<div style={{fontSize:11,color:P,marginTop:6}}>🎟️ 미션 쿠폰이 입력돼 있어요. [적용]을 누르세요.</div>}
                {bonusState&&!bonusState.ok&&<div style={{fontSize:11,color:'#e53935',marginTop:6}}>⚠️ {bonusState.message}</div>}
              </div>
            )}
          </div>
        )}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',background:'#f8f8f8',borderRadius:12,padding:'12px 16px',marginBottom:16}}>
          <span style={{fontSize:14,color:'#666'}}>합계 금액</span><span style={{fontSize:20,fontWeight:800,color:P}}>{fmt(totalPrice)}</span>
        </div>
        <div style={{fontSize:12,textAlign:'center',marginBottom:8,fontWeight:600,color:canOrder?P:'#999'}}>{canOrder?"👇 '주문하기'를 눌러야 주문이 접수돼요":'위 내용을 채우면 주문하기 버튼이 켜져요'}</div>
        <div style={{display:'flex',gap:10}}>
          <button onClick={onCancel} style={{flex:1,height:48,borderRadius:24,border:'1.5px solid #ddd',background:'#f5f5f5',fontSize:15,fontWeight:700,cursor:'pointer',color:'#333'}}>취소</button>
          <button onClick={submit} disabled={loading||!canOrder} style={{flex:2,height:48,borderRadius:24,border:'none',background:(loading||!canOrder)?'#bbb':P,color:'#fff',fontSize:15,fontWeight:700,cursor:(loading||!canOrder)?'default':'pointer'}}>{loading?"주문 접수 중...":"🛒 주문하기"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── ORDER SUCCESS ────────────────────────────────────────────
function OrderSuccessScreen({ order, onDone, xmas=false, snow=true }) {
  if (xmas) return (
    <div style={{flex:1,position:'relative',overflow:'hidden',display:'flex',flexDirection:'column',background:'linear-gradient(180deg,#0e1f42 0%,#1b3766 55%,#2d5488 100%)'}}>
      <XmasGarland />
      <XmasVillage />
      {snow && <Snowfall count={40} />}
      <div style={{flex:1,overflowY:'auto',position:'relative',zIndex:1,display:'flex',flexDirection:'column',alignItems:'center',padding:'34px 24px 150px'}}>
        <XmasSuccessArt />
        <div style={{fontSize:30,fontWeight:800,color:'#fff',marginTop:4,textShadow:'0 2px 12px rgba(255,213,74,0.45)'}}>주문 완료!</div>
        <div style={{fontSize:16,fontWeight:800,color:'#ffd54a',marginTop:4}}>Merry Christmas 🎄</div>
        <div style={{fontSize:13,color:'rgba(255,255,255,0.8)',marginTop:6,marginBottom:20}}>주문이 성공적으로 접수되었습니다</div>
        <div style={{background:'rgba(255,255,255,0.12)',border:'1px solid rgba(255,255,255,0.22)',borderTop:'3px solid rgba(255,255,255,0.85)',borderRadius:18,padding:'16px 20px',width:'100%',boxSizing:'border-box',marginBottom:20}}>
          <div style={{color:'#ffd54a',fontSize:12,marginBottom:10,fontWeight:700}}>🎁 주문 요약</div>
          <div style={{color:'#fff',fontSize:14,marginBottom:4}}>📍 {order.location}</div>
          <div style={{color:'#fff',fontSize:14,marginBottom:order.extraRequest?4:14}}>📅 {cleanLabel(order.deliveryLabel)} {order.deliveryTime}</div>
          {order.extraRequest&&<div style={{color:'rgba(255,255,255,0.8)',fontSize:13,marginBottom:14}}>📝 {order.extraRequest}</div>}
          <div style={{borderTop:'1px solid rgba(255,255,255,0.2)',paddingTop:12}}>
            {order.items.map((item,i)=><div key={i} style={{color:'rgba(255,255,255,0.92)',fontSize:13,marginBottom:5}}>• {item.name} ({item.size}) ×{item.qty} — {fmt(item.price)}</div>)}
            <div style={{color:'#fff',fontSize:17,fontWeight:800,textAlign:'right',marginTop:10}}>{fmt(order.totalPrice)}</div>
          </div>
        </div>
        <button onClick={onDone} style={{width:'100%',height:50,borderRadius:25,border:'none',background:'linear-gradient(135deg,#d32f2f,#b3202a)',color:'#fff',fontSize:16,fontWeight:800,cursor:'pointer',boxShadow:'0 4px 14px rgba(0,0,0,0.3)'}}>🎄 홈으로 가기</button>
      </div>
    </div>
  );
  return (
    <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:`linear-gradient(160deg,${P} 0%,${PGRAD} 100%)`,padding:'32px 24px'}}>
      <div style={{fontSize:72}}>🎉</div>
      <div style={{fontSize:30,fontWeight:800,color:'#fff',marginTop:12}}>주문 완료!</div>
      <div style={{fontSize:14,color:'rgba(255,255,255,0.8)',marginTop:6,marginBottom:24}}>주문이 성공적으로 접수되었습니다</div>
      <div style={{background:'rgba(255,255,255,0.15)',borderRadius:18,padding:'18px 20px',width:'100%',marginBottom:24}}>
        <div style={{color:'rgba(255,255,255,0.7)',fontSize:12,marginBottom:10,fontWeight:600}}>주문 요약</div>
        <div style={{color:'#fff',fontSize:14,marginBottom:4}}>📍 {order.location}</div>
        <div style={{color:'#fff',fontSize:14,marginBottom:order.extraRequest?4:14}}>📅 {cleanLabel(order.deliveryLabel)} {order.deliveryTime}</div>
        {order.extraRequest&&<div style={{color:'rgba(255,255,255,0.8)',fontSize:13,marginBottom:14}}>📝 {order.extraRequest}</div>}
        <div style={{borderTop:'1px solid rgba(255,255,255,0.2)',paddingTop:12}}>
          {order.items.map((item,i)=><div key={i} style={{color:'rgba(255,255,255,0.9)',fontSize:13,marginBottom:5}}>• {item.name} ({item.size}) ×{item.qty} — {fmt(item.price)}</div>)}
          <div style={{color:'#fff',fontSize:17,fontWeight:800,textAlign:'right',marginTop:10}}>{fmt(order.totalPrice)}</div>
        </div>
      </div>
      <button onClick={onDone} style={{width:'100%',height:50,borderRadius:25,border:'none',background:'#fff',color:P,fontSize:16,fontWeight:700,cursor:'pointer'}}>홈으로 가기</button>
    </div>
  );
}

// ─── HISTORY (개인) ───────────────────────────────────────────
function HistoryScreen({ userName, onBack }) {
  const [orders,setOrders]=useState(null);
  const [tab,setTab]=useState('recent');
  const [open,setOpen]=useState({});
  useEffect(()=>{ getUserOrders(userName).then(setOrders); },[userName]);
  if (!orders) return <div style={S.screen}><div style={S.navBar}><button onClick={onBack} style={S.backBtn}>‹</button><span style={S.navTitle}>주문 내역</span><span/></div><div style={S.empty}>로딩 중...</div></div>;
  const byMonth=groupByMonth(orders);
  const monthKeys=Object.keys(byMonth).sort().reverse();
  return (
    <div style={S.screen}>
      <div style={S.navBar}><button onClick={onBack} style={S.backBtn}>‹</button><span style={S.navTitle}>내 주문 내역</span><span style={{fontSize:12,color:'#aaa'}}>총 {orders.length}건</span></div>
      <div style={{display:'flex',borderBottom:'2px solid #f0f0f0',flexShrink:0}}>
        {[{id:'recent',label:'⏰ 최근'},{id:'monthly',label:'📅 월별'}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{flex:1,padding:'12px',border:'none',background:'none',fontSize:13,fontWeight:700,cursor:'pointer',color:'#111',borderBottom:`2px solid ${tab===t.id?P:'transparent'}`,marginBottom:-2}}>{t.label}</button>
        ))}
      </div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,padding:'8px 0'}}>
        {orders.length===0&&<div style={S.empty}>아직 주문 내역이 없습니다 📋</div>}
        {tab==='recent'&&orders.slice(0,30).map(o=><OrderCard key={o.id} order={o} />)}
        {tab==='monthly'&&monthKeys.map(mk=>{
          const mo=byMonth[mk],mTotal=mo.reduce((s,o)=>s+o.totalPrice,0),isOpen=!!open[mk];
          return (
            <div key={mk} style={{margin:'0 16px 12px',border:'1px solid #f0f0f0',borderRadius:14,overflow:'hidden'}}>
              <button onClick={()=>setOpen(p=>({...p,[mk]:!p[mk]}))} style={{width:'100%',padding:'14px 16px',background:isOpen?'#f0faf4':'#fafafa',border:'none',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',color:'#111'}}>
                <div style={{textAlign:'left'}}><div style={{fontSize:15,fontWeight:700}}>{fmtMonth(mk)}</div><div style={{fontSize:12,color:'#888',marginTop:2}}>{mo.length}건 · {fmt(mTotal)}</div></div>
                <span style={{color:'#555',fontSize:18}}>{isOpen?'∧':'∨'}</span>
              </button>
              {isOpen&&mo.map(o=><OrderCard key={o.id} order={o} compact />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
function OrderCard({ order, compact }) {
  const [exp,setExp]=useState(false);
  const dt=order.orderTime?new Date(order.orderTime).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  return (
    <div style={{borderBottom:compact?'1px solid #f5f5f5':'none',margin:compact?0:'0 16px 10px',border:compact?'none':'1px solid #f0f0f0',borderRadius:compact?0:14,overflow:'hidden'}}>
      <button onClick={()=>setExp(p=>!p)} style={{width:'100%',padding:'12px 16px',background:'none',border:'none',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',textAlign:'left',color:'#111'}}>
        <div style={{flex:1}}>
          <div style={{fontSize:14,fontWeight:700}}>{cleanLabel(order.deliveryLabel)} {order.deliveryTime}{order.adminCreated&&<span style={{fontSize:10,fontWeight:700,marginLeft:6,padding:'1px 6px',borderRadius:6,background:'#e3f2fd',color:'#1565c0'}}>관리자 입력</span>}</div>
          <div style={{fontSize:12,color:'#888',marginTop:2}}>{order.location} · {order.items?.length||0}종 · <span style={{color:P,fontWeight:600}}>{fmt(order.totalPrice)}</span></div>
          <div style={{fontSize:11,color:'#bbb',marginTop:1}}>{dt} 주문</div>
        </div>
        <span style={{color:'#ccc',fontWeight:700}}>{exp?'∧':'∨'}</span>
      </button>
      {exp&&(
        <div style={{padding:'0 16px 14px',borderTop:'1px solid #f5f5f5'}}>
          {order.extraRequest&&<div style={{fontSize:12,color:'#666',marginBottom:10,padding:'8px 12px',background:'#f8f8f8',borderRadius:8}}>📝 {order.extraRequest}</div>}
          {order.items?.map((item,i)=>(
            <div key={i} style={{padding:'8px 0',borderBottom:i<order.items.length-1?'1px dashed #f5f5f5':'none'}}>
              <div style={{fontWeight:600,fontSize:13}}>{item.name} ({item.size}) ×{item.qty}</div>
              {item.options?.length>0&&<div style={{fontSize:12,color:'#888',marginTop:2}}>{item.options.join(' · ')}</div>}
              <div style={{fontSize:12,color:P,fontWeight:700,marginTop:2}}>{fmt(item.price)}</div>
            </div>
          ))}
          <div style={{display:'flex',justifyContent:'space-between',marginTop:10,paddingTop:8,borderTop:'1px solid #f0f0f0'}}>
            <span style={{fontSize:13,fontWeight:600}}>합계</span><span style={{fontSize:15,fontWeight:800,color:P}}>{fmt(order.totalPrice)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ADMIN ────────────────────────────────────────────────────
function AdminScreen({ drinks, cats, settings, activeTab, onTabChange, onBack, onEdit, onNew, onDelete, onToggleCat, onUpdateCat, onAddCat, onSaveSettings, onReorder, onToggleVisible, onSaveDrinks, onOrderDeleted, onReorderCats }) {
  return (
    <div style={S.screen}>
      <div style={S.navBar}>
        <button onClick={onBack} style={S.backBtn}>‹</button>
        <span style={S.navTitle}>관리자 메뉴</span>
        {activeTab==="drinks"?<div style={{display:'flex',gap:6}}><button onClick={onSaveDrinks} style={{...S.iconBtn,background:P,color:'#fff',fontWeight:700,fontSize:12,padding:'6px 10px'}}>💾 저장</button><button onClick={onNew} style={S.newBtn}>+ 추가</button></div>:<span style={{width:50}}/>}
      </div>
      <div style={{display:'flex',borderBottom:'2px solid #f0f0f0',flexShrink:0}}>
        {[{id:"drinks",label:"🥤 음료"},{id:"categories",label:"📂 카테고리"},{id:"orders",label:"📊 주문현황"},{id:"settings",label:"⚙️ 설정"}].map(t=>(
          <button key={t.id} onClick={()=>onTabChange(t.id)} style={{flex:1,padding:'10px 2px',border:'none',background:'none',fontSize:11,fontWeight:700,cursor:'pointer',color:'#111',borderBottom:`2px solid ${activeTab===t.id?P:'transparent'}`,marginBottom:-2}}>{t.label}</button>
        ))}
      </div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,display:'flex',flexDirection:'column'}}>
        {activeTab==="drinks"     && <DrinksTab drinks={drinks} onEdit={onEdit} onNew={onNew} onDelete={onDelete} onReorder={onReorder} onToggleVisible={onToggleVisible} onSave={onSaveDrinks} />}
        {activeTab==="categories" && <CategoriesTab cats={cats} onToggle={onToggleCat} onUpdate={onUpdateCat} onAdd={onAddCat} onReorder={onReorderCats} />}
        {activeTab==="orders"     && <AdminOrdersTab onOrderDeleted={onOrderDeleted} drinks={drinks} settings={settings} />}
        {activeTab==="settings"   && <SettingsTab settings={settings} drinks={drinks} onSave={onSaveSettings} />}
      </div>
    </div>
  );
}

function DrinksTab({ drinks, onEdit, onNew, onDelete, onReorder, onToggleVisible, onSave }) {
  const [confirm,setConfirm]=useState(null);
  const isValid=(d)=> d && typeof d==='object' && (d.name||'').trim().length>0;
  const badCount=(drinks||[]).filter(d=>!isValid(d)).length;
  const cleanBad=()=>{ const kept=(drinks||[]).filter(isValid); onReorder(kept); };
  return (
    <div style={{flex:1,overflowY:'auto',minHeight:0,padding:'0 16px'}}>
      {badCount>0&&<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,background:'#fff0f0',border:'1px solid #ffcdd2',borderRadius:12,padding:'12px 14px',margin:'12px 0'}}>
        <span style={{fontSize:12.5,color:'#c62828',fontWeight:700}}>비정상·이름 없는 메뉴 {badCount}개 발견</span>
        <button onClick={cleanBad} style={{padding:'8px 14px',border:'none',borderRadius:16,background:'#e53935',color:'#fff',fontSize:12.5,fontWeight:800,cursor:'pointer',flexShrink:0}}>모두 삭제</button>
      </div>}
      {drinks.length>0&&<div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'#888',padding:'12px 2px 4px'}}><span>메뉴 {drinks.filter(Boolean).length}개 · 숨김 {drinks.filter(d=>d&&d.visible===false).length}개</span><span>스위치 = 손님 화면에 보이기</span></div>}
      {drinks.length===0&&<div style={S.empty}>등록된 음료가 없습니다</div>}
      {(drinks||[]).map((d,di)=>( d ? (
        <div key={d.id} style={{display:'flex',alignItems:'center',gap:8,padding:'10px 0',borderBottom:'1px solid #f5f5f5',opacity:d.visible===false?0.55:1}}>
          {/* 순서 ↑↓ */}
          <div style={{display:'flex',flexDirection:'column',gap:2,flexShrink:0}}>
            <button onClick={()=>{if(di>0){const a=[...drinks];[a[di-1],a[di]]=[a[di],a[di-1]];onReorder(a);}}} disabled={di===0} style={{width:24,height:24,border:'1px solid #ddd',borderRadius:5,background:di===0?'#f5f5f5':'#fff',cursor:di===0?'default':'pointer',fontSize:10,color:di===0?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↑</button>
            <button onClick={()=>{if(di<drinks.length-1){const a=[...drinks];[a[di],a[di+1]]=[a[di+1],a[di]];onReorder(a);}}} disabled={di===drinks.length-1} style={{width:24,height:24,border:'1px solid #ddd',borderRadius:5,background:di===drinks.length-1?'#f5f5f5':'#fff',cursor:di===drinks.length-1?'default':'pointer',fontSize:10,color:di===drinks.length-1?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↓</button>
          </div>
          <DrinkImg src={d.image} alt="" style={{width:50,height:50,borderRadius:10,objectFit:'cover',background:'#f5f5f5',flexShrink:0}} />
          <div style={{flex:1,minWidth:0,textAlign:'left'}}>
            <div style={{fontWeight:700,fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',color:(d.name||'').trim()?'#111':'#e53935'}}>{(d.name||'').trim()||'(이름 없는 메뉴)'}</div>
            <div style={{fontSize:11,color:'#888',display:'flex',flexWrap:'wrap',columnGap:6,whiteSpace:'nowrap',marginTop:2}}>
              {d.visible===false?<span style={{color:'#e53935',fontWeight:700}}>숨김</span>:<span>{(()=>{ const ps=(d.sizes||[]).map(z=>z.price).filter(v=>v>0); return ps.length?Math.min(...ps).toLocaleString()+'원~':'가격 미정'; })()}</span>}
              {d.dailyMax>0&&<span style={{color:'#1565c0'}}>일{d.dailyMax}잔</span>}
              {d.tagsEnabled!==false&&d.tags?.length>0&&<span style={{color:'#e65100'}}>{d.tagLabel||d.tags[0]}</span>}
            </div>
          </div>
          <button onClick={()=>onEdit(d)} style={{...S.editBtn,flexShrink:0}}>수정</button>
          <Tog on={d.visible!==false} color={P} onChange={()=>onToggleVisible(d.id)} />
          <button onClick={()=>setConfirm(d.id||di)} aria-label="삭제" title="삭제" style={{width:30,height:30,flexShrink:0,border:'none',borderRadius:8,background:'transparent',color:'#bbb',fontSize:16,cursor:'pointer'}}>🗑</button>
        </div>
      ) : null))}
      {confirm!==null&&confirm!==undefined&&<div style={S.overlay}><div style={{background:'#fff',borderRadius:20,padding:24,width:260,margin:'auto'}}><div style={{fontWeight:700,textAlign:'center',marginBottom:4}}>음료를 삭제할까요?</div><div style={{fontSize:13,color:'#888',textAlign:'center',marginBottom:20}}>삭제 후 복구할 수 없습니다</div><div style={{display:'flex',gap:10}}><button onClick={()=>setConfirm(null)} style={{flex:1,height:44,borderRadius:22,border:'1px solid #ddd',background:'#f5f5f5',cursor:'pointer',fontWeight:600,color:'#333'}}>취소</button><button onClick={()=>{onDelete(confirm);setConfirm(null);}} style={{flex:1,height:44,borderRadius:22,border:'2px solid #e53935',background:'#fff0f0',color:'#c62828',fontWeight:700,cursor:'pointer'}}>삭제</button></div></div></div>}
    </div>
  );
}

function NewCatForm({ onAdd }) {
  const [show,setShow] = useState(false);
  const [icon,setIcon] = useState('');
  const [label,setLabel] = useState('');
  const save = () => {
    if(!label.trim()) return;
    onAdd({ icon: icon||'☕', label: label.trim() });
    setIcon(''); setLabel(''); setShow(false);
  };
  return (
    <div style={{marginBottom:12}}>
      {!show ? (
        <button onClick={()=>setShow(true)} style={{width:'100%',padding:'10px',border:`1.5px dashed ${P}`,borderRadius:12,background:'#f0faf4',color:P,fontSize:13,fontWeight:700,cursor:'pointer'}}>
          + 새 카테고리 추가
        </button>
      ) : (
        <div style={{background:'#f0faf4',borderRadius:14,padding:14,marginBottom:8}}>
          <div style={{fontSize:13,fontWeight:600,color:P,marginBottom:10}}>새 카테고리</div>
          <div style={{display:'flex',gap:8,marginBottom:8,alignItems:'center'}}>
            <IconPicker value={icon} onChange={setIcon} placeholder="🍵" />
            <input value={label} onChange={e=>setLabel(e.target.value)} placeholder="카테고리 이름" style={{...S.input,flex:1,marginBottom:0}} autoFocus onKeyDown={e=>e.key==='Enter'&&save()} />
          </div>
          <div style={{display:'flex',gap:8}}>
            <button onClick={save} disabled={!label.trim()} style={{flex:1,height:38,borderRadius:19,border:'none',background:label.trim()?P:'#ddd',color:'#fff',fontWeight:700,cursor:label.trim()?'pointer':'default',fontSize:13}}>추가</button>
            <button onClick={()=>{setShow(false);setIcon('');setLabel('');}} style={{flex:1,height:38,borderRadius:19,border:'1px solid #ddd',background:'#fff',cursor:'pointer',fontSize:13}}>취소</button>
          </div>
        </div>
      )}
    </div>
  );
}

function CategoriesTab({ cats, onToggle, onUpdate, onAdd, onReorder }) {
  const [editing,setEditing]=useState(null);
  const [ef,setEf]=useState({label:'',icon:''});
  return (
    <div style={{flex:1,overflowY:'auto',minHeight:0,padding:16}}>
      <div style={{fontSize:13,color:'#555',lineHeight:1.6,padding:'10px 14px',background:'#f0faf4',borderRadius:12,marginBottom:16,borderLeft:`3px solid ${P}`}}>💡 이름·아이콘 수정 및 노출 여부 설정</div>
      {/* 새 카테고리 추가 */}
      <NewCatForm onAdd={onAdd} />
      {cats.map((cat,ci)=>(
        <div key={cat.id} style={{borderBottom:'1px solid #f5f5f5',display:'flex',alignItems:'stretch'}}>
          <div style={{display:'flex',flexDirection:'column',justifyContent:'center',gap:2,padding:'8px 4px 8px 0',flexShrink:0}}>
            <button onClick={()=>{ if(ci>0){const a=[...cats];[a[ci-1],a[ci]]=[a[ci],a[ci-1]];onReorder(a);} }} disabled={ci===0} style={{width:24,height:24,border:'1px solid #ddd',borderRadius:5,background:ci===0?'#f9f9f9':'#fff',cursor:ci===0?'default':'pointer',fontSize:11,color:ci===0?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↑</button>
            <button onClick={()=>{ if(ci<cats.length-1){const a=[...cats];[a[ci],a[ci+1]]=[a[ci+1],a[ci]];onReorder(a);} }} disabled={ci===cats.length-1} style={{width:24,height:24,border:'1px solid #ddd',borderRadius:5,background:ci===cats.length-1?'#f9f9f9':'#fff',cursor:ci===cats.length-1?'default':'pointer',fontSize:11,color:ci===cats.length-1?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↓</button>
          </div>
          <div style={{flex:1}}>
          {editing===cat.id?(
            <div style={{padding:'14px 0'}}>
              <div style={{display:'flex',gap:8,marginBottom:10,alignItems:'center'}}>
                <IconPicker value={ef.icon} onChange={v=>setEf(p=>({...p,icon:v}))} placeholder="🍵" />
                <input value={ef.label} onChange={e=>setEf(p=>({...p,label:e.target.value}))} placeholder="카테고리 이름" style={{...S.input,flex:1,marginBottom:0}} />
              </div>
              <div style={{display:'flex',gap:8}}>
                <button onClick={()=>{onUpdate(cat.id,ef);setEditing(null);}} style={{flex:1,height:38,borderRadius:19,border:'none',background:P,color:'#fff',fontWeight:700,cursor:'pointer',fontSize:13}}>저장</button>
                <button onClick={()=>setEditing(null)} style={{flex:1,height:38,borderRadius:19,border:'1px solid #ddd',background:'#f5f5f5',cursor:'pointer',fontSize:13,color:'#333'}}>취소</button>
              </div>
            </div>
          ):(
            <div style={{display:'flex',alignItems:'center',gap:12,padding:'13px 0'}}>
              <span style={{fontSize:26,width:34,textAlign:'center'}}>{cat.icon}</span>
              <div style={{flex:1}}><div style={{fontSize:15,fontWeight:600}}>{cat.label}</div><div style={{fontSize:11,color:cat.visible?P:'#aaa',marginTop:1}}>{cat.visible?'✅ 표시 중':'🔒 숨김'}</div></div>
              <button onClick={()=>{setEditing(cat.id);setEf({label:cat.label,icon:cat.icon});}} style={S.editBtn}>수정</button>
              <Tog on={cat.visible} color={P} onChange={()=>onToggle(cat.id)} />
            </div>
          )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── ADMIN ORDERS ─────────────────────────────────────────────
// ─── 관리자: 주문 직접 넣기 (앱으로 주문이 어렵거나 누락된 사람 대신) ─────────
// 한도·마감 시간과 상관없이 저장. 그 사람 이름으로 저장돼 그 사람의 '내 주문 내역'과 월 사용액에 들어감
function AdminOrderForm({ drinks=[], settings={}, onCancel, onSaved }) {
  const today = localDateStr();
  const nowSlot = (()=>{ const n=new Date(); const m=Math.ceil((n.getHours()*60+n.getMinutes())/10)*10; const t=`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; return ALL_TIME_OPTIONS.includes(t)?t:ALL_TIME_OPTIONS[0]; })();
  const list = drinks.filter(d=>d && d.name);
  const newItem = () => ({ drinkId: list[0]?.id || '', size: 0, qty: 1 });
  const [name,setName]=useState('');
  const [takeout,setTakeout]=useState(false);
  const [location,setLocation]=useState('');
  const [extra,setExtra]=useState('');
  const [date,setDate]=useState(today);
  const [time,setTime]=useState(nowSlot);
  const [items,setItems]=useState([newItem()]);
  const [notify,setNotify]=useState(!!(settings.telegram?.enabled||settings.kakao?.enabled));
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const [usage,setUsage]=useState(null);
  useEffect(()=>{ getDailyData().then(setUsage); },[]);
  const lines = items.map(it=>{ const d=list.find(x=>String(x.id)===String(it.drinkId)); const sz=d?.sizes?.[it.size]||d?.sizes?.[0]||{label:'-',price:0}; const unit=(Number(d?.price)||0)+(Number(sz.price)||0); return { d, sz, qty:it.qty, price:unit*it.qty }; });
  const total = lines.reduce((s,l)=>s+l.price,0);
  const cups = lines.reduce((s,l)=>s+l.qty,0);
  const up = (i,k,v) => setItems(p=>p.map((x,j)=>j===i?{...x,[k]:v,...(k==='drinkId'?{size:0}:{})}:x));
  const save = async () => {
    if (!name.trim()) { setErr('주문자 이름을 입력해 주세요'); return; }
    if (!takeout && !location.trim()) { setErr('배달 장소를 입력해 주세요'); return; }
    if (lines.some(l=>!l.d)) { setErr('음료를 골라 주세요'); return; }
    setErr(''); setBusy(true);
    const d = new Date(date+'T00:00:00');
    const label = `${date===today?'오늘 ':''}${d.getMonth()+1}월 ${d.getDate()}일 (${WDAY[d.getDay()]})`;
    // 주문 시각: 오늘이면 지금, 다른 날이면 그날 배달 시간 (일별 현황·월 사용액이 그날로 잡히게)
    const orderTime = date===today ? new Date().toISOString() : new Date(`${date}T${time}:00`).toISOString();
    const order = { id:Date.now(), name:name.trim(), location:takeout?'🛍️ 테이크아웃: 1층 통합교육지원반':location.trim(), extraRequest:extra.trim(), deliveryDate:date, deliveryTime:time, deliveryLabel:label,
      items:lines.map(l=>({name:l.d.name,size:l.sz.label,qty:l.qty,options:[],price:l.price})), totalPrice:total, orderTime, status:'주문완료', bonusCouponCode:null, adminCreated:true, adminCreatedAt:new Date().toISOString() };
    try {
      const ref = await addDoc(collection(db,'orders'),{...order,userName:order.name});
      if (notify) {
        const msg = '🛠 [관리자 입력]\n' + buildAdminMsg({name:order.name,location:order.location,extraRequest:order.extraRequest,deliveryLabel:label,deliveryTime:time}, lines.map(l=>({drink:l.d,selectedSize:l.sz,qty:l.qty,totalPrice:l.price,optionChoices:{}})), total, settings.school?.name||'');
        if (settings.telegram?.enabled && settings.telegram.token) await sendTelegram(settings.telegram.token, settings.telegram.chatId, msg);
        if (settings.kakao?.enabled && settings.kakao.accessToken) await sendKakao(settings.kakao.accessToken, msg);
      }
      alert(`✅ ${order.name}님 주문을 넣었어요\n\n${label} ${time} · ${cups}잔 · ${fmt(total)}`);
      onSaved({...order,userName:order.name,id:ref.id});
    } catch (e) { setErr('저장 실패: '+(e?.message||'네트워크를 확인해 주세요')); }
    setBusy(false);
  };
  const slotUsed = date===today && usage ? (usage.slotCounts?.[time]||0) : null;
  const sel = {...S.input,marginBottom:0,width:'100%',boxSizing:'border-box',minWidth:0};
  return (
    <div style={{flex:1,overflowY:'auto',minHeight:0,padding:16}}>
      <div style={{fontSize:16,fontWeight:800,marginBottom:4}}>➕ 주문 직접 넣기</div>
      <div style={{fontSize:12,color:'#888',marginBottom:14,lineHeight:1.6}}>앱으로 주문이 어렵거나 누락된 사람 대신 넣는 주문이에요. 주문 접수 시간·10분 한도·하루 한도·월 한도와 상관없이 저장되고, 목록에 '🛠 관리자 입력'으로 표시돼요.</div>
      <div style={S.fLabel}>주문자 이름</div>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="학생·선생님 이름 (앱에 쓰는 이름과 똑같이)" style={S.mInput} />
      <div style={S.fLabel}>수령 방법</div>
      <div style={{display:'flex',gap:8,marginBottom:14}}>
        {[{v:false,l:'🚚 배달'},{v:true,l:'🛍️ 테이크아웃'}].map(o=><button key={o.l} onClick={()=>setTakeout(o.v)} style={{flex:1,padding:'10px 0',border:`2px solid ${takeout===o.v?P:'#e0e0e0'}`,borderRadius:12,background:takeout===o.v?PLIGHT:'#fff',color:takeout===o.v?P:'#555',fontWeight:700,fontSize:14,cursor:'pointer'}}>{o.l}</button>)}
      </div>
      {!takeout&&<><div style={S.fLabel}>배달 장소</div><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="예) 3학년 2반, 교무실" style={S.mInput} /></>}
      <div style={{display:'flex',gap:8,marginBottom:6}}>
        <div style={{flex:1,minWidth:0}}><div style={S.fLabel}>날짜</div><input type="date" value={date} onChange={e=>setDate(e.target.value||today)} style={sel} /></div>
        <div style={{flex:1,minWidth:0}}><div style={S.fLabel}>{takeout?'수령':'배달'} 시간</div><select value={time} onChange={e=>setTime(e.target.value)} style={sel}>{ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}</select></div>
      </div>
      {usage&&date===today&&<div style={{fontSize:11,color:'#888',marginBottom:14}}>참고: 오늘 {usage.count||0}잔 / 하루 {settings.dailyLimit??15}잔 · {time}에 {slotUsed}잔 / 10분당 {settings.slotLimit??3}잔 (관리자 입력은 넘어도 저장돼요)</div>}
      {date!==today&&<div style={{fontSize:11,color:'#e65100',marginBottom:14}}>오늘이 아닌 날짜예요. 그날 주문으로 기록됩니다.</div>}
      <div style={S.fLabel}>음료</div>
      {items.map((it,i)=>{ const l=lines[i]; return (
        <div key={i} style={{background:'#f8f8f8',borderRadius:12,padding:10,marginBottom:8}}>
          <select value={it.drinkId} onChange={e=>up(i,'drinkId',e.target.value)} style={{...sel,marginBottom:8}}>
            {list.map(d=><option key={d.id} value={d.id}>{d.name}{d.visible===false?' (숨김)':''} · {fmt(d.price)}</option>)}
          </select>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <select value={it.size} onChange={e=>up(i,'size',Number(e.target.value))} style={{...sel,flex:1}}>
              {(l.d?.sizes||[]).map((z,zi)=><option key={zi} value={zi}>{z.label}{z.price?` (+${fmt(z.price)})`:''}</option>)}
            </select>
            <button onClick={()=>up(i,'qty',Math.max(1,it.qty-1))} style={{width:32,height:32,borderRadius:16,border:'1px solid #ccc',background:'#fff',fontSize:16,cursor:'pointer'}}>−</button>
            <span style={{minWidth:18,textAlign:'center',fontWeight:700}}>{it.qty}</span>
            <button onClick={()=>up(i,'qty',it.qty+1)} aria-label="수량 늘리기" style={{width:32,height:32,borderRadius:16,border:'1px solid #ccc',background:'#fff',fontSize:16,cursor:'pointer'}}>+</button>
            {items.length>1&&<button onClick={()=>setItems(p=>p.filter((_,j)=>j!==i))} style={{border:'none',background:'none',color:'#c62828',fontSize:13,cursor:'pointer'}}>삭제</button>}
          </div>
          <div style={{textAlign:'right',fontSize:12,color:P,fontWeight:700,marginTop:6}}>{fmt(l.price)}</div>
        </div>
      ); })}
      <button onClick={()=>setItems(p=>[...p,newItem()])} style={{width:'100%',padding:'9px 0',border:'1.5px dashed #ccc',borderRadius:12,background:'#fff',color:'#555',fontSize:13,fontWeight:600,cursor:'pointer',marginBottom:14}}>+ 음료 추가</button>
      <div style={S.fLabel}>요청사항 · 옵션 (선택)</div>
      <input value={extra} onChange={e=>setExtra(e.target.value)} placeholder="예) 샷 추가, 빨대 빼주세요" style={S.mInput} />
      {(settings.telegram?.enabled||settings.kakao?.enabled)&&<label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,color:'#444',marginBottom:12,cursor:'pointer'}}><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)} /> 알림(텔레그램·카카오톡)도 보내기</label>}
      <div style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderTop:'1px solid #eee',marginBottom:10}}><span style={{fontWeight:700}}>합계 {cups}잔</span><span style={{fontWeight:800,color:P,fontSize:16}}>{fmt(total)}</span></div>
      {err&&<div style={{color:'#c62828',fontSize:13,marginBottom:10}}>⚠️ {err}</div>}
      <div style={{display:'flex',gap:8}}>
        <button onClick={onCancel} disabled={busy} style={{flex:1,height:46,borderRadius:23,border:'1px solid #ddd',background:'#f5f5f5',fontWeight:700,cursor:'pointer',color:'#333'}}>취소</button>
        <button onClick={save} disabled={busy} style={{flex:2,height:46,borderRadius:23,border:'none',background:P,color:'#fff',fontWeight:800,fontSize:15,cursor:'pointer',opacity:busy?0.6:1}}>{busy?'저장 중…':'🛠 주문 넣기'}</button>
      </div>
    </div>
  );
}
function AdminOrdersTab({ onOrderDeleted, drinks=[], settings={} }) {
  const [orders,setOrders]=useState(null);
  const [subTab,setSubTab]=useState('daily');
  const [adding,setAdding]=useState(false);
  const [custMonth,setCustMonth]=useState(()=>localDateStr().slice(0,7));
  const [open,setOpen]=useState({});
  const [delConfirm,setDelConfirm]=useState(null);
  useEffect(()=>{ getAllOrders().then(setOrders); },[]);
  const handleDelete=async(orderId)=>{
    await deleteOrder(orderId);
    // 하루 잔수는 별도 누적이 없으므로 차감도 필요 없습니다 (실시간 재계산)
    setOrders(p=>p.filter(o=>String(o.id)!==String(orderId)));
    setDelConfirm(null);
    if (onOrderDeleted) onOrderDeleted();
  };
  if (adding) return <AdminOrderForm drinks={drinks} settings={settings} onCancel={()=>setAdding(false)} onSaved={o=>{ setOrders(p=>[o,...(p||[])]); setAdding(false); if (onOrderDeleted) onOrderDeleted(); }} />;
  if (!orders) return <div style={S.empty}>로딩 중...<br/><span style={{fontSize:12,color:'#aaa'}}>전체 주문 내역을 불러오는 중</span></div>;
  if (delConfirm!==null) return (
    <div style={S.overlay}><div style={{background:'#fff',borderRadius:20,padding:24,width:270,margin:'auto',textAlign:'center'}}>
      <div style={{fontSize:18,marginBottom:8}}>🗑️</div>
      <div style={{fontWeight:700,marginBottom:6}}>주문을 삭제할까요?</div>
      <div style={{fontSize:13,color:'#888',marginBottom:20}}>삭제 후 복구할 수 없습니다</div>
      <div style={{display:'flex',gap:10}}>
        <button onClick={()=>setDelConfirm(null)} style={{flex:1,height:44,borderRadius:22,border:'1px solid #ddd',background:'#f5f5f5',cursor:'pointer',fontWeight:600,color:'#333'}}>취소</button>
        <button onClick={()=>handleDelete(delConfirm)} style={{flex:1,height:44,borderRadius:22,border:'2px solid #e53935',background:'#fff0f0',color:'#c62828',fontWeight:700,cursor:'pointer'}}>삭제</button>
      </div>
    </div></div>
  );

  // 쿠폰으로 접수된 주문은 '🎟 쿠폰' 탭으로 따로 빼고, 나머지 탭·합계는 일반 주문만
  const couponOrders=orders.filter(o=>o.bonusCouponCode);
  const normalOrders=orders.filter(o=>!o.bonusCouponCode);
  const today=new Date().toISOString().split('T')[0];
  const thisMonth=today.substring(0,7);
  const todayCnt=normalOrders.filter(o=>o.orderTime?.startsWith(today)).length;
  const totalRevenue=normalOrders.reduce((s,o)=>s+(o.totalPrice||0),0);
  const monthRevenue=normalOrders.filter(o=>o.orderTime?.startsWith(thisMonth)).reduce((s,o)=>s+(o.totalPrice||0),0);

  const byDate=groupByDate(normalOrders);
  const byMon=groupByMonth(normalOrders);
  // 주문자별: 고른 달의 일반 주문 합계 (월 한도와 같은 기준)
  const custMonths=[...new Set(normalOrders.map(o=>(o.orderTime||'').slice(0,7)).filter(Boolean))].sort().reverse();
  if (!custMonths.includes(custMonth)) custMonths.unshift(custMonth);
  const byCust=groupByCustomer(normalOrders.filter(o=>(o.orderTime||'').startsWith(custMonth)));
  const mLimit=monthlyLimitOf(settings);
  const byCoupon=groupByDate(couponOrders);
  const couponKeys=Object.keys(byCoupon).sort().reverse();
  const dateKeys=Object.keys(byDate).sort().reverse();
  const monKeys=Object.keys(byMon).sort().reverse();
  const custKeys=Object.keys(byCust).sort((a,b)=>byCust[b].reduce((s,o)=>s+(o.totalPrice||0),0)-byCust[a].reduce((s,o)=>s+(o.totalPrice||0),0) || a.localeCompare(b));

  const toggle=(k)=>setOpen(p=>({...p,[k]:!p[k]}));

  const GroupRow=({label,sub,orders:grpOrders,groupKey})=>{
    const total=grpOrders.reduce((s,o)=>s+(o.totalPrice||0),0);
    const isOpen=!!open[groupKey];
    return (
      <div style={{margin:'0 16px 10px',border:'1px solid #f0f0f0',borderRadius:14,overflow:'hidden'}}>
        <button onClick={()=>toggle(groupKey)} style={{width:'100%',padding:'12px 16px',background:isOpen?'#f0faf4':'#fafafa',border:'none',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',color:'#111'}}>
          <div style={{textAlign:'left'}}>
            <div style={{fontSize:14,fontWeight:700,color:'#111'}}>{label}</div>
            <div style={{fontSize:12,color:'#888',marginTop:2}}>{sub} · {grpOrders.length}건 · <span style={{color:P,fontWeight:700}}>{fmt(total)}</span></div>
          </div>
          <span style={{color:'#555',fontSize:18}}>{isOpen?'∧':'∨'}</span>
        </button>
        {isOpen&&(
          <div style={{background:'#fff',padding:'0 16px 12px',borderTop:'1px solid #f5f5f5'}}>
            {grpOrders.map((o,i)=>(
              <div key={o.id||i} style={{padding:'10px 0',borderBottom:i<grpOrders.length-1?'1px dashed #f0f0f0':'none'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
                  <div>
                    <div style={{fontSize:13,fontWeight:700}}>{o.name} → {o.location}</div>
                    {(o.adminCreated||o.bonusCouponCode)&&<div style={{display:'flex',gap:4,marginTop:3}}>{o.adminCreated&&<span style={{fontSize:10,fontWeight:700,padding:'1px 6px',borderRadius:6,background:'#e3f2fd',color:'#1565c0'}}>🛠 관리자 입력</span>}{o.bonusCouponCode&&<span style={{fontSize:10,fontWeight:700,padding:'1px 6px',borderRadius:6,background:'#fff3e0',color:'#e65100'}}>🎟 {o.bonusCouponCode}</span>}</div>}
                    <div style={{fontSize:11,color:'#888',marginTop:2}}>📅 {cleanLabel(o.deliveryLabel)} {o.deliveryTime}</div>
                    {o.extraRequest&&<div style={{fontSize:11,color:'#666',marginTop:1}}>📝 {o.extraRequest}</div>}
                    <div style={{fontSize:11,color:'#bbb',marginTop:2}}>{o.orderTime?new Date(o.orderTime).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''} 주문</div>
                    {o.items?.map((item,j)=><div key={j} style={{fontSize:12,color:'#555',marginTop:2}}>• {item.name} ({item.size}) ×{item.qty}</div>)}
                  </div>
                  <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:6,flexShrink:0,marginLeft:8}}>
                    <span style={{fontSize:14,fontWeight:700,color:P}}>{fmt(o.totalPrice||0)}</span>
                    <button onClick={()=>setDelConfirm(o.id||i)} style={{fontSize:11,padding:'3px 8px',border:'1px solid #ffcdd2',borderRadius:8,background:'#ffebee',color:'#c62828',cursor:'pointer',fontWeight:600}}>삭제</button>
                  </div>
                </div>
              </div>
            ))}
            <div style={{display:'flex',justifyContent:'space-between',paddingTop:10,marginTop:6,borderTop:'1px solid #f0f0f0'}}>
              <span style={{fontSize:13,fontWeight:600}}>소계</span>
              <span style={{fontSize:14,fontWeight:800,color:P}}>{fmt(total)}</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{display:'flex',flexDirection:'column',flex:1,minHeight:0}}>
      {/* 요약 카드 */}
      <div style={{display:'flex',gap:8,padding:'12px 16px',flexShrink:0}}>
        {[{label:'일반 전체',val:`${normalOrders.length}건`,sub:fmt(totalRevenue)},{label:'이번달',val:`${(byMon[thisMonth]||[]).length}건`,sub:fmt(monthRevenue)},{label:'오늘',val:`${todayCnt}건`,sub:''},{label:'🎟 쿠폰',val:`${couponOrders.length}건`,sub:''}].map(c=>(
          <div key={c.label} style={{flex:1,background:'#f0faf4',borderRadius:12,padding:'10px 8px',textAlign:'center'}}>
            <div style={{fontSize:10,color:'#888',marginBottom:2}}>{c.label}</div>
            <div style={{fontSize:16,fontWeight:800,color:P}}>{c.val}</div>
            {c.sub&&<div style={{fontSize:10,color:'#888',marginTop:1}}>{c.sub}</div>}
          </div>
        ))}
      </div>
      <div style={{padding:'0 16px 10px',flexShrink:0}}>
        <button onClick={()=>setAdding(true)} style={{width:'100%',height:42,borderRadius:21,border:`1.5px dashed ${P}`,background:PLIGHT,color:P,fontSize:14,fontWeight:700,cursor:'pointer'}}>➕ 주문 직접 넣기 (관리자)</button>
      </div>
      {/* 서브탭 */}
      <div style={{display:'flex',borderBottom:'2px solid #f0f0f0',flexShrink:0}}>
        {[{id:'daily',label:'📅 일별'},{id:'monthly',label:'🗓 월별'},{id:'customer',label:'👤 주문자별'},{id:'coupon',label:`🎟 쿠폰 (${couponOrders.length})`}].map(t=>(
          <button key={t.id} onClick={()=>setSubTab(t.id)} style={{flex:1,padding:'10px 4px',border:'none',background:'none',fontSize:12,fontWeight:700,cursor:'pointer',color:'#111',borderBottom:`2px solid ${subTab===t.id?P:'transparent'}`,marginBottom:-2}}>{t.label}</button>
        ))}
      </div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,paddingTop:8}}>
        {orders.length===0&&<div style={S.empty}>주문 내역이 없습니다</div>}
        {subTab==='daily'&&dateKeys.map(k=>(
          <GroupRow key={k} groupKey={`d_${k}`} label={fmtDate(k)} sub={`${byDate[k].length}건`} orders={byDate[k]} />
        ))}
        {subTab==='monthly'&&monKeys.map(k=>(
          <GroupRow key={k} groupKey={`m_${k}`} label={fmtMonth(k)} sub={`${byMon[k].length}건`} orders={byMon[k]} />
        ))}
        {subTab==='customer'&&(
          <div style={{padding:'4px 16px 10px'}}>
            <div style={{display:'flex',gap:6,overflowX:'auto',paddingBottom:4}}>
              {custMonths.map(m=><button key={m} onClick={()=>setCustMonth(m)} style={{flexShrink:0,padding:'6px 12px',borderRadius:16,border:`1.5px solid ${custMonth===m?P:'#ddd'}`,background:custMonth===m?P:'#fff',color:custMonth===m?'#fff':'#555',fontSize:12,fontWeight:700,cursor:'pointer'}}>{fmtMonth(m)}</button>)}
            </div>
            <div style={{fontSize:11,color:'#888',marginTop:6}}>{fmtMonth(custMonth)} 주문자별 합계 · 쿠폰 주문 제외 · {mLimit?`월 한도 ${fmt(mLimit)}`:'월 한도 해제 중'} · 많이 쓴 순</div>
            {custKeys.length===0&&<div style={{...S.empty,padding:'30px 0'}}>이 달 주문이 없습니다</div>}
          </div>
        )}
        {subTab==='customer'&&custKeys.map(k=>{ const tot=byCust[k].reduce((s,o)=>s+(o.totalPrice||0),0); const over=mLimit&&tot>mLimit; return (
          <GroupRow key={custMonth+k} groupKey={`c_${custMonth}_${k}`} label={`👤 ${k}${over?' ⚠️':''}`} sub={mLimit?`한도 ${fmt(mLimit)}${over?' 초과':''}`:fmtMonth(custMonth)} orders={byCust[k]} />
        ); })}
        {subTab==='coupon'&&couponOrders.length===0&&<div style={S.empty}>쿠폰으로 접수된 주문이 없습니다</div>}
        {subTab==='coupon'&&couponKeys.map(k=>(
          <GroupRow key={k} groupKey={`k_${k}`} label={`🎟 ${fmtDate(k)}`} sub={`쿠폰 ${byCoupon[k].length}건`} orders={byCoupon[k]} />
        ))}
      </div>
    </div>
  );
}

// ─── SETTINGS TAB ─────────────────────────────────────────────
const ICON_SECTIONS = [
  { label:'☕ 커피/에스프레소', icons:['☕','🫖','🧋','🤎','🫘','⚗️','🫙','🥐','🧇','🍵','🫧','🧉','🍶','🥃','🫚','🥜','🌰','🧆','🍫','🍬','🍭','🍩','🍪','🧁','🎂','🍰','🍮','🍯','🥧','🍡','🍢','🧇','🥞','🫓','🥨','🧀'] },
  { label:'🥤 탄산/청량음료',   icons:['🥤','🧃','💧','🫧','🧊','❄️','🌊','🫙','🍺','🍻','🥂','🍷','🍾','🫗','🍸','🍹','🧉','🥛','🍼','🌿','🍃','🌱','🍀','🌺','🌸','🌼','🌻','🌹','🌷','💐','🌾','🍁','🍂','🍄','🫑','🥒'] },
  { label:'🍹 특별/칵테일',     icons:['🍹','🍸','🥂','🍷','🍾','🫗','🍻','🧉','🍶','🥃','🫖','☕','🧋','🍵','🥤','🧃','🫙','💧','🧊','❄️','🔥','✨','⭐','🌟','💫','🎊','🎉','🎈','🎀','🎁','🏆','🥇','🥈','🥉','💎','👑'] },
  { label:'🥛 밀크/유제품',     icons:['🥛','🍦','🍧','🍨','🧈','🫙','🍮','🥮','🧁','🎂','🍰','🍩','🍪','🍫','🍬','🍭','🥧','🍡','🍢','🧆','🥞','🧇','🥐','🍞','🫓','🥨','🧀','🥚','🍳','🫕','🥘','🍲','🫔','🌮','🌯','🍱'] },
  { label:'🍓 딸기/베리류',     icons:['🍓','🫐','🍒','🍑','🍇','🍈','🍎','🍏','🍐','🍊','🍋','🍌','🍉','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🫑','🥦','🥬','🥒','🌽','🫛','🧄','🧅','🥕','🌶️','🫚','🥜','🌰','🫘','🍄','🪸'] },
  { label:'🥭 트로피컬/열대',   icons:['🥭','🍍','🥥','🍌','🍉','🥝','🌴','🌺','🌸','🌼','🌻','🌹','🌷','💐','🌾','🎋','🎍','🍀','🌿','🍃','🌱','🌲','🌵','🍁','🍂','🍄','🌊','🏖️','🏝️','🌅','🌄','⛅','🌤️','☀️','🌞','🌈'] },
  { label:'🌿 티/허브/건강',    icons:['🌿','🍃','🌱','🌾','🍀','🌲','🌵','🌴','🎋','🎍','🍁','🍂','🍄','🌺','🌸','🌼','🌻','🌹','🌷','💐','🫧','💧','🧊','❄️','🔥','☀️','🌙','⭐','✨','💫','🌟','🌈','⛅','🌤️','🌊','🏔️'] },
  { label:'🍫 디저트/간식',     icons:['🍫','🍬','🍭','🍩','🍪','🧁','🎂','🍰','🍮','🍯','🥧','🍡','🍢','🧆','🥞','🧇','🥐','🍞','🫓','🥨','🧀','🍦','🍧','🍨','🥮','🍱','🍣','🍤','🍙','🍚','🍘','🍥','🥟','🫙','🧂','🍡'] },
  { label:'✨ 이벤트/특별',     icons:['⭐','🌟','✨','🔥','❄️','🌈','🎉','🎊','🏆','🥇','💎','🎁','🎀','🎈','🎂','🎆','🎇','🧨','🎠','🎡','🎢','🎪','🎭','🎨','🎬','🎤','🎧','🎵','🎶','🎺','🎸','🎹','🥁','🎲','🎯','🎳'] },
  { label:'💚 색상/테마',       icons:['💚','💛','🩷','💙','🩵','❤️','🧡','💜','🤍','🩶','🤎','🖤','💝','💖','💗','💓','💞','💕','💟','❣️','💔','🫀','🫶','👍','✌️','🤞','🙌','👏','🤝','🫂','💪','🦾','🙏','☝️','🫵','💫'] },
  { label:'🏫 학교/교육',       icons:['🏫','📚','✏️','🎒','🎓','📝','🔖','📌','🎯','🏅','🌏','🙌','📖','📕','📗','📘','📙','📒','📓','📔','📃','📄','📑','📊','📈','📉','🗒️','🗓️','📅','📆','🗑️','📁','📂','🗂️','🖇️','📎'] },
  { label:'🎨 기타/재미',       icons:['🎨','🎭','🎪','🎠','🎡','🎢','🎯','🎲','🎮','🕹️','🎸','🎵','🎶','🎤','🎧','🎺','🎹','🥁','🎻','🎷','🪗','🪘','🎬','🎥','📷','📸','🔭','🔬','🧪','🧫','🧬','🔋','💡','🔦','🕯️','🪔'] },
  { label:'🐾 동물/자연',       icons:['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🐦','🦆','🦅','🦉','🦇','🐺','🐗','🦄','🐝','🦋','🐛','🐌','🐞','🐜','🦟','🦗','🕷️','🦂','🐢'] },
];

function IconPicker({ value, onChange, placeholder='🥤', small=false }) {
  const [open,setOpen]=useState(false);
  const btnSize = small ? {width:48,height:44,fontSize:22} : {width:56,height:52,fontSize:26};
  return (
    <div style={{position:'relative'}}>
      <button onClick={()=>setOpen(p=>!p)} style={{...btnSize,border:'2px solid #e0e0e0',borderRadius:12,background:'#f8f8f8',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>
        {value?.startsWith('emoji:')?value.replace('emoji:',''):value||placeholder}
      </button>
      {open&&(
        <div style={{position:'absolute',top:60,left:0,background:'#fff',border:'1px solid #e0e0e0',borderRadius:16,padding:14,zIndex:300,boxShadow:'0 8px 40px rgba(0,0,0,0.18)',width:320,maxHeight:420,overflowY:'auto'}}>
          <div style={{fontSize:12,fontWeight:700,color:P,marginBottom:10}}>아이콘 선택</div>
          {ICON_SECTIONS.map(sec=>(
            <div key={sec.label} style={{marginBottom:12}}>
              <div style={{fontSize:11,fontWeight:700,color:'#888',marginBottom:6,paddingBottom:4,borderBottom:'1px solid #f0f0f0'}}>{sec.label}</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
                {sec.icons.map(ic=>(
                  <button key={ic} onClick={()=>{onChange(ic);setOpen(false);}} style={{width:34,height:34,fontSize:19,border:`2px solid ${value===ic?P:'transparent'}`,borderRadius:8,background:value===ic?'#f0faf4':'none',cursor:'pointer'}}>
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div style={{borderTop:'1px solid #f0f0f0',paddingTop:10,marginTop:4}}>
            <div style={{fontSize:11,fontWeight:700,color:'#888',marginBottom:4}}>직접 입력</div>
            <input value={value?.startsWith('emoji:')?value.replace('emoji:',''):value||''} onChange={e=>onChange(e.target.value)} placeholder="이모지 직접 입력" style={{...S.input,marginBottom:0,fontSize:18,textAlign:'center'}} />
          </div>
          <button onClick={()=>setOpen(false)} style={{width:'100%',marginTop:8,padding:'8px',border:'none',borderRadius:10,background:'#f5f5f5',cursor:'pointer',fontSize:13,fontWeight:600,color:'#555'}}>닫기 ✕</button>
        </div>
      )}
    </div>
  );
}

// 음료 이미지/아이콘 렌더러
function DrinkImg({ src, alt, style }) {
  // 사진을 못 불러오면 그 자리만 🥤로 바꿈 (예전처럼 감싼 버튼 전체를 덮어써서 음료 이름·가격이 사라지지 않게)
  const [brokenSrc, setBrokenSrc] = useState(null);
  const placeholder = <div style={{...style,display:'flex',alignItems:'center',justifyContent:'center',background:'#f0faf4',fontSize:28}}>🥤</div>;
  if (!src || src === '' || brokenSrc === src) return placeholder;
  if (src.startsWith('emoji:')) {
    const em = src.replace('emoji:','');
    return <div style={{...style,display:'flex',alignItems:'center',justifyContent:'center',background:'linear-gradient(135deg,#f0faf4,#e8f5e9)',fontSize:Math.floor((parseInt(style.width)||60)*0.55)}}>{em}</div>;
  }
  return <img src={src} alt={alt||''} style={style} onError={()=>setBrokenSrc(src)} />;
}

// 카테고리용 EmojiPicker (기존 호환)
function EmojiPicker({ value, onChange }) {
  return <IconPicker value={value} onChange={onChange} placeholder='🏫' />;
}

function TextStyleBar({ label, value={}, onChange }) {
  const upd = (k,v) => onChange({...value,[k]:v});
  return (
    <div style={{marginBottom:16}}>
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:6}}>{label}</div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
        <button onClick={()=>upd('bold',!value.bold)} style={{width:34,height:34,borderRadius:8,border:`1.5px solid ${value.bold?P:'#ddd'}`,background:value.bold?PLIGHT:'#fff',fontWeight:800,fontSize:14,cursor:'pointer',color:value.bold?P:'#555'}}>B</button>
        <button onClick={()=>upd('italic',!value.italic)} style={{width:34,height:34,borderRadius:8,border:`1.5px solid ${value.italic?P:'#ddd'}`,background:value.italic?PLIGHT:'#fff',fontStyle:'italic',fontWeight:700,fontSize:14,cursor:'pointer',color:value.italic?P:'#555'}}>I</button>
        <button onClick={()=>upd('underline',!value.underline)} style={{width:34,height:34,borderRadius:8,border:`1.5px solid ${value.underline?P:'#ddd'}`,background:value.underline?PLIGHT:'#fff',textDecoration:'underline',fontWeight:700,fontSize:14,cursor:'pointer',color:value.underline?P:'#555'}}>U</button>
        <div style={{display:'flex',alignItems:'center',gap:4}}>
          <button onClick={()=>upd('size',Math.max(8,(value.size||14)-1))} style={{width:28,height:34,borderRadius:8,border:'1px solid #ddd',background:'#fff',cursor:'pointer',fontSize:14,color:'#555'}}>−</button>
          <span style={{fontSize:13,fontWeight:700,minWidth:28,textAlign:'center'}}>{value.size||14}px</span>
          <button onClick={()=>upd('size',Math.min(40,(value.size||14)+1))} style={{width:28,height:34,borderRadius:8,border:'1px solid #ddd',background:'#fff',cursor:'pointer',fontSize:14,color:'#555'}}>+</button>
        </div>
        <div style={{display:'flex',gap:4,alignItems:'center'}}>
          <input type="color" value={value.color||'#ffffff'} onChange={e=>upd('color',e.target.value)} style={{width:34,height:34,border:'1px solid #ddd',borderRadius:8,cursor:'pointer',padding:2}} />
          <button onClick={()=>upd('color','')} style={{padding:'4px 8px',border:'1px solid #ddd',borderRadius:8,background:'#f5f5f5',fontSize:11,cursor:'pointer',color:'#666'}}>기본</button>
        </div>
      </div>
    </div>
  );
}

function CouponManager() {
  const [coupons,setCoupons]=useState(null);
  const [creating,setCreating]=useState(false);
  const [newMax,setNewMax]=useState(1);
  const [newType,setNewType]=useState('limit');
  const refresh = ()=>listCoupons().then(setCoupons);
  useEffect(()=>{ refresh(); },[]);
  const create = async()=>{
    setCreating(true);
    await createCoupon(newMax, newType);
    await refresh();
    setCreating(false);
  };
  // 발급 목적 — 학생에게는 둘 다 '보너스 쿠폰'으로만 보이고, 여기 관리자 화면에서만 용도를 구분합니다
  const PURPOSE = {
    limit: { title:'운영시간 내 — 주문건수 초과 허용', desc:'운영시간 안에서, 한도(월/일 잔수)만 넘겨서 주문 가능' },
    all:   { title:'운영시간 외 — 전체 허용', desc:'운영시간이 아니거나 한도를 넘겨도 상관없이 주문 가능' },
  };
  const BADGE = { limit:{icon:'🎁',color:'#1565c0',bg:'#e3f2fd'}, all:{icon:'🎁',color:'#e65100',bg:'#fff3e0'} };
  return (
    <div style={{background:'#f8f8f8',borderRadius:14,padding:14,marginBottom:16}}>
      <div style={{fontSize:13,color:'#555',marginBottom:12}}>학생에게는 모두 <b>보너스 쿠폰</b>으로만 보입니다. 발급할 때 용도만 구분해서 고르세요.</div>
      <div style={{display:'flex',gap:6,marginBottom:10}}>
        {Object.entries(PURPOSE).map(([key,p])=>(
          <button key={key} onClick={()=>setNewType(key)} style={{flex:1,padding:'10px 8px',border:`1.5px solid ${newType===key?BADGE[key].color:'#ddd'}`,borderRadius:10,background:newType===key?BADGE[key].bg:'#fff',color:newType===key?BADGE[key].color:'#888',fontSize:12,fontWeight:700,cursor:'pointer',textAlign:'left'}}>
            <div>{p.title}</div>
            <div style={{fontSize:10,fontWeight:400,marginTop:3,opacity:0.85}}>{p.desc}</div>
          </button>
        ))}
      </div>
      <div style={{display:'flex',gap:8,alignItems:'center',marginBottom:14}}>
        <div style={{display:'flex',alignItems:'center',gap:6}}>
          <span style={{fontSize:12,color:'#666'}}>사용 횟수</span>
          <input type="number" min={0} value={newMax} onChange={e=>setNewMax(Math.max(0,Number(e.target.value)||0))} style={{width:56,padding:'7px 8px',border:'1px solid #ddd',borderRadius:8,fontSize:13,textAlign:'center'}} />
          <span style={{fontSize:11,color:'#999'}}>(0=무제한)</span>
        </div>
        <button onClick={create} disabled={creating} style={{marginLeft:'auto',padding:'8px 16px',border:'none',borderRadius:18,background:P,color:'#fff',fontSize:13,fontWeight:700,cursor:'pointer'}}>{creating?'발급중...':'+ 보너스 쿠폰 발급'}</button>
      </div>
      {coupons===null&&<div style={{fontSize:12,color:'#999',textAlign:'center',padding:8}}>불러오는 중...</div>}
      {coupons&&coupons.length===0&&<div style={{fontSize:12,color:'#999',textAlign:'center',padding:8}}>발급된 쿠폰이 없습니다</div>}
      {coupons&&coupons.map(c=>{ const ctype=(c.type==='time'?'all':(c.type||'limit')); const b=BADGE[ctype]; return (
        <div key={c.code} style={{display:'flex',alignItems:'center',gap:8,background:'#fff',borderRadius:10,padding:'9px 12px',marginBottom:6,opacity:c.active?1:0.5}}>
          <span style={{fontSize:10,fontWeight:700,padding:'3px 7px',borderRadius:8,background:b.bg,color:b.color,flexShrink:0}}>{b.icon} 보너스</span>
          <span style={{fontSize:10,color:'#999',flexShrink:0}}>{PURPOSE[ctype].title}</span>
          <span style={{fontFamily:'monospace',fontSize:15,fontWeight:800,letterSpacing:1,color:P}}>{c.code}</span>
          <span style={{fontSize:11,color:'#888',flex:1,textAlign:'right'}}>{c.usedCount||0}{c.maxUses>0?` / ${c.maxUses}`:''}회</span>
          <button onClick={()=>toggleCoupon(c.code,!c.active).then(refresh)} style={{fontSize:11,padding:'4px 9px',border:'1px solid #ddd',borderRadius:8,background:c.active?'#fff':'#f0f0f0',color:c.active?'#555':'#999',cursor:'pointer'}}>{c.active?'사용중':'비활성'}</button>
          <button onClick={()=>deleteCoupon(c.code).then(refresh)} style={{fontSize:11,padding:'4px 9px',border:'1px solid #ffcdd2',borderRadius:8,background:'#ffebee',color:'#c62828',cursor:'pointer'}}>삭제</button>
        </div>
      ); })}
    </div>
  );
}
const SET_GROUPS=[{id:'ops',label:'⏰ 운영'},{id:'event',label:'🎉 행사·이벤트'},{id:'look',label:'🎨 화면'},{id:'etc',label:'🔔 알림·보안'}];
// 관리자 설정 카드: 제목 줄을 누르면 펼치고 접음. 오른쪽에 지금 상태(켜짐·꺼짐·값) 표시
function SetCard({ title, badge, open, onToggle, children }) {
  const tone = { on:['#e8f5e9','#2e7d32'], off:['#f2f2f2','#999'], orange:['#fff3e0','#e65100'], red:['#ffebee','#c62828'], info:[PLIGHT,P] };
  const [bg,fg] = badge ? (tone[badge[1]]||tone.info) : [];
  return (
    <div style={{border:'1px solid #ececec',borderRadius:14,marginBottom:10,background:'#fff',overflow:'hidden',boxShadow:open?'0 2px 10px rgba(0,0,0,0.05)':'none'}}>
      <button onClick={onToggle} aria-expanded={open} style={{width:'100%',display:'flex',alignItems:'center',gap:8,padding:'13px 14px',border:'none',background:open?'#fafafa':'#fff',cursor:'pointer',textAlign:'left',color:'#222'}}>
        <span style={{flex:1,fontSize:14,fontWeight:700}}>{title}</span>
        {badge&&badge[0]&&<span style={{fontSize:11,fontWeight:700,padding:'3px 9px',borderRadius:10,background:bg,color:fg,maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{badge[0]}</span>}
        <span style={{color:'#aaa',fontSize:12,transform:open?'rotate(180deg)':'none',transition:'transform 0.2s'}}>▼</span>
      </button>
      {open&&<div style={{padding:'12px 14px 14px',borderTop:'1px solid #f3f3f3'}}>{children}</div>}
    </div>
  );
}
function SettingsTab({ settings, drinks=[], onSave }) {
  const [form,setForm]=useState({...INIT_SETTINGS,...settings,school:{...INIT_SETTINGS.school,...settings.school},banner:{...INIT_SETTINGS.banner,...settings.banner},deliveryHours:{...INIT_DH,...settings.deliveryHours},themeId:settings.themeId||'green',dailyLimit:settings.dailyLimit??15,slotLimit:settings.slotLimit??3,orderStartEnabled:settings.orderStartEnabled??false,orderStartTime:settings.orderStartTime||'08:00',quizEnabled:settings.quizEnabled??false,quizTitle:settings.quizTitle||INIT_SETTINGS.quizTitle,quizQuestions:(settings.quizQuestions&&settings.quizQuestions.length)?settings.quizQuestions:INIT_SETTINGS.quizQuestions,consentText:settings.consentText??INIT_SETTINGS.consentText});
  const [saved,setSaved]=useState(false);
  const [testing,setTesting]=useState(null);
  const [testResult,setTestResult]=useState(null);
  const [bannerImgRef]=useState({current:null});

  const save=()=>{ onSave(form); setSaved(true); setTimeout(()=>setSaved(false),2000); };
  const [group,setGroup]=useState('ops');
  const [openCards,setOpenCards]=useState({closed:true});
  const toggleCard=(k)=>setOpenCards(p=>({...p,[k]:!p[k]}));
  const [baseline,setBaseline]=useState(()=>JSON.stringify(form));
  const dirty=JSON.stringify(form)!==baseline;
  const upSchool=(k,v)=>setForm(p=>({...p,school:{...p.school,[k]:v}}));
  const upBanner=(k,v)=>setForm(p=>({...p,banner:{...p.banner,[k]:v}}));
  const upDH=(day,k,v)=>setForm(p=>({...p,deliveryHours:{...p.deliveryHours,[day]:{...p.deliveryHours[day],[k]:v}}}));
  const toggleBlockSlot=(day,slot)=>setForm(p=>{
    const cur=p.deliveryHours[day]||{};
    const blocked=cur.blockedSlots||[];
    const next=blocked.includes(slot)?blocked.filter(s=>s!==slot):[...blocked,slot];
    return {...p,deliveryHours:{...p.deliveryHours,[day]:{...cur,blockedSlots:next}}};
  });
  const getAllSlotsForDay=(cfg)=>{
    if(!cfg?.enabled) return [];
    const s2=parseTimeMin(cfg.start), e2=parseTimeMin(cfg.end);
    const all=[]; for(let m=s2; m<=e2; m+=10){ all.push(`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`); }
    return all;
  };
  const upTg=(k,v)=>setForm(p=>({...p,telegram:{...p.telegram,[k]:v}}));
  const upKk=(k,v)=>setForm(p=>({...p,kakao:{...p.kakao,[k]:v}}));

  const handleBannerImg=(e)=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=ev=>upBanner('image',ev.target.result); r.readAsDataURL(f); };
  const testTg=async()=>{ setTesting('tg');setTestResult(null); const r=await sendTelegram(form.telegram.token,form.telegram.chatId,`✅ [${form.school?.name||'학교'}] 텔레그램 연결 테스트 성공!`); setTestResult({s:'tg',...r}); setTesting(null); };
  const testKk=async()=>{ setTesting('kk');setTestResult(null); const r=await sendKakao(form.kakao.accessToken,`✅ 카카오톡 연결 테스트 성공!`); setTestResult({s:'kk',...r}); setTesting(null); };
  const imgFileRef=useRef();

  return (
    <div style={{flex:1,display:'flex',flexDirection:'column',minHeight:0}}>
      {/* 설정 묶음 고르기 */}
      <div style={{display:'flex',gap:6,padding:'10px 12px',borderBottom:'1px solid #f0f0f0',flexShrink:0,overflowX:'auto'}}>
        {SET_GROUPS.map(g=><button key={g.id} onClick={()=>setGroup(g.id)} style={{flexShrink:0,padding:'7px 12px',borderRadius:16,border:`1.5px solid ${group===g.id?P:'#e0e0e0'}`,background:group===g.id?P:'#fff',color:group===g.id?'#fff':'#555',fontSize:12,fontWeight:700,cursor:'pointer'}}>{g.label}</button>)}
      </div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,padding:'12px 14px 20px'}}>
      {group==='ops' && <>
        <SetCard title="🏖️ 휴무 모드" badge={closedActive(form)?['닫혀 있음','red']:form.closedEnabled?['예약됨','orange']:['꺼짐','off']} open={!!openCards['closed']} onToggle={()=>toggleCard('closed')}>
    {(()=>{ const on=!!form.closedEnabled; const t=localDateStr(); const ci=closedInfo(form);
      const st = !on ? {t:'꺼져 있어요 (평소처럼 운영)',c:'#888'} : (form.closedStart&&t<form.closedStart) ? {t:`${form.closedStart}부터 닫혀요`,c:'#e65100'} : (form.closedEnd&&t>form.closedEnd) ? {t:'기간이 끝나 다시 열렸어요',c:'#888'} : {t:`지금 닫혀 있어요${form.closedEnd?` (${form.closedEnd}까지, 다음 날 자동으로 열림)`:' (끌 때까지)'}`,c:'#c62828'};
      const lab={fontSize:12,fontWeight:600,color:'#555',margin:'10px 0 4px'}; const inp={...S.input,marginBottom:0,width:'100%',boxSizing:'border-box',minWidth:0};
      return (
      <div>
        <div style={{fontSize:12,color:'#666',marginBottom:10,lineHeight:1.6}}>방학·시험 기간처럼 운영하지 않을 때 켜 두세요. 손님에게는 안내 화면만 보이고, 관리자는 안내 화면 구석의 ⚙️로 들어올 수 있어요.</div>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'4px 0'}}><span style={{fontSize:13,fontWeight:700}}>휴무 모드 사용</span><Tog on={on} color={P} onChange={()=>setForm(p=>({...p,closedEnabled:!on}))} /></div>
        <div style={{fontSize:12,fontWeight:700,color:st.c,margin:'4px 0 6px'}}>● {st.t}</div>
        <div style={lab}>쉬는 이유</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
          {Object.entries({winter:'☃️ 겨울방학',summer:'🏖️ 여름방학',exam:'📚 시험 기간',other:'🔧 임시 휴무'}).map(([k,l])=>{ const sel=(form.closedReason||'winter')===k; return <button key={k} onClick={()=>setForm(p=>({...p,closedReason:k}))} style={{padding:'8px 4px',border:`2px solid ${sel?P:'#e0e0e0'}`,borderRadius:10,background:sel?PLIGHT:'#fff',color:sel?P:'#555',fontSize:13,fontWeight:700,cursor:'pointer'}}>{l}</button>; })}
        </div>
        <div style={{display:'flex',gap:8}}>
          <div style={{flex:1,minWidth:0}}><div style={lab}>닫는 날 (비우면 바로)</div><input type="date" value={form.closedStart||''} onChange={e=>setForm(p=>({...p,closedStart:e.target.value}))} style={inp} /></div>
          <div style={{flex:1,minWidth:0}}><div style={lab}>이날까지 닫음</div><input type="date" value={form.closedEnd||''} onChange={e=>setForm(p=>({...p,closedEnd:e.target.value}))} style={inp} /></div>
        </div>
        <div style={lab}>다시 여는 날 안내 (선택)</div>
        <input value={form.closedReopen||''} onChange={e=>setForm(p=>({...p,closedReopen:e.target.value}))} placeholder="예) 3월 4일" style={inp} />
        <div style={lab}>안내 제목 (비우면 기본 문구)</div>
        <input value={form.closedTitle||''} onChange={e=>setForm(p=>({...p,closedTitle:e.target.value}))} placeholder={(CLOSED_PRESETS[form.closedReason]||CLOSED_PRESETS.winter).title} style={inp} />
        <div style={lab}>안내 문구 (비우면 기본 문구)</div>
        <textarea value={form.closedMessage||''} onChange={e=>setForm(p=>({...p,closedMessage:e.target.value}))} placeholder={(CLOSED_PRESETS[form.closedReason]||CLOSED_PRESETS.winter).message} rows={2} style={{...inp,resize:'vertical',fontFamily:'inherit'}} />
        <div style={lab}>손님 화면 미리보기</div>
        <div style={{height:300,borderRadius:14,overflow:'hidden',border:'1px solid #e0e0e0',display:'flex'}}><ClosedScreen info={ci} schoolName={form.school?.name||'Cafe Daun'} onAdmin={()=>{}} /></div>
      </div>
    ); })()}
        </SetCard>
        <SetCard title="⏰ 주문 접수 시작 시간" badge={form.orderStartEnabled?[(form.orderStartTime||'')+'부터','on']:['제한 없음','off']} open={!!openCards['orderstart']} onToggle={()=>toggleCard('orderstart')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>접수 시작 시간 제한 사용</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>설정한 시간 이전에는 주문할 수 없습니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,orderStartEnabled:!p.orderStartEnabled}))} style={{width:48,height:26,borderRadius:13,border:'none',background:form.orderStartEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.orderStartEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.orderStartEnabled&&(
        <div>
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>접수 시작 시간</div>
          <select value={form.orderStartTime||'08:00'} onChange={e=>setForm(p=>({...p,orderStartTime:e.target.value}))} style={{width:'100%',padding:'10px 8px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:14,background:'#fff',cursor:'pointer',color:'#111',fontWeight:700}}>
            {ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
          </select>
          <div style={{fontSize:11,color:P,marginTop:8,textAlign:'center'}}>매일 {form.orderStartTime||'08:00'} 부터 주문 접수 시작</div>
        </div>
      )}
    </div>
        </SetCard>
        <SetCard title="🕐 요일별 배달 시간" badge={[WDAY.filter((_,i)=>form.deliveryHours?.[i]?.enabled).join('·')||'운영일 없음','info']} open={!!openCards['dh']} onToggle={()=>toggleCard('dh')}>
    <div>
      {[1,2,3,4,5,6,0].map(day=>{
        const cfg=form.deliveryHours[day]||{enabled:false,start:'10:30',end:'14:30'};
        return (
          <div key={day} style={{borderBottom:'1px solid #ececec',paddingBottom:4}}>
            <div style={{display:'flex',alignItems:'center',gap:8,padding:'9px 0'}}>
            <div onClick={()=>upDH(day,'enabled',!cfg.enabled)} style={{width:44,height:24,borderRadius:12,background:cfg.enabled?P:'#ddd',position:'relative',cursor:'pointer',transition:'background 0.2s',flexShrink:0}}>
              <div style={{width:20,height:20,borderRadius:10,background:'#fff',position:'absolute',top:2,left:cfg.enabled?22:2,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
            </div>
            <span style={{fontSize:13,fontWeight:700,width:30,color:cfg.enabled?'#111':'#bbb'}}>{WDAY[day]}요일</span>
            {cfg.enabled?(
              <>
                <select value={cfg.start} onChange={e=>upDH(day,'start',e.target.value)} style={{flex:1,padding:'6px 4px',border:`1.5px solid ${P}`,borderRadius:8,fontSize:12,background:'#fff',cursor:'pointer',color:'#111',fontWeight:600}}>
                  {ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
                <span style={{fontSize:11,color:'#888'}}>~</span>
                <select value={cfg.end} onChange={e=>upDH(day,'end',e.target.value)} style={{flex:1,padding:'6px 4px',border:`1.5px solid ${P}`,borderRadius:8,fontSize:12,background:'#fff',cursor:'pointer',color:'#111',fontWeight:600}}>
                  {ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
              </>
            ):<span style={{fontSize:12,color:'#bbb',flex:1}}>배달 없음</span>}
            </div>
          {/* 슬롯 개별 활성/비활성 */}
          {cfg.enabled&&(()=>{
            const allSlots=getAllSlotsForDay(cfg);
            const blocked=cfg.blockedSlots||[];
            if(!allSlots.length) return null;
            const hours=[...new Set(allSlots.map(t=>t.split(':')[0]))];
            return (
              <div style={{paddingBottom:10,paddingLeft:4}}>
                <div style={{fontSize:11,color:'#888',marginBottom:6}}>시간대별 활성화 (클릭으로 비활성)</div>
                {hours.map(h=>(
                  <div key={h} style={{display:'flex',alignItems:'center',gap:4,marginBottom:4}}>
                    <span style={{fontSize:11,fontWeight:700,color:'#555',width:30}}>{h}시</span>
                    <div style={{display:'flex',gap:3,flexWrap:'wrap'}}>
                      {allSlots.filter(t=>t.startsWith(h+':')).map(t=>{
                        const isBlocked=blocked.includes(t);
                        return (
                          <button key={t} onClick={()=>toggleBlockSlot(day,t)}
                            style={{padding:'3px 7px',border:`1.5px solid ${isBlocked?'#ffcdd2':P}`,borderRadius:12,background:isBlocked?'#ffebee':PLIGHT,color:isBlocked?'#e53935':P,fontSize:11,fontWeight:700,cursor:'pointer',textDecoration:isBlocked?'line-through':'none'}}>
                            {t.split(':')[1]}분
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
          </div>
        );
      })}
    </div>
        </SetCard>
        <SetCard title="⏱️ 10분당 최대 잔 수" badge={[(form.slotLimit??3)+'잔','info']} open={!!openCards['slot']} onToggle={()=>toggleCard('slot')}>
    <div>
      <div style={{fontSize:13,color:'#555',marginBottom:12}}>같은 배달 시간(10분 슬롯)에 받을 수 있는 최대 잔 수 (2잔 주문은 2자리)</div>
      <div style={{display:'flex',alignItems:'center',gap:12}}>
        <button onClick={()=>setForm(p=>({...p,slotLimit:Math.max(1,(p.slotLimit??3)-1)}))} style={{width:40,height:40,borderRadius:50,border:`1.5px solid ${P}`,background:'#fff',cursor:'pointer',fontSize:20,color:P,fontWeight:700}}>－</button>
        <div style={{flex:1,textAlign:'center'}}>
          <div style={{fontSize:36,fontWeight:800,color:P}}>{form.slotLimit??3}</div>
          <div style={{fontSize:12,color:'#888'}}>잔 / 10분</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,slotLimit:Math.min(20,(p.slotLimit??3)+1)}))} style={{width:40,height:40,borderRadius:50,border:`1.5px solid ${P}`,background:'#fff',cursor:'pointer',fontSize:20,color:P,fontWeight:700}}>＋</button>
      </div>
      <div style={{display:'flex',gap:8,marginTop:12,flexWrap:'wrap'}}>
        {[1,2,3,5,10,20].map(n=>(
          <button key={n} onClick={()=>setForm(p=>({...p,slotLimit:n}))} style={{flex:1,minWidth:40,padding:'6px 0',border:`1.5px solid ${(form.slotLimit??3)===n?P:'#ddd'}`,borderRadius:20,background:(form.slotLimit??3)===n?P:'#fff',color:(form.slotLimit??3)===n?'#fff':'#555',fontSize:13,fontWeight:700,cursor:'pointer'}}>{n}건</button>
        ))}
      </div>
      <div style={{fontSize:11,color:'#888',marginTop:8}}>예: 4잔 설정 시 10:30에 1잔+1잔+2잔이 주문되면 해당 시간 마감</div>
    </div>
        </SetCard>
        <SetCard title="🧋 하루 주문 수량 한도" badge={[(form.dailyLimit??15)+'잔','info']} open={!!openCards['daily']} onToggle={()=>toggleCard('daily')}>
    <div>
      <div style={{fontSize:13,color:'#555',marginBottom:12}}>하루 전체 주문 가능한 최대 음료 잔 수를 설정합니다</div>
      <div style={{display:'flex',alignItems:'center',gap:12}}>
        <button onClick={()=>setForm(p=>({...p,dailyLimit:Math.max(1,(p.dailyLimit??15)-1)}))} style={{width:40,height:40,borderRadius:50,border:`1.5px solid ${P}`,background:'#fff',fontSize:20,cursor:'pointer',color:P,fontWeight:700}}>－</button>
        <div style={{flex:1,textAlign:'center'}}>
          <div style={{fontSize:36,fontWeight:800,color:P}}>{form.dailyLimit??15}</div>
          <div style={{fontSize:12,color:'#888'}}>잔 / 하루</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,dailyLimit:Math.min(150,(p.dailyLimit??15)+1)}))} style={{width:40,height:40,borderRadius:50,border:`1.5px solid ${P}`,background:'#fff',fontSize:20,cursor:'pointer',color:P,fontWeight:700}}>＋</button>
      </div>
      <div style={{display:'flex',gap:8,marginTop:12,flexWrap:'wrap'}}>
        {[10,20,30,50,100,150].map(n=>(
          <button key={n} onClick={()=>setForm(p=>({...p,dailyLimit:n}))} style={{flex:1,minWidth:40,padding:'6px 0',border:`1.5px solid ${(form.dailyLimit??15)===n?P:'#ddd'}`,borderRadius:20,background:(form.dailyLimit??15)===n?P:'#fff',color:(form.dailyLimit??15)===n?'#fff':'#555',fontSize:13,fontWeight:700,cursor:'pointer'}}>{n}잔</button>
        ))}
      </div>
    </div>
        </SetCard>
        <SetCard title="💳 1인 월 주문 한도" badge={monthlyLimitOf(form)?[fmt(monthlyLimitOf(form)),'info']:['해제 중','orange']} open={!!openCards['monthly']} onToggle={()=>toggleCard('monthly')}>
    <div>
      <div style={{fontSize:13,color:'#555',marginBottom:10}}>한 사람이 한 달에 주문할 수 있는 금액입니다. 이벤트나 연속 운영 때는 풀어 둘 수 있어요.</div>
      <div style={{display:'flex',gap:6,marginBottom:10}}>
        {[{id:'on',label:'적용'},{id:'off',label:'해제'},{id:'period',label:'기간만 해제'}].map(o=>{ const on=(form.monthlyLimitMode||'on')===o.id; return (
          <button key={o.id} onClick={()=>setForm(p=>({...p,monthlyLimitMode:o.id}))} style={{flex:1,padding:'9px 4px',border:`2px solid ${on?P:'#e0e0e0'}`,borderRadius:10,background:on?PLIGHT:'#fff',color:on?P:'#555',fontSize:13,fontWeight:700,cursor:'pointer'}}>{o.label}</button>
        ); })}
      </div>
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:6}}>한도 금액</div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:6}}>
        {[10000,15000,20000,30000].map(n=>{ const on=(Number(form.monthlyLimitAmount)||10000)===n; return <button key={n} onClick={()=>setForm(p=>({...p,monthlyLimitAmount:n}))} style={{flex:1,minWidth:64,padding:'7px 0',border:`1.5px solid ${on?P:'#ddd'}`,borderRadius:20,background:on?P:'#fff',color:on?'#fff':'#555',fontSize:12,fontWeight:700,cursor:'pointer'}}>{fmt(n)}</button>; })}
      </div>
      <input type="number" min="1000" step="1000" value={form.monthlyLimitAmount??10000} onChange={e=>setForm(p=>({...p,monthlyLimitAmount:Number(e.target.value)||0}))} style={{...S.input,marginBottom:0}} aria-label="월 한도 금액" />
      {form.monthlyLimitMode==='period' && (
        <div style={{display:'flex',gap:8,marginTop:10}}>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>해제 시작일</div><input type="date" value={form.monthlyLimitOffStart||''} onChange={e=>setForm(p=>({...p,monthlyLimitOffStart:e.target.value}))} style={{...S.input,marginBottom:0,width:'100%',boxSizing:'border-box',minWidth:0}} /></div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>해제 종료일 (이날까지)</div><input type="date" value={form.monthlyLimitOffEnd||''} onChange={e=>setForm(p=>({...p,monthlyLimitOffEnd:e.target.value}))} style={{...S.input,marginBottom:0,width:'100%',boxSizing:'border-box',minWidth:0}} /></div>
        </div>
      )}
      {(()=>{ const lim=monthlyLimitOf(form); const mode=form.monthlyLimitMode||'on';
        const txt = lim ? (mode==='period' ? `● 지금은 적용 중 (${fmt(lim)}) · ${form.monthlyLimitOffStart||'…'} ~ ${form.monthlyLimitOffEnd||'…'} 동안 해제` : `● 지금 적용 중: 1인 한 달 ${fmt(lim)}`) : (mode==='period' ? `● 지금 해제 중 · ${form.monthlyLimitOffEnd?form.monthlyLimitOffEnd+'까지, 다음 날 자동으로 다시 적용':'종료일 없음'}` : '● 지금 해제 중 · 다시 켤 때까지 한도 없이 주문');
        return <div style={{fontSize:12,fontWeight:700,color:lim?'#2e7d32':'#e65100',marginTop:10}}>{txt}</div>; })()}
    </div>
        </SetCard>
      </>}
      {group==='event' && <>
        <SetCard title="🎄 크리스마스 에디션" badge={xmasActive(form)?['적용 중','on']:form.xmasEnabled?['예약됨','orange']:['꺼짐','off']} open={!!openCards['xmas']} onToggle={()=>toggleCard('xmas')}>
    <div>
      <XmasSettings form={form} setForm={setForm} themeColor={P} Toggle={Tog} inputStyle={{...S.input,marginBottom:0}} />
    </div>
        </SetCard>
        <SetCard title="🎟️ 쿠폰 전용 주문 이벤트" badge={form.couponOnlyEnabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['coupon']} onToggle={()=>toggleCard('coupon')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:form.couponOnlyEnabled?12:0}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>쿠폰으로만 주문 받기</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>켜면 일반 주문은 막히고, 쿠폰을 적용한 주문만 아래 시간대에 받습니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,couponOnlyEnabled:!p.couponOnlyEnabled,couponOnlyDate:!p.couponOnlyEnabled&&!p.couponOnlyDate?localDateStr():p.couponOnlyDate}))} aria-label="쿠폰 전용 이벤트 켜기/끄기" style={{width:48,height:26,borderRadius:13,border:'none',background:form.couponOnlyEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.couponOnlyEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.couponOnlyEnabled&&(()=>{ const os=form.orderStartEnabled?(form.orderStartTime||'08:00'):null, st=form.couponOnlyStart||'10:30', en=form.couponOnlyEnd||'14:30', bad=parseTimeMin(st)>parseTimeMin(en), badOrder=!!os&&parseTimeMin(os)>parseTimeMin(en);
        const today=localDateStr(), dt=form.couponOnlyDate||'';
        const [, dm, dd] = dt.split('-').map(Number);
        const dayMsg = !dt ? {c:'#e65100',t:'⚠️ 날짜가 비어 있어요. 이대로면 끌 때까지 매일 적용됩니다.'}
          : dt===today ? {c:P,t:'✅ 오늘 적용 중'}
          : dt<today ? {c:'#e65100',t:`⏹ ${dm}월 ${dd}일이 지나 자동으로 꺼져 있어요 (일반 주문 정상)`}
          : {c:'#555',t:`📅 ${dm}월 ${dd}일에 적용될 예정 (그 전까지는 일반 주문 정상)`};
        return (<div>
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>이벤트 날짜 (이 날에만 적용, 지나면 자동으로 꺼짐)</div>
          <div style={{display:'flex',gap:8,marginBottom:6}}>
            <input type="date" value={dt} min={today} onChange={e=>setForm(p=>({...p,couponOnlyDate:e.target.value}))} style={{flex:1,boxSizing:'border-box',padding:'9px 10px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:16,background:'#fff',color:'#111'}} />
            <button onClick={()=>setForm(p=>({...p,couponOnlyDate:today}))} style={{padding:'0 14px',border:`1px solid ${P}`,borderRadius:10,background:'#fff',color:P,fontSize:13,fontWeight:700,cursor:'pointer'}}>오늘</button>
          </div>
          <div style={{fontSize:12,color:dayMsg.c,fontWeight:700,marginBottom:12}}>{dayMsg.t}</div>
          <div style={{fontSize:12,color:'#555',marginBottom:12,background:'#fff',border:'1px solid #e0e0e0',borderRadius:10,padding:'8px 10px'}}>⏰ 주문 접수 시작: <b>{os?`${os}부터`:'제한 없음'}</b><br/><span style={{fontSize:11,color:'#888'}}>위쪽 '⏰ 주문 접수 시작 시간' 설정을 그대로 따릅니다 (쿠폰 주문도 동일)</span></div>
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>배달 가능 시간</div>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <div style={{flex:1}}>
              <div style={{fontSize:11,color:'#888',marginBottom:4}}>시작</div>
              <select value={st} onChange={e=>setForm(p=>({...p,couponOnlyStart:e.target.value}))} style={{width:'100%',padding:'10px 8px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:14,background:'#fff',color:'#111',fontWeight:700}}>
                {ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div style={{paddingTop:20,color:'#888'}}>~</div>
            <div style={{flex:1}}>
              <div style={{fontSize:11,color:'#888',marginBottom:4}}>끝</div>
              <select value={en} onChange={e=>setForm(p=>({...p,couponOnlyEnd:e.target.value}))} style={{width:'100%',padding:'10px 8px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:14,background:'#fff',color:'#111',fontWeight:700}}>
                {ALL_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          {bad
            ? <div style={{fontSize:12,color:'#e53935',marginTop:8,textAlign:'center'}}>⚠️ 배달 끝 시간이 시작 시간보다 빨라요. 이대로면 주문을 받을 수 없어요.</div>
            : badOrder
            ? <div style={{fontSize:12,color:'#e53935',marginTop:8,textAlign:'center'}}>⚠️ 주문 접수 시작이 배달 끝 시간보다 늦어요. 이대로면 주문을 받을 수 없어요.</div>
            : <div style={{fontSize:11,color:P,marginTop:8,textAlign:'center',lineHeight:1.5}}>{os?`${os}부터 `:''}쿠폰 주문을 받고, 배달 시간은 {st} ~ {en} 안에서 고릅니다<br/>(배달 끝 시간 {en}이 지나면 주문 마감)</div>}
          <div style={{fontSize:11,color:'#888',marginTop:6,lineHeight:1.5}}>· 이벤트 중에는 요일별 배달 시간 대신 여기 배달 가능 시간을 씁니다.<br/>· 이벤트 중에는 쿠폰 주문도 '10분당 최대 잔 수'(현재 {form.slotLimit??3}잔)를 넘을 수 없습니다.<br/>· 쿠폰은 위 '보너스 쿠폰'이나 미션 쿠폰을 그대로 쓰면 됩니다.</div>
        </div>);
      })()}
    </div>
        </SetCard>
        <SetCard title="🛍️ 테이크아웃 전용" badge={form.takeoutOnlyEnabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['takeout']} onToggle={()=>toggleCard('takeout')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:form.takeoutOnlyEnabled?12:0}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>테이크아웃만 받기</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>켜면 주문 창에서 배달을 고를 수 없고, 테이크아웃(1층 통합교육지원반)으로만 주문을 받습니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,takeoutOnlyEnabled:!p.takeoutOnlyEnabled,takeoutOnlyDate:!p.takeoutOnlyEnabled&&!p.takeoutOnlyDate?localDateStr():p.takeoutOnlyDate}))} aria-label="테이크아웃 전용 켜기/끄기" style={{width:48,height:26,borderRadius:13,border:'none',background:form.takeoutOnlyEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.takeoutOnlyEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.takeoutOnlyEnabled&&(()=>{ const today=localDateStr(), dt=form.takeoutOnlyDate||'';
        const [, dm, dd] = dt.split('-').map(Number);
        const msg = !dt ? {c:'#e65100',t:'⚠️ 날짜가 비어 있어요. 이대로면 끌 때까지 매일 테이크아웃만 받습니다.'}
          : dt===today ? {c:P,t:'✅ 오늘 적용 중 (배달 주문 안 받음)'}
          : dt<today ? {c:'#e65100',t:`⏹ ${dm}월 ${dd}일이 지나 자동으로 꺼져 있어요 (배달 정상)`}
          : {c:'#555',t:`📅 ${dm}월 ${dd}일에 적용될 예정 (그 전까지는 배달 정상)`};
        return (<div>
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>적용 날짜 (이 날에만 적용, 지나면 자동으로 꺼짐)</div>
          <div style={{display:'flex',gap:8,marginBottom:6}}>
            <input type="date" value={dt} min={today} onChange={e=>setForm(p=>({...p,takeoutOnlyDate:e.target.value}))} style={{flex:1,boxSizing:'border-box',padding:'9px 10px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:16,background:'#fff',color:'#111'}} />
            <button onClick={()=>setForm(p=>({...p,takeoutOnlyDate:today}))} style={{padding:'0 14px',border:`1px solid ${P}`,borderRadius:10,background:'#fff',color:P,fontSize:13,fontWeight:700,cursor:'pointer'}}>오늘</button>
          </div>
          <div style={{fontSize:12,color:msg.c,fontWeight:700}}>{msg.t}</div>
        </div>);
      })()}
    </div>
        </SetCard>
        <SetCard title="🥤 행사용 일괄 사이즈" badge={form.sizeOnlyEnabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['size']} onToggle={()=>toggleCard('size')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:form.sizeOnlyEnabled?12:0}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>모든 음료를 한 사이즈로만 받기</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>음료별 사이즈는 지우지 않고, 적용하는 날에만 고른 사이즈 하나로 보여 줍니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,sizeOnlyEnabled:!p.sizeOnlyEnabled,sizeOnlyDate:!p.sizeOnlyEnabled&&!p.sizeOnlyDate?localDateStr():p.sizeOnlyDate}))} aria-label="행사용 일괄 사이즈 켜기/끄기" style={{width:48,height:26,borderRadius:13,border:'none',background:form.sizeOnlyEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.sizeOnlyEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.sizeOnlyEnabled&&(()=>{ const today=localDateStr(), dt=form.sizeOnlyDate||'', lb=form.sizeOnlyLabel||'M';
        const labels=[...new Set((drinks||[]).flatMap(d=>(d.sizes||[]).map(z=>z.label)).filter(Boolean))];
        const missing=(drinks||[]).filter(d=>!(d.sizes||[]).some(z=>z.label===lb));
        const [, dm, dd] = dt.split('-').map(Number);
        const msg = !dt ? {c:'#e65100',t:'⚠️ 날짜가 비어 있어요. 이대로면 끌 때까지 매일 적용됩니다.'}
          : dt===today ? {c:P,t:`✅ 오늘 적용 중 (모든 음료 ${lb} 사이즈)`}
          : dt<today ? {c:'#e65100',t:`⏹ ${dm}월 ${dd}일이 지나 자동으로 꺼져 있어요 (평소 사이즈)`}
          : {c:'#555',t:`📅 ${dm}월 ${dd}일에 적용될 예정 (그 전까지는 평소 사이즈)`};
        return (<div>
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>적용할 사이즈</div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:6}}>
            {(labels.length?labels:['M']).map(l=>{ const on=lb===l; const n=(drinks||[]).filter(d=>(d.sizes||[]).some(z=>z.label===l)).length;
              return <button key={l} onClick={()=>setForm(p=>({...p,sizeOnlyLabel:l}))} style={{border:`1.5px solid ${on?P:'#ddd'}`,background:on?P:'#fff',color:on?'#fff':'#555',borderRadius:16,padding:'6px 14px',fontSize:13,fontWeight:700,cursor:'pointer'}}>{l} <span style={{fontSize:11,fontWeight:400,opacity:0.85}}>({n}개 메뉴)</span></button>; })}
          </div>
          {missing.length>0
            ? <div style={{fontSize:11,color:'#e65100',marginBottom:10,lineHeight:1.5}}>⚠️ {lb} 사이즈가 없는 메뉴 {missing.length}개는 평소 사이즈 그대로 보여요: {missing.map(d=>d.name).join(', ')}</div>
            : <div style={{fontSize:11,color:P,marginBottom:10}}>모든 메뉴에 {lb} 사이즈가 있어요</div>}
          <div style={{fontSize:12,color:'#555',marginBottom:6}}>적용 날짜 (이 날에만 적용, 지나면 자동으로 꺼짐)</div>
          <div style={{display:'flex',gap:8,marginBottom:6}}>
            <input type="date" value={dt} min={today} onChange={e=>setForm(p=>({...p,sizeOnlyDate:e.target.value}))} style={{flex:1,boxSizing:'border-box',padding:'9px 10px',border:`1.5px solid ${P}`,borderRadius:10,fontSize:16,background:'#fff',color:'#111'}} />
            <button onClick={()=>setForm(p=>({...p,sizeOnlyDate:today}))} style={{padding:'0 14px',border:`1px solid ${P}`,borderRadius:10,background:'#fff',color:P,fontSize:13,fontWeight:700,cursor:'pointer'}}>오늘</button>
          </div>
          <div style={{fontSize:12,color:msg.c,fontWeight:700}}>{msg.t}</div>
        </div>);
      })()}
    </div>
        </SetCard>
        <SetCard title="🧑‍🦯 장애이해 미션 이벤트" badge={form.missionEnabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['mission']} onToggle={()=>toggleCard('mission')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:form.missionEnabled?12:0}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>미션 완료 후 주문하기</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>켜면 '주문하기'를 누를 때 시각장애 이해 미션(약 5분)이 먼저 나옵니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,missionEnabled:!p.missionEnabled}))} aria-label="미션 이벤트 켜기/끄기" style={{width:48,height:26,borderRadius:13,border:'none',background:form.missionEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.missionEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.missionEnabled&&(
        <div>
          <div style={{fontSize:12,color:'#555',marginBottom:4}}>미션 ID (바꾸면 모든 학생이 미션을 다시 해야 합니다)</div>
          <input value={form.missionId||''} onChange={e=>setForm(p=>({...p,missionId:e.target.value.trim()}))} placeholder="예: vision-2026-11" style={{width:'100%',boxSizing:'border-box',padding:'10px',border:'1.5px solid #ddd',borderRadius:10,fontSize:16,marginBottom:10}} />
          <div style={{fontSize:12,color:'#555',marginBottom:4}}>미션 게임 주소 (다른 사이트에 올린 게임은 https:// 주소 전체를 넣으세요)</div>
          <input value={form.missionUrl||''} onChange={e=>setForm(p=>({...p,missionUrl:e.target.value.trim(),missionUrlManual:true}))} placeholder="예: https://gg-vi.vercel.app" style={{width:'100%',boxSizing:'border-box',padding:'10px',border:'1.5px solid #ddd',borderRadius:10,fontSize:16,marginBottom:6}} />
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
            <button onClick={()=>setForm(p=>({...p,missionUrl:INIT_SETTINGS.missionUrl,missionUrlManual:false}))} style={{border:`1px solid ${form.missionUrl===INIT_SETTINGS.missionUrl?P:'#ddd'}`,background:'#fff',borderRadius:16,padding:'6px 12px',fontSize:12,color:form.missionUrl===INIT_SETTINGS.missionUrl?P:'#555',fontWeight:700,cursor:'pointer'}}>🎮 도트판 게임 (기본)</button>
            <button onClick={()=>setForm(p=>({...p,missionUrl:LEGACY_MISSION_URL,missionUrlManual:true}))} style={{border:`1px solid ${form.missionUrl===LEGACY_MISSION_URL?P:'#ddd'}`,background:'#fff',borderRadius:16,padding:'6px 12px',fontSize:12,color:form.missionUrl===LEGACY_MISSION_URL?P:'#555',cursor:'pointer'}}>예전 게임 (쿠폰 없음)</button>
          </div>
          <a href={missionSrc(form.missionUrl||INIT_SETTINGS.missionUrl,'preview')} target="_blank" rel="noreferrer" style={{display:'block',textAlign:'center',fontSize:13,color:P,fontWeight:700,marginBottom:6}}>🎮 미션 게임 미리 해보기</a>
          <MissionDeviceStatus missionId={form.missionId} />
          <MissionCouponAdmin missionId={form.missionId} />
          <div style={{fontSize:12,color:'#555',margin:'12px 0 6px'}}>미션 쿠폰 혜택 (이미 나간 쿠폰에도 바로 적용돼요)</div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:6}}>
            {[['all','🕒 운영시간·휴무일·한도 모두 풀기'],['limit','한도만 풀기']].map(([v,l])=>{ const on=(form.missionCouponType||'all')===v; return <button key={v} onClick={()=>setForm(p=>({...p,missionCouponType:v}))} style={{border:`1px solid ${on?P:'#ddd'}`,background:'#fff',borderRadius:16,padding:'6px 12px',fontSize:12,color:on?P:'#555',fontWeight:on?700:400,cursor:'pointer'}}>{l}</button>; })}
          </div>
        </div>
      )}
    </div>
        </SetCard>
        <SetCard title="🎁 보너스 · 운영시간 초월 쿠폰" badge={null} open={!!openCards['bonus']} onToggle={()=>toggleCard('bonus')}>
    <CouponManager />
        </SetCard>
        <SetCard title="📋 첫 화면 퀴즈 · 동의" badge={form.quizEnabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['quiz']} onToggle={()=>toggleCard('quiz')}>
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:form.quizEnabled?12:0}}>
        <div>
          <div style={{fontSize:13,fontWeight:700}}>퀴즈·동의 화면 사용</div>
          <div style={{fontSize:11,color:'#888',marginTop:2}}>켜면 앱 첫 화면에 퀴즈와 동의가 먼저 나옵니다</div>
        </div>
        <button onClick={()=>setForm(p=>({...p,quizEnabled:!p.quizEnabled}))} style={{width:48,height:26,borderRadius:13,border:'none',background:form.quizEnabled?P:'#ccc',cursor:'pointer',position:'relative',flexShrink:0,transition:'background 0.2s'}}>
          <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.quizEnabled?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
        </button>
      </div>
      {form.quizEnabled&&(
        <div>
          <div style={{fontSize:12,color:'#555',marginBottom:4}}>화면 제목</div>
          <input value={form.quizTitle||''} onChange={e=>setForm(p=>({...p,quizTitle:e.target.value}))} style={{width:'100%',boxSizing:'border-box',padding:'10px',border:'1.5px solid #ddd',borderRadius:10,fontSize:16,marginBottom:12}} />
          {(form.quizQuestions||[]).map((qq,qi)=>(
            <div key={qi} style={{background:'#fff',borderRadius:12,padding:10,marginBottom:10,border:'1px solid #eee'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <div style={{fontSize:12,fontWeight:700,color:P}}>문제 {qi+1}</div>
                <button onClick={()=>setForm(p=>({...p,quizQuestions:p.quizQuestions.filter((_,k)=>k!==qi)}))} style={{border:'none',background:'none',color:'#e53935',fontSize:12,cursor:'pointer'}}>삭제</button>
              </div>
              <input value={qq.q} placeholder="문제를 입력하세요" onChange={e=>setForm(p=>({...p,quizQuestions:p.quizQuestions.map((x,k)=>k===qi?{...x,q:e.target.value}:x)}))} style={{width:'100%',boxSizing:'border-box',padding:'9px',border:'1.5px solid #ddd',borderRadius:8,fontSize:16,marginBottom:8}} />
              {(qq.options||[]).map((o,oi)=>(
                <div key={oi} style={{display:'flex',alignItems:'center',gap:6,marginBottom:6}}>
                  <button onClick={()=>setForm(p=>({...p,quizQuestions:p.quizQuestions.map((x,k)=>k===qi?{...x,answer:oi}:x)}))} title="정답으로 지정" style={{width:26,height:26,borderRadius:50,border:`2px solid ${qq.answer===oi?P:'#ccc'}`,background:qq.answer===oi?P:'#fff',color:'#fff',fontSize:13,cursor:'pointer',flexShrink:0}}>{qq.answer===oi?'✓':''}</button>
                  <input value={o} placeholder={`보기 ${oi+1}`} onChange={e=>setForm(p=>({...p,quizQuestions:p.quizQuestions.map((x,k)=>k===qi?{...x,options:x.options.map((y,j)=>j===oi?e.target.value:y)}:x)}))} style={{flex:1,minWidth:0,padding:'8px',border:'1.5px solid #ddd',borderRadius:8,fontSize:16}} />
                </div>
              ))}
              <div style={{fontSize:11,color:'#888'}}>동그라미(✓)를 누르면 정답으로 지정됩니다 · 비워 둔 보기는 표시되지 않아요</div>
            </div>
          ))}
          <button onClick={()=>setForm(p=>({...p,quizQuestions:[...(p.quizQuestions||[]),{q:'',options:['','','',''],answer:0}]}))} style={{width:'100%',height:40,borderRadius:10,border:`1.5px dashed ${P}`,background:'#fff',color:P,fontSize:13,fontWeight:700,cursor:'pointer',marginBottom:12}}>＋ 문제 추가</button>
          <div style={{fontSize:12,color:'#555',marginBottom:4}}>동의 문구 (비우면 동의 칸이 사라집니다)</div>
          <textarea value={form.consentText||''} onChange={e=>setForm(p=>({...p,consentText:e.target.value}))} rows={3} style={{width:'100%',boxSizing:'border-box',padding:'10px',border:'1.5px solid #ddd',borderRadius:10,fontSize:16,resize:'vertical',fontFamily:'inherit'}} />
        </div>
      )}
    </div>
        </SetCard>
      </>}
      {group==='look' && <>
        <SetCard title="🏫 학교 정보" badge={[form.school?.name||'','info']} open={!!openCards['school']} onToggle={()=>toggleCard('school')}>
    <div>
      <div style={{fontSize:12,color:'#888',marginBottom:10}}>홈 화면에 표시될 학교 아이콘과 이름</div>
      <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:10}}>
        <EmojiPicker value={form.school?.icon||'🏫'} onChange={v=>upSchool('icon',v)} />
        <input value={form.school?.name||''} onChange={e=>upSchool('name',e.target.value)} placeholder="학교 이름" style={{...S.input,flex:1,marginBottom:0}} />
      </div>
      <div style={{padding:'8px 12px',background:'#fff',borderRadius:10,fontSize:13,color:P,fontWeight:600}}>미리보기: {form.school?.icon||'🏫'} {form.school?.name||'학교 이름'}</div>
    </div>
        </SetCard>
        <SetCard title="🎨 앱 테마" badge={[(THEME_PRESETS.find(t=>t.id===(form.themeId||'green'))||{}).name||'','info']} open={!!openCards['theme']} onToggle={()=>toggleCard('theme')}>
    <div>
      <div style={{fontSize:13,color:'#555',marginBottom:12}}>앱 전체 색상 테마를 선택합니다</div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
        {THEME_PRESETS.map(t=>(
          <button key={t.id} onClick={()=>setForm(p=>({...p,themeId:t.id}))} style={{padding:'10px 8px',border:`2px solid ${(form.themeId||'green')===t.id?t.P:'#e0e0e0'}`,borderRadius:12,background:(form.themeId||'green')===t.id?t.light:'#fff',cursor:'pointer',display:'flex',alignItems:'center',gap:8}}>
            <div style={{width:20,height:20,borderRadius:50,background:t.P,flexShrink:0}} />
            <span style={{fontSize:12,fontWeight:700,color:(form.themeId||'green')===t.id?t.P:'#555'}}>{t.name}</span>
          </button>
        ))}
      </div>
    </div>
        </SetCard>
        <SetCard title="🖼 배너 설정" badge={null} open={!!openCards['banner']} onToggle={()=>toggleCard('banner')}>
    <div>
      <div style={{fontSize:12,color:'#888',marginBottom:10}}>홈 화면 배너의 문구와 이미지를 설정합니다</div>
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>서비스 라벨 (배너 상단 작은 글씨)</div>
      <input value={form.banner?.serviceLabel||''} onChange={e=>upBanner('serviceLabel',e.target.value)} placeholder="음료 주문 서비스" style={S.input} />
      <TextStyleBar label="서비스 라벨 스타일" value={form.banner?.serviceLabelStyle||{}} onChange={v=>upBanner('serviceLabelStyle',v)} />
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>헤드라인 문구</div>
      <input value={form.banner?.headline||''} onChange={e=>upBanner('headline',e.target.value)} placeholder="음료를 주문하세요 🍹" style={S.input} />
      <TextStyleBar label="헤드라인 스타일" value={form.banner?.headlineStyle||{}} onChange={v=>upBanner('headlineStyle',v)} />
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>서브 문구</div>
      <input value={form.banner?.subtext||''} onChange={e=>upBanner('subtext',e.target.value)} placeholder="매일 신선하게 준비됩니다" style={S.input} />
      <TextStyleBar label="서브 문구 스타일" value={form.banner?.subtextStyle||{}} onChange={v=>upBanner('subtextStyle',v)} />
      <BannerFxSettings banner={form.banner} themeColor={P} onChange={upBanner} />
      <BannerDrinkPicker value={form.banner?.drinkIcon} themeColor={P} onChange={upBanner} />
      <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:6}}>배너 이미지</div>
      {form.banner?.image&&(
        <div style={{marginBottom:8,position:'relative'}}>
          <img src={form.banner.image} alt="" style={{width:'100%',height:80,objectFit:'cover',borderRadius:10}} onError={e=>e.target.style.display='none'} />
          <button onClick={()=>upBanner('image','')} style={{position:'absolute',top:4,right:4,background:'rgba(0,0,0,0.5)',border:'none',borderRadius:50,width:24,height:24,color:'#fff',fontSize:12,cursor:'pointer'}}>✕</button>
        </div>
      )}
      <input ref={imgFileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleBannerImg} />
      <div style={{display:'flex',gap:8}}>
        <button onClick={()=>imgFileRef.current?.click()} style={{flex:1,...S.addRowBtn,marginBottom:0,padding:'8px'}}>📁 이미지 파일</button>
      </div>
      <input value={form.banner?.image?.startsWith('data:')?'':(form.banner?.image||'')} onChange={e=>upBanner('image',e.target.value)} placeholder="또는 이미지 URL 입력" style={{...S.input,marginTop:8}} />
      {/* 미리보기 */}
      <div style={{marginTop:10,borderRadius:12,background:`linear-gradient(135deg,${P},${PGRAD})`,padding:'12px 16px',color:'#fff',overflow:'hidden',position:'relative',minHeight:60}}>
        <BannerFx banner={form.banner} themeColor={P} />
        {form.banner?.image&&<img src={form.banner.image} alt="" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',opacity:0.25}} onError={e=>e.target.style.display='none'} />}
        <div style={{position:'relative',zIndex:1,display:'flex',alignItems:'center'}}>
          <div style={{flex:1}}>
            <div style={{fontSize:10,opacity:0.8,marginBottom:2}}>음료 주문 서비스</div>
            <div style={{fontSize:14,fontWeight:800}}>{form.banner?.headline||'헤드라인'}</div>
            <div style={{fontSize:11,opacity:0.8,marginTop:3}}>{form.banner?.subtext||'서브 문구'}</div>
          </div>
          <BannerDrink id={form.banner?.drinkIcon} size={48} />
        </div>
      </div>
    </div>
        </SetCard>
        <SetCard title="📱 QR 코드" badge={null} open={!!openCards['qr']} onToggle={()=>toggleCard('qr')}>
    <div>
      <div style={{fontSize:13,color:'#555',marginBottom:12}}>앱 주소를 QR코드로 공유하세요</div>
      {(()=>{
        const url = encodeURIComponent(window.location.origin);
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${url}&bgcolor=ffffff&color=000000&margin=10`;
        return (
          <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:12}}>
            <div style={{background:'#fff',borderRadius:12,padding:12,boxShadow:'0 2px 8px rgba(0,0,0,0.08)'}}>
              <img src={qrUrl} alt="QR코드" style={{width:180,height:180,borderRadius:8}} />
            </div>
            <div style={{fontSize:12,color:'#888',textAlign:'center',wordBreak:'break-all',padding:'0 8px'}}>{window.location.origin}</div>
            <div style={{display:'flex',gap:8,width:'100%'}}>
              <button onClick={()=>{
                const a=document.createElement('a');
                a.href=qrUrl; a.download='daun-drinks-qr.png'; a.click();
              }} style={{flex:1,padding:'10px 0',border:`1.5px solid ${P}`,borderRadius:12,background:'#fff',color:P,fontSize:13,fontWeight:700,cursor:'pointer'}}>
                💾 QR 저장
              </button>
              <button onClick={()=>{
                navigator.clipboard?.writeText(window.location.origin)
                .then(()=>alert('주소가 복사되었습니다!'))
                .catch(()=>alert(window.location.origin));
              }} style={{flex:1,padding:'10px 0',border:'1.5px solid #ddd',borderRadius:12,background:'#fff',color:'#555',fontSize:13,fontWeight:700,cursor:'pointer'}}>
                🔗 주소 복사
              </button>
            </div>
          </div>
        );
      })()}
    </div>
        </SetCard>
      </>}
      {group==='etc' && <>
        <SetCard title="✈️ 텔레그램 알림" badge={form.telegram?.enabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['tg']} onToggle={()=>toggleCard('tg')}>
    <div style={{background:'#f0f4ff',borderRadius:14,padding:14,marginBottom:14}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:form.telegram.enabled?12:0}}>
        <span style={{fontWeight:600,fontSize:14}}>텔레그램 (단체방 지원)</span>
        <Tog on={form.telegram.enabled} color={P} onChange={()=>upTg('enabled',!form.telegram.enabled)} />
      </div>
      {form.telegram.enabled&&<>
        <div style={{fontSize:11,color:'#555',background:'#fff',borderRadius:10,padding:'10px 12px',marginBottom:10,lineHeight:1.65}}>1. @BotFather → /newbot → Token 발급<br/>2. 봇을 그룹에 초대 → getUpdates로 Chat ID 확인<br/><span style={{color:P,fontWeight:600}}>✅ 학급 단체방으로 알림 가능!</span></div>
        <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>Bot Token</div>
        <input value={form.telegram.token} onChange={e=>upTg('token',e.target.value)} placeholder="1234567890:AAH..." style={S.input} />
        <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>Chat ID</div>
        <input value={form.telegram.chatId} onChange={e=>upTg('chatId',e.target.value)} placeholder="-1001234567890" style={S.input} />
        <button onClick={testTg} disabled={!form.telegram.token||!!testing} style={{...S.testBtn,opacity:!form.telegram.token||testing?0.5:1}}>{testing==='tg'?'⏳ 테스트 중...':'🔗 연결 테스트'}</button>
        {testResult?.s==='tg'&&<TestBadge result={testResult} />}
      </>}
    </div>
        </SetCard>
        <SetCard title="💬 카카오톡 알림" badge={form.kakao?.enabled?['켜짐','on']:['꺼짐','off']} open={!!openCards['kk']} onToggle={()=>toggleCard('kk')}>
    <div style={{background:'#fffde7',borderRadius:14,padding:14,marginBottom:24}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:form.kakao.enabled?12:0}}>
        <span style={{fontWeight:600,fontSize:14}}>카카오톡 (나에게 보내기)</span>
        <Tog on={form.kakao.enabled} color='#FAE100' onChange={()=>upKk('enabled',!form.kakao.enabled)} />
      </div>
      {form.kakao.enabled&&<>
        <div style={{fontSize:11,color:'#555',background:'#fff',borderRadius:10,padding:'10px 12px',marginBottom:10,lineHeight:1.65}}>developers.kakao.com → 앱 생성 → Access Token 발급<br/><span style={{color:'#e65100'}}>⚠️ 단체방 불가, 나에게 보내기만 지원</span></div>
        <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:4}}>Access Token</div>
        <input value={form.kakao.accessToken} onChange={e=>upKk('accessToken',e.target.value)} placeholder="카카오 Access Token" style={S.input} />
        <button onClick={testKk} disabled={!form.kakao.accessToken||!!testing} style={{...S.testBtn,background:'#FAE100',color:'#3C1E1E',opacity:!form.kakao.accessToken||testing?0.5:1}}>{testing==='kk'?'⏳ 테스트 중...':'🔗 연결 테스트'}</button>
        {testResult?.s==='kk'&&<TestBadge result={testResult} />}
      </>}
    </div>
        </SetCard>
        <SetCard title="🔐 관리자 비밀번호 변경" badge={null} open={!!openCards['pw']} onToggle={()=>toggleCard('pw')}>
      <PwChangeSection currentPw={form.adminPassword||'admin1234'} onSave={newPw=>{const updated={...form,adminPassword:newPw}; setForm(updated); onSave(updated);}} />
        </SetCard>
      </>}
      </div>
      {/* 항상 보이는 저장 막대: 모든 설정을 한 번에 저장 */}
      <div style={{flexShrink:0,padding:'10px 14px',borderTop:'1px solid #eee',background:'#fff',display:'flex',alignItems:'center',gap:10}}>
        <div style={{flex:1,fontSize:12,fontWeight:700,color:dirty?'#e65100':'#999'}}>{dirty?'● 저장하지 않은 변경이 있어요':'변경 사항 없음'}</div>
        <button onClick={()=>{ save(); setBaseline(JSON.stringify(form)); }} style={{height:44,padding:'0 22px',borderRadius:22,border:'none',background:saved?'#4caf50':dirty?P:'#bbb',color:'#fff',fontSize:14,fontWeight:800,cursor:'pointer',transition:'background 0.3s'}}>{saved?'✅ 저장 완료':'💾 설정 저장'}</button>
      </div>
    </div>
  );
}

function PwChangeSection({ currentPw, onSave }) {
  const [cur, setCur] = useState("");
  const [nw, setNw] = useState("");
  const [nw2, setNw2] = useState("");
  const [msg, setMsg] = useState(null);
  const submit = () => {
    if (cur !== currentPw) { setMsg({ok:false,text:"현재 비밀번호가 틀렸습니다"}); return; }
    if (nw.length < 4) { setMsg({ok:false,text:"새 비밀번호는 4자 이상이어야 합니다"}); return; }
    if (nw !== nw2) { setMsg({ok:false,text:"새 비밀번호가 일치하지 않습니다"}); return; }
    onSave(nw);
    setCur(""); setNw(""); setNw2("");
    setMsg({ok:true,text:"비밀번호가 변경되었습니다 ✅"});
    setTimeout(()=>setMsg(null), 3000);
  };
  return (
    <div style={{background:'#f8f8f8',borderRadius:14,padding:14}}>
      <input type="password" value={cur} onChange={e=>setCur(e.target.value)} placeholder="현재 비밀번호" style={S.input} />
      <input type="password" value={nw} onChange={e=>setNw(e.target.value)} placeholder="새 비밀번호 (4자 이상)" style={S.input} />
      <input type="password" value={nw2} onChange={e=>setNw2(e.target.value)} placeholder="새 비밀번호 확인" style={{...S.input,marginBottom:10}} onKeyDown={e=>e.key==='Enter'&&submit()} />
      {msg&&<div style={{fontSize:13,color:msg.ok?'#2e7d32':'#e53935',marginBottom:8}}>{msg.text}</div>}
      <button onClick={submit} style={{width:'100%',height:42,borderRadius:21,border:'none',background:'#444',color:'#fff',fontSize:14,fontWeight:700,cursor:'pointer'}}>비밀번호 변경</button>
    </div>
  );
}

// 이 기기의 미션 완료 여부 (완료한 기기는 주문하기를 눌러도 미션 없이 바로 주문창이 열림)
function MissionDeviceStatus({ missionId }) {
  const [, rerender] = useState(0);
  if (!missionId) return null;
  const done = getMissionDone(missionId);
  const clear = () => { try { localStorage.removeItem(missionKey(missionId)); } catch { /* 무시 */ } rerender(n => n + 1); };
  return (
    <div style={{background:'#fff',border:'1px solid #eee',borderRadius:10,padding:'8px 10px',marginBottom:6,fontSize:12,lineHeight:1.5}}>
      <div><b>이 기기:</b> {done ? '✅ 이 미션 ID로 이미 완료 → 주문하기를 누르면 미션 없이 바로 주문창이 열려요' : '⏳ 아직 안 함 → 주문하기를 누르면 미션이 먼저 열려요'}</div>
      {done && <button onClick={clear} style={{marginTop:6,border:'1px solid #ddd',background:'#fff',borderRadius:16,padding:'6px 12px',fontSize:12,color:'#555',cursor:'pointer'}}>이 기기 완료 기록 지우기 (다시 해보기)</button>}
      <div style={{color:'#888',marginTop:4}}>학생 기기 전체를 다시 하게 하려면 미션 ID를 바꾸세요. 쿠폰은 같은 기기면 같은 번호가 다시 나와요.</div>
    </div>
  );
}
// 장애이해 미션 완료 쿠폰 관리: 목록 등록, 발급 현황
function MissionCouponAdmin({ missionId }) {
  const [pool, setPool] = useState(undefined); // undefined = 불러오는 중, null = 없음
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    if (missionId) getMissionCouponPool(missionId)
      .then(p => { if (alive) setPool(p); })
      .catch(() => { if (alive) { setPool(null); setMsg('⚠️ 불러오기 실패 (네트워크 또는 Firestore 권한 확인)'); } });
    return () => { alive = false; };
  }, [missionId]);
  // 붙여 넣은 글에서 쿠폰번호만 골라냄 (엑셀 표를 통째로 붙여도 번호·제목 칸은 빠짐)
  // 영문자가 하나라도 있고 5자 이상이면 쿠폰번호로 봄. 숫자가 없는 번호(DAUN-NRBHX 등)도 포함.
  const codes = [...new Set((text.toUpperCase().match(/[A-Z0-9]+(?:-[A-Z0-9]+)*/g) || []).filter(c => /[A-Z]/.test(c) && c.length >= 5))];
  const total = pool?.codes?.length || 0, used = pool?.next || 0;
  const reset = async () => {
    if (!window.confirm(`쿠폰 발급을 초기화할까요?\n\n· 발급 기록 ${used}개가 지워지고 첫 번호부터 다시 나눠 줘요.\n· 이미 학생들이 받은 번호는 주문창에서 더 이상 쓸 수 없어요.\n· 등록한 쿠폰 목록(${total}개)은 그대로 남아요.`)) return;
    try { const n = await resetMissionCouponPool(missionId); setPool(await getMissionCouponPool(missionId)); setMsg(`✅ 초기화했어요. (지운 발급 기록 ${n}개)`); }
    catch { setMsg('⚠️ 초기화 실패 (네트워크 또는 Firestore 권한 확인)'); }
  };
  const register = async () => {
    if (!missionId) { setMsg('먼저 미션 ID를 입력하세요.'); return; }
    if (!codes.length) { setMsg('쿠폰번호를 찾지 못했어요.'); return; }
    if (used > 0 && !window.confirm(`이미 ${used}개가 발급됐어요. 새 목록으로 바꾸면 발급 순서와 기록이 처음부터 다시 시작됩니다. 계속할까요?`)) return;
    try {
      await saveMissionCouponPool(missionId, codes);
      setPool(await getMissionCouponPool(missionId)); setText(''); setMsg(`✅ ${codes.length}개 등록했어요.`);
    } catch { setMsg('⚠️ 저장 실패 (네트워크 또는 Firestore 권한 확인)'); }
  };
  return (
    <div style={{background:'#fff',borderRadius:12,padding:12,marginTop:12,border:'1px solid #eee'}}>
      <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>🎟️ 미션 완료 쿠폰 (Cafe Daun)</div>
      <div style={{fontSize:11,color:'#888',marginBottom:8,lineHeight:1.5}}>미션을 마친 학생에게 이 목록에서 순서대로 하나씩, 겹치지 않게 나눠 줍니다. 받은 번호는 주문창 '보너스 쿠폰' 칸에서 1번 쓸 수 있어요(하루·월 한도를 넘어도 주문 가능). 같은 기기에서 다시 하면 같은 번호가 나와요. 미션 ID마다 따로 관리됩니다.</div>
      <div style={{fontSize:13,fontWeight:600,marginBottom:8}}>
        {!missionId ? '미션 ID를 먼저 입력하세요' : pool===undefined ? '불러오는 중…' : pool ? `발급 ${used} / ${total}개 · 남은 쿠폰 ${total-used}개` : '등록된 쿠폰 목록이 없어요'}
      </div>
      {pool?.issued?.length>0 && <>
        <button onClick={()=>setOpen(o=>!o)} style={{border:'1px solid #ddd',background:'#fff',borderRadius:16,padding:'6px 12px',fontSize:12,color:'#555',cursor:'pointer',marginBottom:8}}>{open?'발급 내역 접기':'발급 내역 보기'}</button>
        {open && <div style={{maxHeight:180,overflow:'auto',fontSize:12,background:'#fafafa',borderRadius:8,padding:8,marginBottom:8,lineHeight:1.7}}>
          {[...pool.issued].reverse().map((r,i)=><div key={i}><b style={{fontFamily:'monospace'}}>{r.code}</b> · {r.userName||'(이름 없음)'} · {r.at?new Date(r.at).toLocaleString('ko-KR'):''}</div>)}
        </div>}
      </>}
      <textarea value={text} onChange={e=>setText(e.target.value)} rows={4} placeholder="쿠폰번호를 붙여 넣으세요 (한 줄에 하나, 엑셀 표를 그대로 복사해도 돼요)" style={{width:'100%',boxSizing:'border-box',padding:10,border:'1.5px solid #ddd',borderRadius:10,fontSize:14,fontFamily:'monospace',marginBottom:6}} />
      <button onClick={register} disabled={!codes.length} style={{width:'100%',height:40,borderRadius:20,border:'none',background:codes.length?P:'#ccc',color:'#fff',fontSize:14,fontWeight:700,cursor:codes.length?'pointer':'default'}}>쿠폰 목록 등록 ({codes.length}개 인식됨)</button>
      {pool && <button onClick={reset} style={{width:'100%',height:36,borderRadius:18,border:'1px solid #e57373',background:'#fff',color:'#c62828',fontSize:13,fontWeight:700,cursor:'pointer',marginTop:8}}>🔄 쿠폰 발급 초기화</button>}
      {msg && <div style={{fontSize:12,color:'#555',marginTop:6}}>{msg}</div>}
    </div>
  );
}
function Tog({ on, color, onChange }) { return <div onClick={onChange} style={{width:50,height:28,borderRadius:14,background:on?color:'#ddd',position:'relative',cursor:'pointer',transition:'background 0.25s',flexShrink:0}}><div style={{width:24,height:24,borderRadius:12,background:'#fff',position:'absolute',top:2,left:on?24:2,transition:'left 0.25s',boxShadow:'0 1px 4px rgba(0,0,0,0.2)'}} /></div>; }
function TestBadge({ result }) { return <div style={{marginTop:10,padding:'10px 14px',borderRadius:10,background:result.ok?'#e8f5e9':'#ffebee'}}><span style={{fontWeight:700,color:result.ok?'#2e7d32':'#c62828',fontSize:14}}>{result.ok?'✅ 성공!':'❌ 실패'}</span>{!result.ok&&result.error&&<div style={{fontSize:12,color:'#888',marginTop:4}}>{result.error}</div>}</div>; }

// ─── ADMIN EDIT ───────────────────────────────────────────────
function AdminEditScreen({ drink, cats, onBack, onSave }) {
  const EMPTY = {name:'',nameEn:'',price:'',description:'',categoryId:(cats?.[0]?.id||'coffee'),image:'',imgMode:'url',tags:[],tagsEnabled:true,tagLabel:'BEST',tagStyle:{text:'#e65100',bg:'#fff3e0'},sizes:[{label:'M',ml:355,price:0},{label:'L',ml:473,price:500}],options:[],dailyMax:0,visible:true,featured:false};
  const [form,setForm]=useState({...EMPTY,...(drink||{}), tags:Array.isArray(drink?.tags)?drink.tags:[], options:Array.isArray(drink?.options)?drink.options:[], sizes:Array.isArray(drink?.sizes)&&drink.sizes.length?drink.sizes:EMPTY.sizes });
  const [newOpt,setNewOpt]=useState({label:'',choices:''});
  const imgRef=useRef();
  const upd=(k,v)=>setForm(p=>({...p,[k]:v??''}));
  const updArr=(k,v)=>setForm(p=>({...p,[k]:Array.isArray(v)?v:[]}));
  const updObj=(k,v)=>setForm(p=>({...p,[k]:v&&typeof v==='object'?v:{}}));
  const handleImg=e=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=ev=>upd('image',ev.target.result); r.readAsDataURL(f); };
  const addOpt=()=>{ if(!newOpt.label||!newOpt.choices)return; const choices=newOpt.choices.split(',').map(c=>c.trim()).filter(Boolean); upd('options',[...form.options,{id:Date.now().toString(),label:newOpt.label,choices,default:choices[0]}]); setNewOpt({label:'',choices:''}); };
  const moveOpt=(id,dir)=>{ const idx=form.options.findIndex(o=>o.id===id); if(dir==='up'&&idx===0) return; if(dir==='down'&&idx===(form.options||[]).length-1) return; const arr=[...form.options]; const ti=dir==='up'?idx-1:idx+1; [arr[idx],arr[ti]]=[arr[ti],arr[idx]]; upd('options',arr); };
  const handleSave=()=>{ if(!(form.name||'').trim()||!form.price){alert('이름과 가격을 입력해주세요');return;} onSave({...form,price:Number(form.price)}); };
  return (
    <div style={{...S.screen,overflowY:'auto'}}>
      <div style={S.navBar}><button onClick={onBack} style={S.backBtn}>‹</button><span style={S.navTitle}>{drink?'음료 수정':'음료 추가'}</span><button onClick={handleSave} style={S.newBtn}>저장</button></div>
      <div style={{flex:1,overflowY:'auto',minHeight:0,padding:'0 16px 80px'}}>
        <div style={{padding:'12px 0 8px',fontSize:15,fontWeight:700}}>음료 이미지/아이콘</div>
        {/* 탭 선택 */}
        <div style={{display:'flex',gap:6,marginBottom:10}}>
          {[{id:'url',label:'🔗 URL'},     {id:'file',label:'📷 파일'},  {id:'icon',label:'🎨 아이콘'}].map(t=>(
            <button key={t.id} onClick={()=>upd('imgMode',t.id)}
              style={{flex:1,padding:'7px 4px',border:`1.5px solid ${(form.imgMode||'url')===t.id?P:'#ddd'}`,borderRadius:10,background:(form.imgMode||'url')===t.id?'#f0faf4':'#fff',fontSize:12,fontWeight:700,color:(form.imgMode||'url')===t.id?P:'#666',cursor:'pointer'}}>
              {t.label}
            </button>
          ))}
        </div>
        {/* 미리보기 */}
        <div style={{width:'100%',height:120,border:'2px dashed #ddd',borderRadius:14,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',marginBottom:10,background:'#fafafa'}}>
          <DrinkImg src={form.image} alt="" style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:12}} />
        </div>
        {/* URL 모드 */}
        {(!form.imgMode||form.imgMode==='url')&&(
          <input placeholder="이미지 URL 입력 (https://...)" value={form.image?.startsWith('data:')||form.image?.startsWith('emoji:')?'':(form.image||'')} onChange={e=>upd('image',e.target.value)} style={S.input} />
        )}
        {/* 파일 모드 */}
        {form.imgMode==='file'&&(
          <>
            <input ref={imgRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleImg} />
            <button onClick={()=>imgRef.current.click()} style={{width:'100%',padding:10,border:'1.5px dashed #aaa',borderRadius:10,background:'#f8f8f8',fontSize:13,cursor:'pointer',marginBottom:8,color:'#444'}}>📁 이미지 파일 선택</button>
          </>
        )}
        {/* 아이콘 모드 */}
        {form.imgMode==='icon'&&(
          <div style={{background:'#f0faf4',borderRadius:14,padding:12,marginBottom:8}}>
            <div style={{fontSize:12,color:'#666',marginBottom:8}}>아이콘을 선택하면 음료 이미지로 사용됩니다</div>
            <IconPicker value={form.image?.startsWith('emoji:')?form.image.replace('emoji:',''):''} onChange={v=>upd('image',`emoji:${v}`)} placeholder='🥤' />
          </div>
        )}
        <div style={{padding:'4px 0 8px',fontSize:15,fontWeight:700}}>기본 정보</div>
        <input placeholder="음료 이름 (한국어) *" value={form.name||''} onChange={e=>upd('name',e.target.value??'')} style={S.input} />
        <input placeholder="음료 이름 (영어)" value={form.nameEn||''} onChange={e=>upd('nameEn',e.target.value??'')} style={S.input} />
        <input placeholder="간단한 설명" value={form.description||''} onChange={e=>upd('description',e.target.value??'')} style={S.input} />
        <input placeholder="가격 (원) *" type="number" value={form.price??''} onChange={e=>upd('price',e.target.value??'')} style={S.input} />
        <div style={{padding:'4px 0 8px',fontSize:15,fontWeight:700}}>카테고리</div>
        <select value={form.categoryId} onChange={e=>upd('categoryId',e.target.value)} style={S.input}>{cats.map(c=><option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}</select>
        {/* 하루 판매 한도 */}
        <div style={{padding:'4px 0 8px',fontSize:15,fontWeight:700}}>하루 판매 한도</div>
        <div style={{background:'#f8f8f8',borderRadius:12,padding:12,marginBottom:12}}>
          <div style={{fontSize:12,color:'#555',marginBottom:8}}>0 = 무제한 / 숫자 입력 시 하루 해당 잔수로 제한</div>
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            <button onClick={()=>upd('dailyMax',Math.max(0,(form.dailyMax||0)-1))} style={{width:36,height:36,borderRadius:50,border:'1.5px solid #ddd',background:'#fff',cursor:'pointer',fontSize:18,color:'#555'}}>−</button>
            <div style={{flex:1,textAlign:'center'}}>
              <span style={{fontSize:28,fontWeight:800,color:form.dailyMax>0?P:'#aaa'}}>{form.dailyMax||0}</span>
              <span style={{fontSize:13,color:'#888'}}> 잔/일</span>
            </div>
            <button onClick={()=>upd('dailyMax',(form.dailyMax||0)+1)} style={{width:36,height:36,borderRadius:50,border:'1.5px solid #ddd',background:'#fff',cursor:'pointer',fontSize:18,color:'#555'}}>+</button>
          </div>
          {form.dailyMax>0&&<div style={{fontSize:11,color:P,marginTop:6,textAlign:'center'}}>하루 {form.dailyMax}잔 판매 후 자동 품절</div>}
        </div>
        {/* 추천 카테고리 표시 */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 14px',background:'#f8f8f8',borderRadius:12,marginBottom:12}}>
          <div>
            <div style={{fontSize:13,fontWeight:700}}>⭐ 추천 카테고리에도 표시</div>
            <div style={{fontSize:11,color:'#888',marginTop:2}}>기본 카테고리 외에 추천에도 보입니다</div>
          </div>
          <button onClick={()=>upd('featured',!form.featured)} style={{width:48,height:26,borderRadius:13,border:'none',background:form.featured?P:'#ccc',cursor:'pointer',position:'relative',transition:'background 0.2s'}}>
            <div style={{width:20,height:20,borderRadius:50,background:'#fff',position:'absolute',top:3,left:form.featured?25:3,transition:'left 0.2s',boxShadow:'0 1px 3px rgba(0,0,0,0.2)'}} />
          </button>
        </div>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'4px 0 8px'}}>
          <span style={{fontSize:15,fontWeight:700}}>태그</span>
          <button onClick={()=>upd('tagsEnabled',form.tagsEnabled!==false?false:true)} style={{fontSize:12,padding:'4px 10px',border:`1px solid ${form.tagsEnabled!==false?P:'#ddd'}`,borderRadius:12,background:form.tagsEnabled!==false?PLIGHT:'#f5f5f5',color:form.tagsEnabled!==false?P:'#888',cursor:'pointer',fontWeight:600}}>
            {form.tagsEnabled!==false?'✅ 태그 활성':'⛔ 태그 비활성'}
          </button>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
          <button onClick={()=>upd('tags',form.tags?.includes('BEST')?form.tags.filter(t=>t!=='BEST'):[...form.tags,'BEST'])} style={{padding:'6px 18px',border:`1.5px solid ${form.tags?.includes('BEST')?(form.tagStyle?.text||'#e65100'):'#ddd'}`,borderRadius:20,background:form.tags?.includes('BEST')?(form.tagStyle?.bg||'#fff3e0'):'#fff',color:form.tags?.includes('BEST')?(form.tagStyle?.text||'#e65100'):'#666',fontSize:13,cursor:'pointer',fontWeight:700}}>
            {form.tagLabel||'BEST'}
          </button>
          {form.tags?.includes('BEST')&&<span style={{fontSize:12,color:'#888'}}>← 미리보기</span>}
        </div>
        {form.tags?.includes('BEST')&&(
          <div style={{background:'#f8f8f8',borderRadius:12,padding:12,marginBottom:10}}>
            <div style={{fontSize:12,fontWeight:600,color:'#555',marginBottom:8}}>태그 커스터마이징</div>
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <input placeholder="태그 글자 (예: NEW, HOT)" value={form.tagLabel||'BEST'} onChange={e=>upd('tagLabel',e.target.value??'BEST')} style={{...S.input,flex:1,marginBottom:0,fontSize:13}} />
            </div>
            <div style={{display:'flex',gap:10,alignItems:'center'}}>
              <div style={{flex:1}}>
                <div style={{fontSize:11,color:'#888',marginBottom:4}}>글자색</div>
                <div style={{display:'flex',gap:6,alignItems:'center'}}>
                  <input type="color" value={form.tagStyle?.text||'#e65100'} onChange={e=>upd('tagStyle',{...form.tagStyle,text:e.target.value})} style={{width:36,height:32,border:'1px solid #ddd',borderRadius:6,cursor:'pointer',padding:2}} />
                  <input value={form.tagStyle?.text||'#e65100'} onChange={e=>upd('tagStyle',{...form.tagStyle,text:e.target.value})} style={{...S.input,flex:1,marginBottom:0,fontSize:12}} placeholder="#e65100" />
                </div>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:11,color:'#888',marginBottom:4}}>배경색</div>
                <div style={{display:'flex',gap:6,alignItems:'center'}}>
                  <input type="color" value={form.tagStyle?.bg||'#fff3e0'} onChange={e=>upd('tagStyle',{...form.tagStyle,bg:e.target.value})} style={{width:36,height:32,border:'1px solid #ddd',borderRadius:6,cursor:'pointer',padding:2}} />
                  <input value={form.tagStyle?.bg||'#fff3e0'} onChange={e=>upd('tagStyle',{...form.tagStyle,bg:e.target.value})} style={{...S.input,flex:1,marginBottom:0,fontSize:12}} placeholder="#fff3e0" />
                </div>
              </div>
            </div>
          </div>
        )}
        <div style={{padding:'4px 0 8px',fontSize:15,fontWeight:700}}>컵 사이즈</div>
        {(form.sizes||[]).map((sz,i)=>(
          <div key={i} style={{display:'flex',gap:8,marginBottom:8,alignItems:'center'}}>
            <input value={sz.label} onChange={e=>{const s=[...(form.sizes||[])];s[i]={...s[i],label:e.target.value??''};upd('sizes',s);}} style={{...S.input,width:60,marginBottom:0,opacity:sz.hidden?0.5:1}} />
            <input value={sz.ml} type="number" onChange={e=>{const s=[...(form.sizes||[])];s[i]={...s[i],ml:Number(e.target.value)||0};upd('sizes',s);}} style={{...S.input,flex:1,marginBottom:0}} placeholder="ml" />
            <input value={sz.price} type="number" onChange={e=>{const s=[...(form.sizes||[])];s[i]={...s[i],price:Number(e.target.value)||0};upd('sizes',s);}} style={{...S.input,flex:1,marginBottom:0}} placeholder="+원" />
            <button onClick={()=>{const s=[...(form.sizes||[])];s[i]={...s[i],hidden:!s[i].hidden};upd('sizes',s);}} title={sz.hidden?'숨김 해제':'손님 화면에서 숨기기'} style={{flexShrink:0,padding:'8px 8px',border:`1px solid ${sz.hidden?'#bbb':P}`,borderRadius:8,background:sz.hidden?'#f0f0f0':'#fff',color:sz.hidden?'#888':P,fontSize:12,fontWeight:700,cursor:'pointer',whiteSpace:'nowrap'}}>{sz.hidden?'🙈 숨김':'👁 표시'}</button>
            <button onClick={()=>upd('sizes',form.sizes.filter((_,j)=>j!==i))} style={{...S.delBtn,padding:'8px'}}>✕</button>
          </div>
        ))}
        {(form.sizes||[]).length>0&&(form.sizes||[]).every(z=>z.hidden)&&<div style={{fontSize:11,color:'#e65100',marginBottom:6}}>⚠️ 모든 사이즈를 숨기면 첫 번째 사이즈가 그대로 보여요</div>}
        <button onClick={()=>upd('sizes',[...form.sizes,{label:'XL',ml:591,price:1000}])} style={S.addRowBtn}>+ 사이즈 추가</button>
        <div style={{padding:'4px 0 8px',fontSize:15,fontWeight:700}}>퍼스널 옵션</div>
        {(form.options||[]).map((opt,idx)=>(
          <div key={opt.id} style={{background:'#f8f8f8',borderRadius:12,padding:'10px 14px',marginBottom:8,display:'flex',alignItems:'center',gap:8}}>
            {/* 순서 조정 버튼 */}
            <div style={{display:'flex',flexDirection:'column',gap:3}}>
              <button onClick={()=>moveOpt(opt.id,'up')} disabled={idx===0} style={{width:26,height:26,border:'1px solid #ddd',borderRadius:6,background:idx===0?'#f5f5f5':'#fff',cursor:idx===0?'default':'pointer',fontSize:12,color:idx===0?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↑</button>
              <button onClick={()=>moveOpt(opt.id,'down')} disabled={idx===(form.options||[]).length-1} style={{width:26,height:26,border:'1px solid #ddd',borderRadius:6,background:idx===(form.options||[]).length-1?'#f5f5f5':'#fff',cursor:idx===(form.options||[]).length-1?'default':'pointer',fontSize:12,color:idx===(form.options||[]).length-1?'#ccc':'#555',display:'flex',alignItems:'center',justifyContent:'center'}}>↓</button>
            </div>
            <div style={{flex:1}}><div style={{fontWeight:600,fontSize:13}}>{opt.label}</div><div style={{fontSize:12,color:'#888',marginTop:2}}>{opt.choices.join(' / ')}</div></div>
            <button onClick={()=>upd('options',form.options.filter(o=>o.id!==opt.id))} style={{...S.delBtn,padding:'4px 8px'}}>✕</button>
          </div>
        ))}
        <div style={{background:'#f0faf4',borderRadius:14,padding:14}}>
          <div style={{fontSize:13,fontWeight:600,color:'#555',marginBottom:8}}>새 옵션 추가</div>
          <input placeholder="옵션명" value={newOpt.label} onChange={e=>setNewOpt(p=>({...p,label:e.target.value}))} style={S.input} />
          <input placeholder="선택지 (쉼표 구분): 적게, 보통, 많이" value={newOpt.choices} onChange={e=>setNewOpt(p=>({...p,choices:e.target.value}))} style={S.input} />
          <button onClick={addOpt} style={S.addRowBtn}>+ 옵션 추가</button>
        </div>
      </div>
    </div>
  );
}

// ─── BOTTOM NAV ───────────────────────────────────────────────
function BottomNav({ screen, setScreen, cartCount }) {
  return (
    <div style={{display:'flex',borderTop:'1px solid #f0f0f0',background:'#fff',flexShrink:0,paddingBottom:'env(safe-area-inset-bottom, 12px)'}}>
      {[{id:"home",icon:"🏠",label:"Home"},{id:"cart",icon:"🛒",label:"Cart"},{id:"list",icon:"☕",label:"Order"}].map(t=>{
        const active=screen===t.id||(t.id==='list'&&screen==='detail');
        return (
          <button key={t.id} onClick={()=>setScreen(t.id)} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',padding:'10px 0 14px',background:'none',border:'none',cursor:'pointer',color:'#111'}}>
            <div style={{position:'relative',fontSize:22,lineHeight:1.2}}>{t.icon}{t.id==='cart'&&cartCount>0&&<span style={S.badge}>{cartCount}</span>}</div>
            <span style={{fontSize:10,color:'#111',fontWeight:active?800:500,marginTop:2}}>{t.label}</span>
            {active&&<div style={{width:4,height:4,borderRadius:'50%',background:P,marginTop:2}} />}
          </button>
        );
      })}
    </div>
  );
}

// ─── STYLES ───────────────────────────────────────────────────
const S = {
  shell:{width:'100%',minHeight:'100vh',minHeight:'100dvh',display:'flex',justifyContent:'center',alignItems:'flex-start',background:'#f0f2f5',fontFamily:"'Noto Sans KR','Apple SD Gothic Neo',sans-serif"},
  phone:{width:'100%',maxWidth:480,height:'100vh',height:'100dvh',background:'#fff',display:'flex',flexDirection:'column',overflow:'hidden',position:'relative',color:'#111',boxShadow:'0 0 40px rgba(0,0,0,0.12)'},
  statusBar:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 24px 6px',fontSize:13,fontWeight:600,flexShrink:0},
  screen:{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'},
  navBar:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'8px 16px',borderBottom:'1px solid #f0f0f0',flexShrink:0},
  backBtn:{background:'none',border:'none',fontSize:28,cursor:'pointer',color:'#333',width:36,display:'flex',alignItems:'center'},
  navTitle:{fontSize:17,fontWeight:700,color:'#111'},
  iconBtn:{background:'#fff',border:'1px solid #e8e8e8',borderRadius:20,padding:'4px 10px',fontSize:18,cursor:'pointer',color:'#333'},
  badge:{position:'absolute',top:-6,right:-6,background:'#ff4444',color:'#fff',borderRadius:10,fontSize:10,fontWeight:700,padding:'1px 5px',minWidth:16,textAlign:'center'},
  qtyBtn:{width:36,height:36,borderRadius:50,border:'1.5px solid #ccc',background:'#f5f5f5',fontSize:18,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'#333'},
  overlay:{position:'absolute',inset:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:100},
  toast:{position:'absolute',bottom:80,left:'50%',transform:'translateX(-50%)',background:'rgba(0,0,0,0.78)',color:'#fff',borderRadius:20,padding:'9px 18px',fontSize:13,fontWeight:600,whiteSpace:'nowrap',zIndex:200,pointerEvents:'none'},
  empty:{textAlign:'center',color:'#aaa',padding:48,fontSize:14},
  newBtn:{border:'none',background:P,color:'#fff',borderRadius:20,padding:'4px 14px',fontSize:12,fontWeight:700,cursor:'pointer'},
  editBtn:{border:`1px solid ${P}`,borderRadius:8,padding:'4px 10px',fontSize:12,color:P,background:'none',cursor:'pointer',flexShrink:0},
  delBtn:{border:'1px solid #e53935',borderRadius:8,padding:'4px 10px',fontSize:12,color:'#e53935',background:'none',cursor:'pointer',flexShrink:0},
  fLabel:{fontSize:13,fontWeight:600,color:'#444',marginBottom:6},
  mInput:{width:'100%',padding:'11px 14px',border:'1.5px solid #e0e0e0',borderRadius:12,fontSize:16,marginBottom:14,boxSizing:'border-box',outline:'none',fontFamily:'inherit'},
  input:{width:'100%',padding:'10px 12px',border:'1px solid #e0e0e0',borderRadius:10,fontSize:16,marginBottom:10,boxSizing:'border-box',outline:'none',fontFamily:'inherit',display:'block'},
  testBtn:{width:'100%',padding:10,border:'none',borderRadius:10,background:P,color:'#fff',fontSize:13,fontWeight:700,cursor:'pointer',marginTop:4},
  addRowBtn:{width:'100%',border:`1px dashed ${P}`,borderRadius:10,padding:9,color:P,background:'none',fontSize:13,cursor:'pointer',marginBottom:8},
};
