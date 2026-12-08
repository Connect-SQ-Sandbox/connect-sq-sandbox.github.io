import React,{useEffect,useRef,useState} from 'react';
import {byId,TYPES,FLOWS,VISITS,careIssues,identityIssue,hasAccount,hasPatient,label,tone,actions,ready,dateText,mask} from './model';

export function Badge({children,color}){return <span className={'badge '+(color||tone(String(children)))}>{children}</span>;}
export function Modal({title,sub,onClose,children,footer,wide=false}){
 const ref=useRef(null);useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close();},[]);
 return <dialog className={wide?'wide':''} ref={ref} onCancel={e=>{e.preventDefault();onClose();}} aria-label={title}><header className="dialogHead"><div>{sub&&<small>{sub}</small>}<h2>{title}</h2></div><button className="close" title="닫기" aria-label="닫기" onClick={onClose}>×</button></header><div className="dialogBody">{children}</div>{footer&&<footer>{footer}</footer>}</dialog>;
}
function TabletCheck({s,act}){
 const f=byId[s.id], clinic=f.gen==='4.1'?'가상나무의원':'가상바다의원';
 const expect={name:f.name,birth:f.minor?'190723':'920315',gender:f.minor?'4':'2',clinic,time:'09:30'};
 const [vals,setVals]=useState({name:'',birth:'',gender:'',clinic:'',time:''});
 if(!f.match)return null;
 return <section className="section"><h3>태블릿 환자 대조 <small>{f.gen} · {f.minor?'자녀 접수':'본인 접수'}</small></h3>
 {s.match==='ok'?<p className="positive">환자 ID P-{s.id.slice(-2)} · 병원·접수 시각 일치</p>:<>
 <p>요청 정보와 접수 기록을 대조해 환자를 확정합니다. 후보가 여러 명이면 개별 확인으로 보냅니다.</p>
 <div className="exampleline"><span>가상 접수증 · {f.name} / {expect.birth} / {expect.gender} / {clinic} / 09:30</span><button className="link" onClick={()=>setVals(expect)}>입력란에 채우기</button></div>
 <div className="matchGrid">{[['name','환자 이름'],['birth','생년월일 6자리'],['gender','성별 코드 1자리'],['clinic','접수 병원'],['time','접수 시각']].map(([k,v])=><label key={k}>{v}<input value={vals[k]} onChange={e=>setVals({...vals,[k]:e.target.value})}/></label>)}</div>
 <button disabled={!Object.values(vals).every(Boolean)||!!s.hold} onClick={()=>act('match',Object.keys(expect).every(k=>vals[k].trim()===expect[k])?'match':'missing')}>환자 대조</button>
 {['multiple','none'].includes(s.match)&&<p role="status">{s.match==='multiple'?'후보 2명 · 대상 ID를 확정할 수 없어 수동 확인으로 이관합니다.':'일치하는 접수 기록 0건 · 입력값 또는 접수 기록을 다시 확인하세요.'}</p>}
 </>}</section>;
}
function Customer({s,act}){
 const [consent,setConsent]=useState(false);
 if(!s.auth)return <section className="customer"><h3>고객 · 본인 확인</h3><p>일회용 링크로 같은 요청을 엽니다.</p><button className="primary" onClick={()=>act('auth')}>본인 인증 체험</button></section>;
 return <section className="customer"><h3>고객 · 결제와 처방 선택</h3>
 {s.tele==='unpaid'&&<div className="actionline"><div><b>진료비 {s.amount.toLocaleString()}원</b><p>금액을 확인하고 결제를 진행합니다.</p></div><button className="primary" onClick={()=>act('pay')}>모의 결제하기</button></div>}
 {['active','unpriced'].includes(s.tele)&&<p>진료비가 확정되면 결제할 수 있습니다.</p>}
 {s.rx==='choice'&&<><p>처방전을 받은 뒤 진행하거나, 미전달 처방전 수령을 포기할 수 있습니다.</p><label className="checkline"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>미전달 처방전 전송 중지 및 플랫폼 사본 파기에 동의합니다.</label><div className="buttons"><button onClick={()=>act('receive')}>처방전 받은 뒤 진행</button><button disabled={!consent} onClick={()=>act('waive')}>수령 포기하고 진행</button></div></>}
 {s.tele==='paid'&&<p className="positive">수납 확인 완료</p>}
 {s.rx==='receive'&&<p>처방전 수령을 기다리고 있습니다.</p>}
 {s.rx==='waived'&&<p>수령 포기 동의가 기록되었습니다.</p>}</section>;
}
function Care({s,act,customer,setCustomer}){
 const f=byId[s.id], issues=careIssues(s), formal=s.flow==='linked';
 if(!issues.length)return null;
 return <section className="section"><h3>진행 중인 업무</h3><div className="chips">{issues.map(x=><Badge key={x}>{x}</Badge>)}</div>
 {f.owner==='child'&&<p>자녀 환자 ID와 해당 진료의 청구·결제 연결은 수납과 후속 업무가 끝날 때까지 유지합니다.</p>}
 {!s.wait?<div className="actionline"><p>{formal?'대기 요청을 등록하면 고객 선택과 기관 회신을 이어갈 수 있습니다.':'이번 수동 처리에서 보류하고 사유를 남깁니다.'}</p><button onClick={()=>act('startWait')}>{formal?'대기 요청 등록':'보류 등록'}</button></div>:<>
 {formal&&['active','unpriced','unpaid'].includes(s.tele)&&hasAccount(s)&&<div className="actionline"><p>진료·결제와 무관한 승인 항목을 먼저 정리할 수 있습니다.</p><button disabled={s.pre} onClick={()=>act('pre')}>{s.pre?'선처리 완료':'승인 항목 선처리'}</button></div>}
 {formal&&(['active','unpriced','unpaid'].includes(s.tele)||s.rx==='choice'||s.link)&&<div className="actionline"><div><b>고객 본인 확인 링크</b><p>같은 요청에서 본인이 결제하고 처방을 선택합니다.</p></div><button onClick={()=>{if(!s.link)act('send');setCustomer(true);}}>{s.link?'고객 화면 열기':'모의 링크 발급'}</button></div>}
 {customer&&s.link&&<Customer s={s} act={act}/>}
 <div className="signals"><h4>기관·서버 회신 체험</h4><div className="buttons">
 {['r42','a42','item'].includes(s.visit)&&<button disabled={s.flagSeen} onClick={()=>act('flagSeen')}>{s.flagSeen?'자동 종료 플래그 수신됨':'자동 종료 플래그만 수신'}</button>}
 {s.visit&&<button onClick={()=>act('visitEnd')}>{VISITS[s.visit]} {s.visit==='r41'?'환자 취소':s.visit==='a41'?'취소':'종료'} 확인</button>}
 {s.tele==='waiting'&&<button onClick={()=>act('cancel')}>미시작·미결제 확인 후 자동 취소 체험</button>}
 {s.tele==='active'&&<button onClick={()=>act('consultEnd')}>의료진 진료 종료</button>}
 {s.tele==='unpriced'&&<button onClick={()=>act('price')}>{f.zero?'0원 확정 회신':'의료진 12,000원 청구'}</button>}
 {!formal&&s.tele==='unpaid'&&<button onClick={()=>act('externalPay')}>기존 채널 수납 완료 회신</button>}
 {!formal&&s.rx==='choice'&&<button onClick={()=>act('externalRx')}>처방 수령 완료 회신</button>}
 {s.rx==='receive'&&<button onClick={()=>act('received')}>전달·수령 완료 회신</button>}
 {s.rx==='sent'&&<><button onClick={()=>act('pharmacyDone')}>약국 업무 종료 회신</button><button onClick={()=>act('pharmacyCancel')}>약국 취소·환불 접수</button></>}
 {s.rx==='refund'&&<button onClick={()=>act('refunded')}>환불 완료 회신</button>}
 </div>{formal&&s.tele==='unpaid'&&!s.visit&&!s.rx&&<p>수납 결과는 위 고객 화면에서 결제하면 반영됩니다.</p>}</div></>}
 </section>;
}
function HistoryPreview({s}){
 const f=byId[s.id], rows=[];
 if(f.member)rows.push({venue:'모바일 접수·예약',erased:s.effects.includes('mobile')||s.effects.includes('receipt'),word:hasAccount(s)?'탈퇴한 회원':'삭제된 환자 정보'});
 if(hasPatient(s))rows.push({venue:(f.gen||'4.2')+' 태블릿 접수',erased:s.effects.includes('receipt'),word:'삭제된 환자 정보'});
 if(f.rx)rows.push({venue:'약국 업무 이력',erased:s.done,word:hasAccount(s)?'탈퇴한 회원':'삭제된 환자 정보'});
 return <details><summary>병원·약국에서 보이는 이력 체험</summary><p>현재 처리 단계의 가상 조회 화면입니다.</p><div className="scroll"><table className="tiny"><thead><tr><th>이력</th><th>이름</th><th>연락처</th><th>진료실</th></tr></thead><tbody>{rows.map(r=><tr key={r.venue}><td>{r.venue}</td><td>{r.erased?r.word:mask(f.name)}</td><td>{r.erased?'-':'010-****-'+f.phone.slice(-4)}</td><td>{r.venue.includes('약국')?'해당 없음':'제1진료실'}</td></tr>)}</tbody></table></div></details>;
}
function Scope({s}){
 const rows=actions(s);
 return <details><summary>항목별 처리 기준</summary><table className="tiny"><thead><tr><th>업무 항목</th><th>처리 내용</th></tr></thead><tbody>{rows.map(([id,title,description])=><tr key={id}><td>{title}</td><td>{description}</td></tr>)}<tr><td>종료 이력</td><td>진료실·상태·시각을 표시하고 대상자 연결을 해제합니다.</td></tr></tbody></table></details>;
}
export function Detail({s,act,onClose,review,runBatch}){
 const [customer,setCustomer]=useState(false); const f=byId[s.id], blocked=identityIssue(s),lock=s.locked||s.done||s.failed||!!s.hold;
 return <Modal title={f.title} sub={'요청 상세 · '+s.id} wide onClose={onClose} footer={<><button onClick={onClose}>닫기</button>{ready(s)&&<button className="primary" onClick={review}>이 요청 검토</button>}{s.due&&<button className="primary" onClick={runBatch}>다음 자정 배치 체험</button>}{s.failed&&<button className="primary" onClick={()=>act('retry')}>실패 항목 재시도</button>}{!s.done&&s.flow==='manual'&&(blocked||careIssues(s).length>0||s.failed)&&<button disabled={s.lastNotice===label(s)} onClick={()=>act('holdNotice')}>{s.lastNotice===label(s)?'보류·부분 안내 기록됨':'보류·부분 안내 기록'}</button>}{s.done&&<button disabled={s.notified} onClick={()=>act('notice')}>{s.notified?'수동 안내 기록 완료':'수동 안내 완료 기록'}</button>}</>}>
 <div className="person"><div><strong>{s.done?(hasAccount(s)?'탈퇴한 회원':'삭제된 환자 정보'):mask(f.name)}</strong><small>{f.member?'회원 요청':'비회원 태블릿 요청'} · 가상 사례</small></div><Badge>{label(s)}</Badge></div>
 <div className="pair"><label>요청 범위<select value={s.type} disabled={lock||!f.member} onChange={e=>act('type',e.target.value)}>{Object.entries(TYPES).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>
 <label>처리 방식<select value={s.flow} disabled={lock} onChange={e=>act('flow',e.target.value)}>{Object.entries(FLOWS).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label></div>
 {!!s.hold&&<div className="alert error">사고보전 {s.hold==='yes'?'대상입니다.':'여부가 확인되지 않았습니다.'} 승인 범위가 확인될 때까지 처리와 선처리를 보류합니다.</div>}
 {!s.done&&<><TabletCheck s={s} act={act}/><section className="section"><h3>본인·대리권 확인</h3><div className="actionline"><p>{s.proof?(f.minor||f.childOnly?'요청자와 자녀의 대리권 확인됨':'본인 확인됨'):'가상 증빙과 요청 주체 확인이 필요합니다.'}</p>{!s.proof&&<button disabled={!!s.hold||s.match!=='ok'} onClick={()=>act('proof')}>모의 증빙 확인</button>}</div>
 {s.child&&hasPatient(s)&&<label className="checkline"><input type="checkbox" checked={s.includeChild} disabled={lock||s.child!=='verified'||f.childOnly} onChange={e=>act('child',e.target.checked)}/>연결된 자녀 포함 · {s.child==='verified'?'대리권 확인됨':'대리권 확인 필요'}</label>}</section></>}
 {!blocked&&!s.done&&<Care s={s} act={act} customer={customer} setCustomer={setCustomer}/>}
 {s.due&&<div className="alert info">처리 예약 · {dateText(s.due)} KST에 환불·새 진행 건·보전 여부를 다시 확인합니다. 배치 체험은 같은 시각에 도래한 예약에도 적용됩니다.</div>}
 <section className="section"><h3>{s.done?'처리 검증 결과':'처리 대상 미리보기'}</h3>
 {!hasAccount(s)&&<p>회원 계정과 다른 환자의 기록은 유지합니다.</p>}
 <div className="ops">{actions(s).map(([id,t,d])=><div key={id}><span>{t}</span><span>{d}</span><small>{s.effects.includes(id)?'검증 완료':s.failed?'재시도 대상':'예정'}</small></div>)}</div>
 {s.done&&<p>병원·약국의 종료 이력에는 진료실·상태·시각을 유지합니다. 승인된 보존분은 운영본과 구분합니다.</p>}
 <HistoryPreview s={s}/><Scope s={s}/></section>
 {hasAccount(s)&&s.flow==='linked'&&<section className="section"><h3>앱·외부 서비스 연결</h3><p>{s.done?'모의 서버 발송 해제 완료':'탈퇴 처리 시 전체 기기의 서버 발송·로그인 연결을 해제합니다.'}</p><p>푸시·분석 서비스 연결 및 기기에 예약된 알림를 정리합니다. 오프라인 기기는 다음 앱 실행에서 반영합니다.</p>{s.done&&<div className="buttons"><button disabled={s.deviceAck} onClick={()=>act('deviceAck')}>{s.deviceAck?'기기 정리 완료':'오프라인 앱 재실행 체험'}</button><button disabled={s.vendorAck} onClick={()=>act('vendorAck')}>{s.vendorAck?'업체 결과 확인 완료':'외부 업체 결과 수신 체험'}</button></div>}</section>}
 {s.events.length>0&&<section className="section"><h3>요청 처리 기록</h3><ol className="log">{s.events.map((e,i)=><li key={i}><small>{dateText(e.time)} KST</small>{e.text}</li>)}</ol></section>}
 </Modal>;
}
