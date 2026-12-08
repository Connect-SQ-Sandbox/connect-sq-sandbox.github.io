import React,{useState,useEffect} from 'react';
import {FIXTURES,byId,GROUPS,TYPES,start,label,ready,transition,mask,initialTime,midnight,dateText,actions,hasAccount} from './model';
import {parseMembershipInput,normalizeMobilePhone,findOverusedPhoneLines,MAX_MEMBERSHIP_CHECK_COUNT} from './demoInput';
import {Detail,Badge} from './Detail';
import {Modal} from './Modal';
import {DevelopmentNotes} from './DevelopmentNotes';
import Sidebar, {pages} from './Sidebar';
const key='platform-uber-demo-scope-v1';
const previousKey=['goo','doc'].join('')+'-uber-demo-scope-v1';
const fresh=()=>({now:initialTime,states:{}});
function restore(){
 try {
  const saved=JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(previousKey));
  if(!saved?.states || !Number.isFinite(saved.now)) return fresh();
  for(const state of Object.values(saved.states)) {
   for(const event of state.events || []) {
    event.text=event.text.replace(/전송 중지·[^·\s]+ 사본 파기$/, '전송 중지·플랫폼 사본 파기');
   }
  }
  return saved;
 } catch {return fresh();}
}
const groupText=inds=>inds.map(i=>{const f=FIXTURES[i-1];return f.name+'\t'+f.phone.replace(/(\d{3})(\d{4})(\d{4})/,'$1-$2-$3');}).join('\n');
function matches(people){
 const seen=new Set();return people.map(({name,phone},i)=>{
 const norm=normalizeMobilePhone(phone),f=FIXTURES.find(x=>x.phone===norm),exact=f&&name===f.name,duplicate=exact&&seen.has(f.id);if(exact)seen.add(f.id);
 const membership=!norm||!name?'입력 오류':!f?'비회원':!exact?'이름 불일치':f.member?'회원':'비회원';
 return {id:exact&&!duplicate?f.id:null,name,index:i+1,membership,reason:duplicate?'중복 입력':membership==='비회원'?'예시 DB 조회 결과 없음':membership==='이름 불일치'?'신원 추가 확인':'입력 오류',phone:norm?'010-****-'+norm.slice(-4):'—'};
 });
}
function Finder({onClose,pick}){
 const [vals,set]=useState({name:'',birth:'',gender:''}),[found,setFound]=useState(null);
 const example=()=>{set({name:'송다인',birth:'190723',gender:'4'});setFound(null);};
 return <Modal title="비회원 환자 찾기" sub="태블릿 접수 · 4.1 / 4.2" onClose={onClose} footer={<button onClick={onClose}>닫기</button>}>
 <p>전화번호 없이 환자 이름·생년월일·성별 코드로 접수 후보를 찾습니다.</p><button className="link" onClick={example}>자녀 가상 사례 채우기</button>
 <form className="finder" onSubmit={e=>{e.preventDefault();setFound(FIXTURES.filter(f=>!f.member&&f.match!=='none'&&f.name===vals.name.trim()&&vals.birth===(f.minor?'190723':'920315')&&vals.gender===(f.minor?'4':'2')));}}>
 {[['name','환자 이름'],['birth','생년월일 6자리'],['gender','성별 코드 1자리']].map(([k,t])=><label key={k}>{t}<input required value={vals[k]} onChange={e=>{set({...vals,[k]:e.target.value});setFound(null);}}/></label>)}<button className="primary">찾기</button></form>
 {found&&<div className="section">{found.length?found.map(f=><div className="actionline" key={f.id}><p>{f.gen} 태블릿 · {mask(f.name)} · {f.match==='multiple'?'후보 2건':'후보 1건'}</p><button onClick={()=>pick(f)}>접수 기록 대조</button></div>):'일치하는 환자 후보가 없습니다.'}</div>}</Modal>;
}
export default function PrivacyRequests(){
 const first=groupText(GROUPS[0][1]);
 const [book,setBook]=useState(restore),[text,setText]=useState(first),[rows,setRows]=useState(()=>matches(parseMembershipInput(first))),[picked,setPicked]=useState([]),[page,setPage]=useState(pages[2]),[menu,setMenu]=useState(false),[mode,setMode]=useState('query'),[filter,setFilter]=useState('전체 상태');
 const [detail,setDetail]=useState(null),[popup,setPopup]=useState(null),[batch,setBatch]=useState([]),[confirmed,setConfirmed]=useState(false),[msg,setMsg]=useState(''),[dark,setDark]=useState(false),[single,setSingle]=useState('');
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(book));localStorage.removeItem(previousKey);}catch{}},[book]);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'';},[dark]);
 const get=(id,source=book)=>source.states[id]||start(byId[id]);
 const currentMember=r=>r.id && get(r.id).done && hasAccount(get(r.id))?'비회원':r.membership;
 const people=parseMembershipInput(text), repeated=findOverusedPhoneLines(people);const problem=people.length>MAX_MEMBERSHIP_CHECK_COUNT?'한 번에 1,000명까지 조회할 수 있습니다.':repeated.length?'같은 전화번호는 3줄까지 조회할 수 있습니다.':'';
 const search=(input=text)=>{setRows(matches(parseMembershipInput(input)));setPicked([]);setMode('query');setFilter('전체 상태');setMsg('');};
 const edit=t=>{setText(t);setRows([]);setPicked([]);setMode('query');setMsg('');};
 function update(id,a,v){setBook(b=>({...b,states:{...b.states,[id]:transition(get(id,b),a,v,b.now)}}));}
 function goPage(p){setPage(p);setMode('query');setPicked([]);setFilter('전체 상태');setMsg('');if(p===pages[0]){setRows([]);setSingle('');}else search();}
 const showDetail=id=>{setDetail(id);setMsg('');};
 const review=ids=>{const eligible=ids.filter(id=>ready(get(id)));if(!eligible.length)return;setBatch(eligible);setConfirmed(false);setDetail(null);setPopup('review');};
 function execute(){if(!confirmed)return;setBook(b=>{const states={...b.states};for(const id of batch){const s=get(id,b);if(ready(s))states[id]=transition(s,'execute',null,b.now);}return {...b,states};});setPicked([]);setPopup('results');}
 function runBatch(){setBook(b=>{const t=midnight(b.now),states={...b.states};for(const [id,s] of Object.entries(states))if(s.due&&s.due<=t)states[id]=transition(s,'batch',null,t);
 return {now:t,states};});setMsg('다음 날 자정의 재확인을 실행했습니다.');}
 let listing=mode==='history'?Object.keys(book.states).map((id,i)=>({id,index:i+1,membership:byId[id].member?'회원':'비회원',name:byId[id].name,phone:'—'})):rows;
 const shownLabel=r=>r.id?label(get(r.id)):r.reason;
 const statusList=Array.from(new Set(listing.map(shownLabel)));
 if(filter!=='전체 상태')listing=listing.filter(r=>shownLabel(r)===filter);
 const isManage=page===pages[2],bulkOnly=page===pages[1],pool=listing.filter(r=>r.id&&ready(get(r.id))).map(r=>r.id),selected=picked.filter(id=>pool.includes(id));
 const toggle=id=>setPicked(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const loadGroup=i=>{if(i==='')return;const input=i==='edges'?groupText([1,1])+'\n가명이름\t010-0000-0002\n오류예시\t123\n미조회\t010-0000-9999':groupText(GROUPS[Number(i)][1]);setText(input);search(input);};
 const resultCsv=()=>{const csv='번호,회원 여부,요청번호,상태\r\n'+listing.map((r,i)=>[i+1,currentMember(r),r.id||'',isManage?shownLabel(r):''].join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='가상-조회결과.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <div className="shell"><Sidebar page={page} onPage={goPage} open={menu} toggle={setMenu}/>{menu&&<button className="scrim" aria-label="메뉴 닫기" onClick={()=>setMenu(false)}/>}
 <main><div className="toolbar"><button className="mobilemenu" aria-label="메뉴" onClick={()=>setMenu(!menu)}>메뉴</button><span>검토용 시안 · 가상 데이터</span><b>운영자</b><button className="theme" aria-label="화면 테마 전환" onClick={()=>setDark(!dark)}>◐</button></div>
 <div className="breadcrumb"><span className="crumb-mask" aria-hidden="true"/> 플랫폼 유저 <span>›</span> <strong>{page}</strong></div><div className="titleline"><h1>{page}</h1>{isManage&&<button className="link" onClick={()=>setPopup('usage')}>체험 안내</button>}</div>
 <section className="paper inputPaper">
 {page!==pages[0]?<><div className="info notice"><i>i</i><span>가상 이름과 전화번호를 붙여넣거나 예시 CSV를 불러오세요.</span></div>
 <textarea aria-label="이름과 전화번호 목록" spellCheck="false" placeholder={'이름\t전화번호\n김서현\t010-0000-0001'} value={text} onChange={e=>edit(e.target.value)}/>
 <div className="inputTools"><div className="inline"><small>{people.length.toLocaleString()}명</small><select className="sample" aria-label="예시 시나리오" value="" onChange={e=>loadGroup(e.target.value)}><option value="" disabled>예시 시나리오</option>{GROUPS.map(([n],i)=><option value={i} key={n}>{n}</option>)}<option value="edges">중복·이름 불일치·입력 오류</option></select></div>
 <div className="buttons"><label className="upload" tabIndex={0} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.currentTarget.querySelector('input').click();}}}>CSV 파일 고르기<input hidden type="file" accept=".csv,.txt,.tsv,text/plain,text/csv" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(f)try{edit(await f.text());}catch{setMsg('파일을 읽지 못했습니다.');}}}/></label><button disabled={!text&&!rows.length} onClick={()=>edit('')}>지우기</button><button className="primary" disabled={!people.length||!!problem} onClick={()=>search()}>조회</button></div></div>{problem&&<p role="alert" className="errorText">{problem}</p>}</>:<form className="inline single" onSubmit={e=>{e.preventDefault();let found=FIXTURES.filter(f=>f.member&&!(get(f.id).done&&hasAccount(get(f.id)))&&(f.name===single.trim()||f.phone===normalizeMobilePhone(single)||f.id===single.trim()));setRows(matches(found.map(f=>({name:f.name,phone:f.phone}))));setMsg(found.length?'':'조회 결과가 없습니다.');}}><label>이름 · 전화번호 · 요청번호<input value={single} placeholder="김서현" onChange={e=>setSingle(e.target.value)}/></label><button className="primary">조회</button></form>}</section>
 <section className="paper results"><div className="resultHead"><div className="annotated-heading"><h2>{mode==='history'?'접수 이력':'조회 결과'}</h2>{isManage&&<DevelopmentNotes numbers={[1]}/>}</div><div className="buttons">
 {isManage?<><button className="link" onClick={()=>setPopup('finder')}>비회원 환자 찾기</button><button className="link" onClick={()=>{setMode(mode==='history'?'query':'history');setFilter('전체 상태');setPicked([]);}}>{mode==='history'?'조회 결과 보기':'접수 이력'}</button><button className="primary" disabled={!selected.length} onClick={()=>review(selected)}>선택 {selected.length}건 검토</button></>:bulkOnly?<button disabled={!listing.length} onClick={resultCsv}>결과 CSV 내려받기</button>:null}</div></div>
 <div className="scroll"><table className="list"><thead><tr>{isManage&&<th className="selectcell"><label><input type="checkbox" aria-label="처리 가능한 요청 전체 선택" checked={pool.length>0&&selected.length===pool.length} disabled={!pool.length} onChange={()=>setPicked(selected.length===pool.length?[]:pool)}/> 선택</label></th>}<th>{isManage?'요청번호':'번호'}</th><th>이름</th><th>{bulkOnly?'전화번호':'회원 여부'}</th><th>{isManage?'요청 유형':bulkOnly?'결과':'전화번호'}</th><th>{isManage?'사전 확인':bulkOnly?'회원ID':'요청'}</th>{isManage&&<th>상세</th>}</tr></thead><tbody>
 {listing.map((r,i)=>{const s=r.id&&get(r.id),st=shownLabel(r);return <tr key={(r.id||r.index)+'-'+i}>{isManage&&<td><input type="checkbox" aria-label={(r.id||r.index)+' 선택'} disabled={!s||!ready(s)} checked={selected.includes(r.id)} onChange={()=>toggle(r.id)}/></td>}<td className="id">{isManage?r.id||'—':i+1}</td><td>{isManage&&s?.done?(hasAccount(s)?'탈퇴한 회원':'삭제된 환자 정보'):mask(r.name||'—')}</td><td>{bulkOnly?r.phone:r.membership}</td><td>{isManage?s?TYPES[s.type]:'—':bulkOnly?currentMember(r):r.phone}</td><td>{isManage?<Badge>{st}</Badge>:bulkOnly?(s&&currentMember(r)==='회원'?'U-'+s.id.slice(-2):'—'):<button className="link" onClick={()=>showDetail(r.id)}>탈퇴·파기</button>}</td>{isManage&&<td><button className="link" aria-label={(r.id||r.index)+' 상세'} onClick={()=>s?showDetail(s.id):setMsg(st+' · 입력을 정정하거나 별도 확인하세요.')}>상세 ›</button></td>}</tr>;})}
 {!listing.length&&<tr><td colSpan={7} className="empty">{mode==='history'?'접수된 요청이 없습니다.':'조회 결과가 없습니다.'}</td></tr>}</tbody></table></div>
 <div className="resultFoot"><div>{isManage&&<select aria-label="상태 필터" value={filter} onChange={e=>{setFilter(e.target.value);setPicked([]);}}><option>전체 상태</option>{statusList.map(x=><option key={x}>{x}</option>)}</select>}<small>{listing.length}건</small></div><small>{isManage?'사전 확인을 마친 요청만 처리할 수 있습니다.':'가상 데이터 기준'}</small></div></section>
 <div role="status" aria-live="polite" className="message">{msg}</div></main>
 {detail&&<Detail key={detail} s={get(detail)} act={(a,v)=>update(detail,a,v)} onClose={()=>setDetail(null)} review={()=>review([detail])} runBatch={runBatch}/>}
 {popup==='finder'&&<Finder onClose={()=>setPopup(null)} pick={f=>{setPopup(null);setRows([{id:f.id,name:f.name,index:1,membership:'비회원',phone:'—'}]);setMode('query');setFilter('전체 상태');setPicked([]);showDetail(f.id);}}/>}
 {popup==='review'&&<Modal title={'선택 '+batch.length+'건 최종 검토'} sub="탈퇴·파기 요청" onClose={()=>setPopup(null)} footer={<><button onClick={()=>setPopup(null)}>돌아가기</button><button className="primary" disabled={!confirmed} onClick={execute}>모의 처리 실행</button></>}>
 <p>확정된 대상과 처리 범위를 확인하세요. 진행 중인 건은 실행 직전에 다시 점검합니다.</p>{batch.map(id=><div className="reviewrow" key={id}><div><strong>{mask(byId[id].name)} · {TYPES[get(id).type]}</strong><small>{id} · {get(id).includeChild?'확인된 자녀 포함':'확정된 요청 대상'}</small></div><Badge>{label(get(id))}</Badge></div>)}
 <label className="checkline consent"><input checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} type="checkbox"/>요청별 본인·대리권, 보전 여부와 처리 범위를 확인했습니다.</label></Modal>}
 {popup==='results'&&<Modal title="처리 결과" sub="요청 ID별 모의 검증" onClose={()=>setPopup(null)} footer={<button className="primary" onClick={()=>setPopup(null)}>목록으로</button>}>{batch.map(id=>{const s=get(id);return <div key={id} className="reviewrow"><div><strong>{id} · {TYPES[s.type]}</strong><small>{s.effects.length} / {actions(s).length}개 대상 검증</small></div><Badge>{label(s)}</Badge><button className="link" onClick={()=>{setPopup(null);showDetail(id);}}>상세 ›</button></div>;})}</Modal>}
 {popup==='usage'&&<Modal title="시나리오 체험" sub="우버 · 가상 데이터" onClose={()=>setPopup(null)} footer={<button onClick={()=>setPopup(null)}>닫기</button>}><p>예시를 선택하면 목록이 채워집니다. 바로 처리할 건은 체크한 뒤 검토하고, 보류한 건은 상세에서 다음 조치를 체험하세요.</p><div className="guidegrid">{GROUPS.map(([name,ids],i)=><button key={name} onClick={()=>{loadGroup(String(i));setPopup(null);}}><b>{name}</b><small>{ids.length}개 사례</small></button>)}</div><p>현재 체험 시각 {dateText(book.now)} KST. 예시 요청의 진행 상태만 이 브라우저에 저장합니다. 문자·결제·DB 작업은 모두 로컬 모의 동작입니다.</p><button onClick={()=>setPopup('reset')}>체험 기록 초기화</button></Modal>}
 {popup==='reset'&&<Modal title="가상 체험 기록을 초기화할까요?" onClose={()=>setPopup(null)} footer={<><button onClick={()=>setPopup(null)}>취소</button><button className="primary" onClick={()=>{setBook(fresh());loadGroup('0');setPopup(null);}}>초기화</button></>}><p>예시 요청과 체험 시각을 처음 상태로 되돌립니다.</p></Modal>}</div>;
}
