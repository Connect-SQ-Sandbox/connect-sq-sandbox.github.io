export const TYPES = {member:'회원 탈퇴', patient:'환자 정보 파기', both:'탈퇴 + 환자 파기'};
export const FLOWS = {manual:'기존 요청 · 수동 처리', linked:'앱·우버 연동'};
export const VISITS = {r41:'4.1 접수', a41:'4.1 예약', r42:'4.2 접수', a42:'4.2 예약', item:'진료항목 예약'};
const subjects=[
 ['김서현','즉시 탈퇴',{}],
 ['박지민','회원과 확인된 자녀',{type:'both',child:'verified'}],
 ['이유진','비회원 태블릿 4.1',{member:false,match:'unique',gen:'4.1'}],
 ['최선우','사고보전 대상',{hold:'yes'}],
 ['강예림','판정 전 보전 대기',{hold:'unknown'}],
 ['한윤재','동명이인·복수 후보',{member:false,match:'multiple',gen:'4.2'}],
 ['송다인','비회원 태블릿 4.2 자녀',{member:false,match:'unique',gen:'4.2',minor:true}],
 ['윤시우','대리권 미확인 자녀',{type:'patient',child:'pending',childOnly:true,proof:false}],
 ['임서우','4.1 접수 취소',{visit:'r41'}],['유아진','4.1 예약 취소',{visit:'a41'}],
 ['오재인','4.2 접수 종료',{visit:'r42'}],['안도윤','4.2 예약 종료',{visit:'a42'}],
 ['신하린','진료항목 예약 종료',{visit:'item'}],
 ['민지우','비대면 진료 시작 전',{tele:'waiting'}],
 ['서은재','자녀 진료 중 → 청구 → 결제',{tele:'active',child:'verified',type:'both',owner:'child'}],
 ['전현우','의료진 금액 미입력',{tele:'unpriced'}],
 ['도예린','금액 확정 · 미수납',{tele:'unpaid'}],
 ['권지안','미전달 처방 · 수령 또는 포기',{rx:'choice'}],
 ['황선율','약국 전달 · 조제·환불',{rx:'sent'}],
 ['진시온','결제와 처방 동시 대기',{tele:'unpaid',rx:'choice'}],
 ['문세아','일부 실패와 재시도',{fail:true,type:'both'}],
 ['구하윤','보류 해소 뒤 새 진행 건',{tele:'unpaid',newAtBatch:true}],
 ['남서진','0원 진료비 확정',{tele:'unpriced',zero:true}],
 ['정유민','수동 요청의 미수납 보류',{tele:'unpaid',flow:'manual'}],
 ['양지호','태블릿 환자 조회 없음',{member:false,match:'none',gen:'4.2'}],
 ['백수아','회원의 환자 정보만 파기',{type:'patient'}],
 ['배수빈','4.2 비회원 자녀의 진행 중 접수',{member:false,minor:true,match:'unique',gen:'4.2',visit:'r42',flow:'manual'}]
];
export const FIXTURES=subjects.map(([name,title,props],i)=>({
 id:'R-1208-'+String(i+1).padStart(2,'0'), name,phone:'0100000'+String(i+1).padStart(4,'0'),title,
 member:true,proof:true,flow:(props.tele||props.rx||props.visit)?'linked':'manual',
 type:props.member===false?'patient':'member', ...props,
}));
export const byId=Object.fromEntries(FIXTURES.map(f=>[f.id,f]));
export const GROUPS=[
 ['기본 4건',[1,2,3,4]],['환자·자녀 대조',[3,6,7,8,25,26,27]],['대면 접수·예약',[9,10,11,12,13]],
 ['비대면·결제',[14,15,16,17,23,24]],['처방·복합 대기',[18,19,20]],
 ['보전·재시도·재검사',[4,5,21,22]]
];
export const initialTime=Date.parse('2026-12-08T10:00:00+09:00');
export const dateText=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);
export function midnight(t){const day=86400000, offset=9*3600000;return (Math.floor((t+offset)/day)+1)*day-offset;}
export const mask=s=>s.length>1?s[0]+'*'+(s.length>2?s.at(-1):''):s;
export function start(f){
 return {id:f.id,type:f.type,flow:f.flow,proof:f.match?false:f.proof,match:f.match?'unchecked':'ok',child:f.child||null,
 includeChild:f.child==='verified' || !!f.childOnly,visit:f.visit||null,tele:f.tele||null,rx:f.rx||null,
 amount:f.tele==='unpaid'?12000:null,hold:f.hold||null,wait:false,pre:false,link:false,auth:false,locked:false,
 failed:false,failNext:!!f.fail,newAtBatch:!!f.newAtBatch,due:null,done:false,effects:[],events:[],notified:false};
}
export function hasPatient(s){return s.type!=='member';}
export function hasAccount(s){return s.type!=='patient';}
export function relevantCare(s){const f=byId[s.id];return f.owner!=='child'||hasAccount(s)||s.includeChild;}
export function identityIssue(s){
 const f=byId[s.id];
 if(s.hold) return s.hold==='yes'?'사고보전':'보전 여부 미확인';
 if(f.match && s.match!=='ok')return ({multiple:'복수 후보',none:'조회 결과 없음'})[s.match]||'환자 대조 필요';
 if(!s.proof)return '본인·대리권 확인 필요';
 if(f.childOnly && !s.includeChild || (hasPatient(s)&&s.includeChild && s.child==='pending'))return '대리권 확인 필요';
 return '';
}
export function careIssues(s){
 if(!relevantCare(s))return [];
 return [s.visit&&VISITS[s.visit]+' 진행',({waiting:'진료 시작 전',active:'진료 중',unpriced:'청구 대기',unpaid:'미수납'})[s.tele],
 ({choice:'처방 선택 대기',receive:'처방 수령 대기',sent:'약국 처리 대기',refund:'환불 대기'})[s.rx]].filter(Boolean);
}
export function label(s){if(s.done)return '처리 완료';if(s.failed)return '일부 실패';const issue=identityIssue(s);if(issue)return issue;
 const issues=careIssues(s);if(issues.length)return issues[0]+(issues.length>1?' 외 '+(issues.length-1)+'건':'');
 if(s.due)return '처리 예약';return '처리 가능';}
