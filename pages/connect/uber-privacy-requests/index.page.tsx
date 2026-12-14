import React,{useState,useEffect,useRef} from 'react';
import {FIXTURES,byId,GROUPS,TYPES,start,label,ready,mask,midnight,dateText} from './model';
import {parseMembershipInput,normalizeMobilePhone,findOverusedPhoneLines,MAX_MEMBERSHIP_CHECK_COUNT} from './demoInput';
import {Detail,Badge} from './Detail';
import {Modal} from './Modal';
import {addRequests,applyRequest,demoNow,fresh,operator,restoreBook} from './requestBook';
import {History,HistoryDetail} from './History';
import {DevelopmentNotes} from './DevelopmentNotes';
import Sidebar, {pages} from './Sidebar';
const key='platform-uber-demo-scope-v1';
const previousKey=['goo','doc'].join('')+'-uber-demo-scope-v1';
function restore(){
 try {return restoreBook(JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(previousKey)));}
 catch {return fresh();}
}
// Serialize updates across same-origin sandbox tabs before moving a request into history.
function useRequestBook(){
 const [book,setView]=useState(restore);
 const latest=useRef(book);
 function change(updater){
   const commit=()=>{
     let source=latest.current;
     try{if(localStorage.getItem(key)||localStorage.getItem(previousKey))source=restore();}catch{}
     const next=updater(source);
     try{localStorage.setItem(key,JSON.stringify(next));localStorage.removeItem(previousKey);}catch{}
     latest.current=next;setView(next);
   };
   if(navigator.locks) return navigator.locks.request(key,commit);
   commit();
 }
 useEffect(()=>{
   const sync=event=>{if(event.key!==key)return;const value=restore();latest.current=value;setView(value);};
   window.addEventListener('storage',sync);
   change(current=>current);
   return ()=>window.removeEventListener('storage',sync);
 },[]);
 return [book,change];
}
const groupText=inds=>inds.map(i=>{const f=FIXTURES[i-1];return f.name+'\t'+f.phone.replace(/(\d{3})(\d{4})(\d{4})/,'$1-$2-$3');}).join('\n');
function matches(people){
 const seen=new Set();return people.map(({name,phone},i)=>{
 const norm=normalizeMobilePhone(phone),f=FIXTURES.find(x=>x.phone===norm),exact=f&&name===f.name,duplicate=exact&&seen.has(f.id);if(exact)seen.add(f.id);
 const membership=!norm||!name?'입력 오류':!f?'비회원':!exact?'이름 불일치':f.member?'회원':'비회원';
 return {id:exact&&!duplicate?f.id:null,name,index:i+1,membership,reason:duplicate?'중복 입력':membership==='비회원'?'예시 DB 조회 결과 없음':membership==='이름 불일치'?'신원 추가 확인':'입력 오류',phone:norm?'010-****-'+norm.slice(-4):'—'};
 });
}
function Finder({onClose,pick,history}){
 const [vals,set]=useState({name:'',birth:'',gender:''}),[found,setFound]=useState(null);
 const example=()=>{set({name:'송다인',birth:'190723',gender:'4'});setFound(null);};
 return <Modal title="비회원 환자 찾기" sub="태블릿 접수 · 4.1 / 4.2" onClose={onClose} footer={<button onClick={onClose}>닫기</button>}>
 <p>전화번호 없이 환자 이름·생년월일·성별 코드로 접수 후보를 찾습니다.</p><button className="link" onClick={example}>자녀 가상 사례 채우기</button>
 <form className="finder" onSubmit={e=>{e.preventDefault();setFound(FIXTURES.filter(f=>!f.member&&!history[f.id]&&f.match!=='none'&&f.name===vals.name.trim()&&vals.birth===(f.minor?'190723':'920315')&&vals.gender===(f.minor?'4':'2')));}}>
 {[['name','환자 이름'],['birth','생년월일 6자리'],['gender','성별 코드 1자리']].map(([k,t])=><label key={k}>{t}<input required value={vals[k]} onChange={e=>{set({...vals,[k]:e.target.value});setFound(null);}}/></label>)}<button className="primary">찾기</button></form>
 {found&&<div className="section">{found.length?found.map(f=><div className="actionline" key={f.id}><p>{f.gen} 태블릿 · {mask(f.name)} · {f.match==='multiple'?'후보 2건':'후보 1건'}</p><button onClick={()=>pick(f)}>접수 기록 대조</button></div>):'일치하는 환자 후보가 없습니다.'}</div>}</Modal>;
}
export default function PrivacyRequests(){
 const view=new URLSearchParams(window.location.search).get('view');
 const [book,setBook]=useRequestBook(),[text,setText]=useState(''),[rows,setRows]=useState([]),[picked,setPicked]=useState([]),[page,setPage]=useState(pages[view==='users'?0:view==='membership'?1:2]),[menu,setMenu]=useState(false),[tab,setTab]=useState('requests'),[filter,setFilter]=useState('전체 상태');
 const [detail,setDetail]=useState(null),[historyId,setHistoryId]=useState(null),[popup,setPopup]=useState(null),[batch,setBatch]=useState([]),[confirmed,setConfirmed]=useState(false),[msg,setMsg]=useState(''),[dark,setDark]=useState(false),[single,setSingle]=useState('');
 const [resultIds,setResultIds]=useState([]);
 const isManage=page===pages[2],bulkOnly=page===pages[1],inHistory=isManage&&tab==='history';
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'';},[dark]);
 useEffect(()=>{
   if(detail && book.history[detail]) {
     setDetail(null);setResultIds([detail]);setMsg('');
   }
 },[detail,book.history]);
 const get=id=>book.states[id]||start(byId[id]);
 const removedAccount=id=>['member','both'].includes(book.history[id]?.kind);
 const currentMember=r=>removedAccount(r.id)?'비회원':r.membership;
 const people=parseMembershipInput(text);
 function invalid(input){return input.length>MAX_MEMBERSHIP_CHECK_COUNT?'한 번에 1,000명까지 조회할 수 있습니다.':findOverusedPhoneLines(input).length?'같은 전화번호는 3줄까지 조회할 수 있습니다.':'';}
 const problem=invalid(people);
 const clearMessage=()=>{setMsg('');setResultIds([]);};
 function search(input=text) {
   const people=parseMembershipInput(input);
   if(invalid(people))return;
   const found=matches(people);
   setRows(found);setPicked([]);setFilter('전체 상태');clearMessage();
   if(isManage) {
     setBook(previous=>addRequests(previous,found.map(r=>r.id)));
     const notices={};
     for(const row of found) {
       const reason=row.id?(book.history[row.id]?'기처리 요청':''):row.reason;
       if(reason)notices[reason]=(notices[reason]||0)+1;
     }
     const matched=found.filter(r=>r.id&&!book.history[r.id]).length;
     setMsg(['미완료 요청 '+matched+'건 확인',...Object.entries(notices).map(([reason,count])=>reason+' '+count+'건')].join(' · '));
     setText('');setRows([]);
   }
 }
 const edit=t=>{setText(t);setRows([]);setPicked([]);clearMessage();};
 function update(id,a,v){setBook(b=>applyRequest(b,id,a,v,demoNow(b)));}
 function goPage(p){setPage(p);setTab('requests');setPicked([]);setFilter('전체 상태');clearMessage();setSingle('');
   const sample=p===pages[1]?groupText(GROUPS[0][1]):'';
   setText(sample);setRows(matches(parseMembershipInput(sample)));
 }
 function chooseTab(next){setTab(next);setDetail(null);setHistoryId(null);clearMessage();}
 const showDetail=id=>{if(book.history[id])setHistoryId(id);else {setBook(b=>addRequests(b,[id]));setDetail(id);}clearMessage();};
 const review=ids=>{const eligible=ids.filter(id=>!book.history[id]&&ready(get(id)));if(!eligible.length)return;setBatch(eligible);setConfirmed(false);setDetail(null);setPopup('review');};
 function execute(){
   if(!confirmed)return;
   setBook(b=>{const time=demoNow(b);return batch.reduce((next,id)=>applyRequest(next,id,'execute',null,time),b);});
   setPicked(ids=>ids.filter(id=>!batch.includes(id)));setPopup(null);setResultIds(batch);setMsg('');
 }
 function runBatch(){
   setBook(b=>{const t=midnight(demoNow(b));let next={...b,now:t,clockStartedAt:Date.now()};
     for(const [id,s] of Object.entries(b.states))if(s.due&&s.due<=t)next=applyRequest(next,id,'batch',null,t);
     return next;});
   setMsg('다음 날 자정의 재확인을 실행했습니다.');
 }
 const pending=Object.values(book.states);
 const history=Object.values(book.history);
 let listing=isManage?pending.map((s,i)=>({id:s.id,index:i+1,membership:byId[s.id].member?'회원':'비회원',name:byId[s.id].name})):rows;
 const shownLabel=r=>r.id?label(get(r.id)):r.reason;
 const statusList=Array.from(new Set(listing.map(shownLabel)));
 const activeFilter=statusList.includes(filter)?filter:'전체 상태';
 if(isManage&&activeFilter!=='전체 상태')listing=listing.filter(r=>shownLabel(r)===activeFilter);
 const pool=listing.filter(r=>r.id&&!book.history[r.id]&&ready(get(r.id))).map(r=>r.id),selected=picked.filter(id=>pool.includes(id));
 const toggle=id=>setPicked(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const loadGroup=i=>{if(i==='')return;const input=i==='edges'?groupText([1,1])+'\n가명이름\t010-0000-0002\n오류예시\t123\n미조회\t010-0000-9999':groupText(GROUPS[Number(i)][1]);setText(input);chooseTab('requests');search(input);};
 useEffect(()=>{
   if(resultIds.length&&isManage&&tab==='requests'&&resultIds.some(id=>book.history[id])){
     const next=document.querySelector('#panel-requests .list tbody .link') || document.getElementById('tab-requests');
     next?.focus({preventScroll:true});
   }
 },[book.history,resultIds,isManage,tab]);
 const completed=resultIds.filter(id=>book.history[id]).length;
 const feedback=resultIds.length?('처리 완료 '+completed+'건'+(resultIds.length>completed?' · 미완료 '+(resultIds.length-completed)+'건':'')+(completed?' · 처리내역에 기록했습니다.':'')):msg;
 const resultCsv=()=>{const csv='번호,회원 여부,요청번호,상태\r\n'+listing.map((r,i)=>[i+1,currentMember(r),r.id||'',isManage?shownLabel(r):''].join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='가상-조회결과.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <div className="shell"><Sidebar page={page} onPage={goPage} open={menu} toggle={setMenu}/>{menu&&<button className="scrim" aria-label="메뉴 닫기" onClick={()=>setMenu(false)}/>}
 <main><div className="toolbar"><button className="mobilemenu" aria-label="메뉴" onClick={()=>setMenu(!menu)}>메뉴</button><span>검토용 시안 · 가상 데이터</span><b>운영자 {operator}</b><button className="theme" aria-label="화면 테마 전환" onClick={()=>setDark(!dark)}>◐</button></div>
 <div className="breadcrumb"><span className="crumb-mask" aria-hidden="true"/> 플랫폼 유저 <span>›</span> <strong>{page}</strong></div><div className="titleline"><h1>{page}</h1>{isManage&&<button className="link" onClick={()=>setPopup('usage')}>체험 안내</button>}</div>
 {isManage&&<div className="request-tabs" role="tablist" aria-label="탈퇴·파기 업무">{[['requests','요청',pending.length],['history','처리내역',history.length]].map(([value,title,count])=>
   <button type="button" role="tab" key={value} id={'tab-'+value} aria-selected={tab===value} aria-controls={'panel-'+value} tabIndex={tab===value?0:-1}
     onKeyDown={e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'requests':e.key==='End'?'history':value==='requests'?'history':'requests';chooseTab(next);document.getElementById('tab-'+next)?.focus();}}}
     onClick={()=>chooseTab(value)}>{title}<span className="tab-count">{count}</span></button>)}</div>}
 {inHistory?<div role="tabpanel" id="panel-history" aria-labelledby="tab-history"><History records={history} onOpen={setHistoryId}/></div>:
 <div role={isManage?'tabpanel':undefined} id={isManage?'panel-requests':undefined} aria-labelledby={isManage?'tab-requests':undefined}>
 <section className="paper inputPaper">
 {page!==pages[0]?<><div className="info notice"><i>i</i><span>가상 이름과 전화번호를 붙여넣거나 예시 CSV를 불러오세요.</span></div>
 <textarea aria-label="이름과 전화번호 목록" spellCheck="false" placeholder={'이름\t전화번호\n김서현\t010-0000-0001'} value={text} onChange={e=>edit(e.target.value)}/>
 <div className="inputTools"><div className="inline"><small>{people.length.toLocaleString()}명</small><select className="sample" aria-label="예시 시나리오" value="" onChange={e=>loadGroup(e.target.value)}><option value="" disabled>예시 시나리오</option>{GROUPS.map(([n],i)=><option value={i} key={n}>{n}</option>)}<option value="edges">중복·이름 불일치·입력 오류</option></select></div>
 <div className="buttons"><label className="upload" tabIndex={0} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.currentTarget.querySelector('input').click();}}}>CSV 파일 고르기<input hidden type="file" accept=".csv,.txt,.tsv,text/plain,text/csv" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(f)try{edit(await f.text());}catch{setMsg('파일을 읽지 못했습니다.');}}}/></label><button disabled={!text&&!rows.length} onClick={()=>edit('')}>지우기</button><button className="primary" disabled={!people.length||!!problem} onClick={()=>search()}>조회</button></div></div>{problem&&<p role="alert" className="errorText">{problem}</p>}</>:<form className="inline single" onSubmit={e=>{e.preventDefault();let found=FIXTURES.filter(f=>f.member&&!removedAccount(f.id)&&(f.name===single.trim()||f.phone===normalizeMobilePhone(single)||f.id===single.trim()));setRows(matches(found.map(f=>({name:f.name,phone:f.phone}))));setMsg(found.length?'':'조회 결과가 없습니다.');}}><label>이름 · 전화번호 · 요청번호<input value={single} placeholder="김서현" onChange={e=>setSingle(e.target.value)}/></label><button className="primary">조회</button></form>}</section>
 <div role="status" aria-live="polite" className="message">{feedback}</div>
 <section className="paper results"><div className="resultHead"><div className="annotated-heading"><h2>{isManage?'미완료 요청':'조회 결과'}</h2>{isManage&&<DevelopmentNotes numbers={[1]}/>}</div><div className="buttons">
 {isManage?<><button className="link" onClick={()=>setPopup('finder')}>비회원 환자 찾기</button><button className="primary" disabled={!selected.length} onClick={()=>review(selected)}>선택 {selected.length}건 검토</button></>:bulkOnly?<button disabled={!listing.length} onClick={resultCsv}>결과 CSV 내려받기</button>:null}</div></div>
 <div className="scroll"><table className="list"><thead><tr>{isManage&&<th className="selectcell"><label><input type="checkbox" aria-label="처리 가능한 요청 전체 선택" checked={pool.length>0&&selected.length===pool.length} disabled={!pool.length} onChange={()=>setPicked(selected.length===pool.length?[]:pool)}/> 선택</label></th>}<th>{isManage?'요청번호':'번호'}</th><th>이름</th><th>{bulkOnly?'전화번호':'회원 여부'}</th><th>{isManage?'요청 유형':bulkOnly?'결과':'전화번호'}</th><th>{isManage?'사전 확인':bulkOnly?'회원ID':'요청'}</th>{isManage&&<th>상세</th>}</tr></thead><tbody>
 {listing.map((r,i)=>{const s=r.id&&get(r.id),st=shownLabel(r);return <tr key={(r.id||r.index)+'-'+i}>{isManage&&<td><input type="checkbox" aria-label={(r.id||r.index)+' 선택'} disabled={!s||!ready(s)} checked={selected.includes(r.id)} onChange={()=>toggle(r.id)}/></td>}<td className="id">{isManage?r.id||'—':i+1}</td><td>{mask(r.name||'—')}</td><td>{bulkOnly?r.phone:r.membership}</td><td>{isManage?s?TYPES[s.type]:'—':bulkOnly?currentMember(r):r.phone}</td><td>{isManage?<Badge>{st}</Badge>:bulkOnly?(s&&currentMember(r)==='회원'?'U-'+s.id.slice(-2):'—'):<button className="link" onClick={()=>showDetail(r.id)}>탈퇴·파기</button>}</td>{isManage&&<td><button className="link" aria-label={(r.id||r.index)+' 상세'} onClick={()=>s?showDetail(s.id):setMsg(st+' · 입력을 정정하거나 별도 확인하세요.')}>상세 ›</button></td>}</tr>;})}
 {!listing.length&&<tr><td colSpan={7} className="empty">{isManage?'미완료 요청이 없습니다.':'조회 결과가 없습니다.'}</td></tr>}</tbody></table></div>
 <div className="resultFoot"><div>{isManage&&<select aria-label="상태 필터" value={activeFilter} onChange={e=>{setFilter(e.target.value);setPicked([]);}}><option>전체 상태</option>{statusList.map(x=><option key={x}>{x}</option>)}</select>}<small>{listing.length}건</small></div><small>{isManage?'사전 확인을 마친 요청만 처리할 수 있습니다.':'가상 데이터 기준'}</small></div></section>
 </div>}</main>
 {historyId&&book.history[historyId]&&<HistoryDetail record={book.history[historyId]} onClose={()=>setHistoryId(null)} onAction={action=>update(historyId,action)}/>}
 {detail&&!book.history[detail]&&<Detail key={detail} s={get(detail)} act={(a,v)=>update(detail,a,v)} onClose={()=>setDetail(null)} review={()=>review([detail])} runBatch={runBatch}/>}
 {popup==='finder'&&<Finder history={book.history} onClose={()=>setPopup(null)} pick={f=>{setPopup(null);setFilter('전체 상태');showDetail(f.id);}}/>}
 {popup==='review'&&<Modal title={'선택 '+batch.length+'건 최종 검토'} sub="탈퇴·파기 요청" onClose={()=>setPopup(null)} footer={<><button onClick={()=>setPopup(null)}>돌아가기</button><button className="primary" disabled={!confirmed} onClick={execute}>모의 처리 실행</button></>}>
 <p>확정된 대상과 처리 범위를 확인하세요. 진행 중인 건은 실행 직전에 다시 점검합니다.</p>{batch.map(id=><div className="reviewrow" key={id}><div><strong>{mask(byId[id].name)} · {TYPES[get(id).type]}</strong><small>{id} · {get(id).includeChild?'확인된 자녀 포함':'확정된 요청 대상'}</small></div><Badge>{label(get(id))}</Badge></div>)}
 <label className="checkline consent"><input checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} type="checkbox"/>요청별 본인·대리권, 보전 여부와 처리 범위를 확인했습니다.</label></Modal>}
 {popup==='usage'&&<Modal title="시나리오 체험" sub="우버 · 가상 데이터" onClose={()=>setPopup(null)} footer={<button onClick={()=>setPopup(null)}>닫기</button>}><p>예시를 선택하면 미완료 건이 요청 목록에 추가됩니다. 완료한 요청은 처리내역에서 확인하세요. 바로 처리할 건은 체크한 뒤 검토하고, 보류한 건은 상세에서 다음 조치를 체험하세요.</p><div className="guidegrid">{GROUPS.map(([name,ids],i)=><button key={name} onClick={()=>{loadGroup(String(i));setPopup(null);}}><b>{name}</b><small>{ids.length}개 사례</small></button>)}</div><p>현재 체험 시각 {dateText(demoNow(book))} KST. 예시 요청과 처리내역은 이 브라우저에 저장됩니다. 문자·결제·DB 작업은 모두 로컬 모의 동작입니다.</p><button onClick={()=>setPopup('reset')}>체험 기록 초기화</button></Modal>}
 {popup==='reset'&&<Modal title="가상 체험 기록을 초기화할까요?" onClose={()=>setPopup(null)} footer={<><button onClick={()=>setPopup(null)}>취소</button><button className="primary" onClick={()=>{setBook(fresh);goPage(pages[2]);setPopup(null);}}>초기화</button></>}><p>예시 요청과 체험 시각을 처음 상태로 되돌립니다.</p></Modal>}</div>;
}
