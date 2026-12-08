import {byId, GROUPS, FIXTURES, start, transition, hasAccount, initialTime} from './model';

export const operator = 'OP-01';
export const workTypes = {
  member:'회원 탈퇴만', both:'회원 탈퇴 + 환자 정보 파기',
  patient:'회원 탈퇴 없이 환자 정보 파기', guest:'비회원 환자 정보 파기'
};
export const methods = {execute:'담당자 직접 처리', retry:'실패 항목 재시도', batch:'자정 자동 처리'};

// Only logical demo tables and aggregate counts reach a completed receipt.
const tableEffects = {
  account:['account','deleted',1], device:['device','deleted',2], health:['health','deleted',3],
  pay:['pay','deleted',1], mobile:['mobile','updated',2], patient:['patient','deleted',1],
  child:['patient','deleted',1], receipt:['receipt','updated',1], rx:['rx','deleted',1]
};
export const tableLabels = {
  account:'회원 계정', device:'기기 연결', health:'건강 조회 결과', pay:'저장 결제수단',
  mobile:'모바일 접수·예약', patient:'환자 기본정보', receipt:'환자 접수·예약', rx:'미전달 처방 사본'
};
function sampleCounts(effects) {
  const counts = {};
  for (const effect of new Set(effects)) {
    const entry = tableEffects[effect];
    if (!entry) continue;
    const [table, operation, count] = entry;
    const row = counts[table] ??= {deleted:0, updated:0};
    row[operation] += count;
  }
  return counts;
}
const timeOrNull = time => Number.isFinite(time) ? time : null;
export function demoNow(book) {return book.now + Math.max(0, Date.now() - book.clockStartedAt);}
export function addRequests(book, ids) {
  const states = {...book.states};
  for (const id of ids) if (byId[id] && !book.history[id] && !states[id]) states[id] = start(byId[id]);
  return {...book, states};
}
export function fresh() {
  return addRequests({now:initialTime, clockStartedAt:Date.now(), states:{}, history:{}},
    GROUPS[0][1].map(number => FIXTURES[number-1].id));
}
function completion(s, action, time) {
  return {
    id:s.id, kind:byId[s.id].member ? s.type : 'guest', method:action,
    operator:action === 'batch' ? s.scheduledBy ?? null : action ? operator : null,
    completedAt:timeOrNull(time), notified:false, legacyNotice:s.notified === true, noticeAt:null, noticeBy:null,
    deviceAck:hasAccount(s) && s.flow === 'linked' ? Boolean(s.deviceAck) : null,
    vendorAck:hasAccount(s) && s.flow === 'linked' ? Boolean(s.vendorAck) : null,
    counts:action ? sampleCounts(s.effects) : null
  };
}
function normalizeReceipt(id, entry) {
  if (!entry || !Object.hasOwn(workTypes, entry.kind)) return null;
  const counts = {};
  for (const [table,row] of Object.entries(entry.counts || {})) {
    if (Object.hasOwn(tableLabels,table) && Number.isSafeInteger(row?.deleted) && row.deleted >= 0 &&
        Number.isSafeInteger(row.updated) && row.updated >= 0) counts[table] = {deleted:row.deleted,updated:row.updated};
  }
  return {id,kind:entry.kind,method:Object.hasOwn(methods, entry.method) ? entry.method : null,
    operator:entry.operator === operator ? operator : null, completedAt:timeOrNull(entry.completedAt),
    notified:entry.notified === true, legacyNotice:entry.legacyNotice === true, noticeAt:timeOrNull(entry.noticeAt), noticeBy:entry.noticeBy === operator ? operator : null,
    deviceAck:typeof entry.deviceAck === 'boolean' ? entry.deviceAck : null,
    vendorAck:typeof entry.vendorAck === 'boolean' ? entry.vendorAck : null, counts:Object.keys(counts).length ? counts : null};
}
export function restoreBook(saved) {
  if (!saved?.states || !Number.isFinite(saved.now)) return fresh();
  let book = {now:saved.now,clockStartedAt:timeOrNull(saved.clockStartedAt) ?? Date.now(),states:{},history:{}};
  for (const id of Object.keys(byId)) {
    const receipt = normalizeReceipt(id, saved.history?.[id]);
    const s = saved.states[id];
    if (receipt) book.history[id] = receipt;
    else if (s?.id === id && s.done) {
      const events = Array.isArray(s.events) ? s.events : [];
      const end = events.find(e => e.text?.startsWith('처리 결과 대조 완료'));
      const notice = events.find(e => e.text === '운영자 수동 안내 완료');
      book.history[id] = {...completion(s,null,end?.time),legacyNotice:Boolean(notice)||s.notified===true};
    } else if (s?.id === id) {
      book.states[id] = {...s, events:(s.events || []).map(e=>({...e,text:e.text.replace(/전송 중지·[^·\s]+ 사본 파기$/, '전송 중지·플랫폼 사본 파기')}))};
    }
  }
  if (!saved.history) book = addRequests(book, GROUPS[0][1].map(number => FIXTURES[number-1].id));
  return book;
}
export function applyRequest(book, id, action, value, time) {
  const receipt = book.history[id];
  if (receipt) {
    let next;
    if (action === 'notice' && !receipt.notified) next = {...receipt,notified:true,noticeAt:time,noticeBy:operator};
    if (['deviceAck','vendorAck'].includes(action) && receipt[action] === false) next = {...receipt,[action]:true};
    return next ? {...book,history:{...book.history,[id]:next}} : book;
  }
  if (!byId[id]) return book;
  const state = transition(book.states[id] || start(byId[id]),action,value,time);
  if (action === 'startWait' && state.wait && !book.states[id]?.wait) state.scheduledBy = operator;
  const states = {...book.states};
  if (state.done) {
    delete states[id];
    return {...book,states,history:{...book.history,[id]:completion(state,action,time)}};
  }
  states[id] = state;
  return {...book,states};
}