export function tone(l){if(/완료|가능/.test(l))return 'green';if(/사고보전|실패|오류/.test(l))return 'red';if(/예약$/.test(l))return 'blue';return 'amber';}
export function ready(s){return !s.done&&!s.failed&&!s.due&&!identityIssue(s)&&careIssues(s).length===0;}
export function actions(s){
 const f=byId[s.id], ops=[];
 if(hasAccount(s)) ops.push(['device','계정 연결','세션·기기·서버 발송 해제'],['health','건강 조회','승인된 건강 조회 결과 삭제'],['pay','결제수단','저장 카드·빌링키 해지 확인'],['mobile','모바일 이력','연결 해제 · 탈퇴한 회원 표시']);
 if(hasPatient(s))ops.push(['patient','대상 환자',f.minor||f.childOnly?'확인된 자녀 식별정보 제거':'확정된 환자 식별정보 제거'],['receipt','접수·예약','환자 연결 해제 · 삭제된 환자 정보 표시']);
 if(hasPatient(s)&&s.includeChild&&s.child==='verified'&&!f.childOnly)ops.push(['child','연결된 자녀','대리권과 요청 범위가 확인된 자녀 파기']);
 if(s.rx==='waived')ops.push(['rx','미전달 처방','전송 중지 · 승인된 처방 사본 파기']);
 if(hasAccount(s))ops.push(['account','회원 계정','하위 항목 검증 후 계정 삭제']);
 return ops;
}
function event(s,text,time){s.events.push({text,time});}
function apply(s,ops){for(const [id] of ops)if(!s.effects.includes(id))s.effects.push(id);}
function finish(s,now){
 const ops=actions(s);s.locked=true;s.due=null;
 if(s.failNext){s.failNext=false;s.failed=true;apply(s,ops.slice(0,1));event(s,'일부 완료 · 다음 항목 모의 검증 실패',now);return;}
 apply(s,ops);s.done=true;s.failed=false;event(s,'처리 결과 대조 완료 · '+TYPES[s.type],now);
}
export function transition(previous,action,value,now){
 const s=structuredClone(previous),f=byId[s.id];
 if(s.done){
  if(['deviceAck','vendorAck'].includes(action)&&hasAccount(s)&&s.flow==='linked'&&!s[action]){
   s[action]=true;event(s,action==='deviceAck'?'오프라인 앱 재실행 · 로컬 알림과 SDK 연결 정리 확인':'외부 업체 모의 삭제 결과 확인',now);
  }
  if(action==='notice'&&!s.notified){s.notified=true;event(s,'운영자 수동 안내 완료',now);}return s;}
 const wasCare=careIssues(s).length>0;
 if(action==='holdNotice'&&s.flow==='manual'&&!s.done&&(identityIssue(s)||wasCare||s.failed)){
  const reason=label(s);
  if(s.lastNotice!==reason){s.lastNotice=reason;event(s,'운영자 수동 안내 · '+reason,now);}
  return s;
 }
 if(action==='type'&&!s.locked&&f.member&&TYPES[value]){s.type=value;if(!hasPatient(s))s.includeChild=false;if(f.childOnly&&hasPatient(s))s.includeChild=true;}
 else if(action==='flow'&&!s.locked&&FLOWS[value])s.flow=value;
 else if(action==='child'&&!s.locked&&hasPatient(s)&&s.child==='verified'&&!f.childOnly)s.includeChild=Boolean(value);
 else if(action==='match'&&f.match&&!s.hold&&!s.locked){
  s.match=value==='missing'?'none':f.match==='unique'?'ok':f.match;
  event(s,s.match==='ok'?'병원·접수 시각과 환자 ID 대조 완료':'환자 대조 · '+(s.match==='multiple'?'복수 후보':'조회 결과 없음'),now);
 }else if(action==='proof'&&!s.hold&&s.match==='ok'){
  s.proof=true;if(s.child==='pending'){s.child='verified';s.includeChild=true;}event(s,'모의 본인·대리권 증빙 확인',now);
 }else if(action==='execute'&&ready(s)){finish(s,now);}
 else if(action==='retry'&&s.failed&&!identityIssue(s)&&!wasCare){finish(s,now);}
 else if(action==='batch'&&s.due&&now>=s.due&&!identityIssue(s)&&!wasCare){
  if(s.newAtBatch){s.newAtBatch=false;s.due=null;s.rx='refund';event(s,'자정 재확인 · 새 환불 건으로 처리 보류',now);}
  else finish(s,now);
 }else if(!identityIssue(s)&&wasCare){
  const formal=s.flow==='linked';let note='';
  if(action==='startWait'&&!s.wait){s.wait=true;s.locked=true;
   if(formal&&hasAccount(s)&&['active','unpriced','unpaid'].includes(s.tele)){
    s.pre=true;apply(s,actions(s).filter(([id])=>id==='health'));
    event(s,'승인된 건강 조회 결과 선처리 · 청구·결제에 필요한 계정과 해당 환자 연결 유지',now);
   }
   note=formal?'대기 요청 등록':'진행 건 보류 등록';}
  else if(action==='pre'&&s.wait&&formal&&!s.pre&&['active','unpriced','unpaid'].includes(s.tele)){s.pre=true;apply(s,actions(s).filter(([id])=>['health'].includes(id)));note='결제와 무관한 승인 항목 선처리 · 진료 중인 환자·결제 연결 유지';}
  else if(!s.wait)return s;
  else if(action==='send'&&formal&&!s.link){s.link=true;note='모의 본인 확인 링크 1회 발급';}
  else if(action==='auth'&&formal&&s.link&&!s.auth){s.auth=true;note='고객 화면 · 본인 인증 완료';}
  else if(action==='flagSeen'&&['r42','a42','item'].includes(s.visit)&&!s.flagSeen){
   s.flagSeen=true;note='자동 종료 플래그 수신 · 실제 종료 및 정산 회신 대기';
  }else if(action==='visitEnd'&&s.visit){note=VISITS[s.visit]+(s.visit==='r41'?' 환자 취소 확인':' 취소·종료 회신 확인');s.visit=null;}
  else if(action==='cancel'&&s.tele==='waiting'){s.tele='canceled';note='미시작·미결제 확인 후 진료 취소';}
  else if(action==='consultEnd'&&s.tele==='active'){s.tele='unpriced';note='진료 종료 · 청구 금액 입력 대기';}
  else if(action==='price'&&s.tele==='unpriced'){s.amount=f.zero?0:12000;s.tele=f.zero?'paid':'unpaid';note=f.zero?'의료진 0원 확정':'의료진 청구액 12,000원 확정';}
  else if(action==='pay'&&formal&&s.auth&&s.tele==='unpaid'){s.tele='paid';note='고객 화면 · 모의 수납 완료';}
  else if(action==='externalPay'&&!formal&&s.tele==='unpaid'){s.tele='paid';note='기존 채널 수납 완료 회신 확인';}
  else if(['waive','receive'].includes(action)&&formal&&s.auth&&s.rx==='choice'){
   s.rx=action==='waive'?'waived':'receive';note=action==='waive'?'본인 전자 선택 v1 · 수령 포기, 전송 중지·플랫폼 사본 파기':'본인 전자 선택 v1 · 수령 후 처리';
  }else if(action==='received'&&s.rx==='receive'){s.rx='closed';note='전달·수령 완료 확인';}
  else if(action==='externalRx'&&!formal&&s.rx==='choice'){s.rx='closed';note='기존 처방 전달·수령 완료 회신 확인';}
  else if(action==='pharmacyDone'&&s.rx==='sent'){s.rx='closed';note='약국 전달·조제·수령 종료 확인';}
  else if(action==='pharmacyCancel'&&s.rx==='sent'){s.rx='refund';note='약국 취소 접수 · 환불 대기';}
  else if(action==='refunded'&&s.rx==='refund'){s.rx='closed';note='환불 종료 확인';}
  if(note)event(s,note,now);
  if(wasCare&&!careIssues(s).length){if(formal){s.due=midnight(now);event(s,'모든 종료 조건 충족 · 다음 날 00:00 KST 재확인 예약',now);}else event(s,'보류 사유 해소 · 수동 처리 가능',now);}
 }
 return s;
}
