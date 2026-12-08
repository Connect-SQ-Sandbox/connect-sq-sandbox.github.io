import {Modal} from './Modal';
import {methods, tableLabels, workTypes} from './requestBook';

const stamp = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
});
function when(time) { return time == null ? '미기록' : stamp.format(time); }
function noticeLabel(r) {
  if (r.notified) return '발송 기록 있음';
  return r.legacyNotice ? '발송 여부 미확인' : '발송 기록 없음';
}
export function History({records,onOpen}) {
  const sorted = [...records].reverse().sort((a,b)=>(b.completedAt ?? 0)-(a.completedAt ?? 0));
  return <section className="paper results" aria-label="완료된 처리내역">
    <div className="resultHead"><h2>처리내역</h2><small>체험 완료 시각 · KST</small></div>
    <div className="scroll"><table className="list history-list"><thead><tr>
      <th>우버 요청 ID</th><th>처리 유형</th><th>처리 담당자</th><th>처리 완료 시각</th><th>완료 알림</th>
    </tr></thead><tbody>{sorted.map(r=><tr key={r.id} onClick={()=>onOpen(r.id)}>
      <td><button className="link id" aria-label={r.id+' 처리내역 상세'} onClick={e=>{e.stopPropagation();onOpen(r.id);}}>{r.id}</button></td>
      <td>{workTypes[r.kind]}</td><td>{r.operator || '미기록'}</td><td className="id">{when(r.completedAt)}</td>
      <td>{noticeLabel(r)}</td>
    </tr>)}{!sorted.length&&<tr><td className="empty" colSpan={5}>처리가 완료된 요청이 없습니다.</td></tr>}</tbody></table></div>
  </section>;
}
function TableCounts({counts}) {
  return <section className="section"><div className="annotated-heading"><h3>테이블별 처리 행 수</h3><span className="badge amber">개발자 확인 필요</span></div>
    <p>가상 테이블 기준 예시입니다. 개발 시 실제 테이블별 삭제·치환 행 수를 어떤 방식으로 집계할지 확인해야 합니다.</p>
    {counts ? <div className="scroll"><table className="tiny affected"><thead><tr><th>가상 테이블</th><th>삭제한 행</th><th>개인정보를 치환한 행</th></tr></thead>
      <tbody>{Object.entries(tableLabels).filter(([key])=>counts[key]).map(([key,name])=><tr key={key}>
        <td>{name}</td><td>{counts[key].deleted}행</td><td>{counts[key].updated}행</td>
      </tr>)}</tbody></table></div> : <div className="count-empty">미집계 · 이 요청에는 테이블별 처리 행 수 기록이 없습니다.</div>}
  </section>;
}
export function HistoryDetail({record:r,onClose,onAction}) {
  return <Modal title="처리내역 상세" sub={'우버 요청 ID · '+r.id} onClose={onClose}
    footer={<button onClick={onClose}>닫기</button>}>
    <dl className="receipt-meta">
      <dt>처리 유형</dt><dd>{workTypes[r.kind]}</dd>
      <dt>처리 담당자</dt><dd>{r.operator || '미기록'}</dd>
      <dt>완료 시각 (KST)</dt><dd>{when(r.completedAt)}</dd>
      <dt>실행 방식</dt><dd>{methods[r.method] || '미기록'}</dd>
    </dl>
    <section className="section"><h3>완료 알림</h3>
      <div className="actionline"><b>{noticeLabel(r)}</b>
        {!r.notified&&<button onClick={()=>onAction('notice')}>수동 발송 완료 기록</button>}</div>
      {r.legacyNotice&&!r.notified&&<p>기존 수동 안내 이력에는 알림 발송 여부가 기록되지 않았습니다.</p>}
      {r.notified&&<dl className="receipt-meta"><dt>발송 기록 시각 (KST)</dt><dd>{when(r.noticeAt)}</dd><dt>기록 담당자</dt><dd>{r.noticeBy || '미기록'}</dd></dl>}
    </section>
    <TableCounts counts={r.counts}/>
    {r.deviceAck!==null&&<section className="section"><h3>앱·외부 서비스 연결 해제</h3>
      <div className="buttons">{[['deviceAck','오프라인 앱 재실행 체험','기기 정리 완료'],['vendorAck','외부 업체 결과 수신 체험','업체 결과 확인 완료']].map(([key,pending,done])=>
        <button key={key} disabled={r[key]} onClick={()=>onAction(key)}>{r[key]?done:pending}</button>)}</div></section>}
  </Modal>;
}
