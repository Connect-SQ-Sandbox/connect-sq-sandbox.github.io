import {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {actions, byId, hasAccount, hasPatient, mask} from './model';
import {Modal} from './Modal';

const notes = {
  1: '대량 조회와 대상 확인',
  2: '항목별 처리 기준',
  3: '병원·약국에서 보이는 이력',
  4: '진행 건 보류와 처리 재개',
  5: '앱·외부 서비스 연결 해제'
};

function HistoryPreview({request}) {
  const person = byId[request.id];
  const rows = [];
  const accountLabel = hasAccount(request) ? '탈퇴한 회원' : '삭제된 환자 정보';
  if (person.member) {
    rows.push(['모바일 접수·예약', request.effects.includes('mobile') || request.effects.includes('receipt'), accountLabel]);
  }
  if (hasPatient(request)) {
    rows.push([(person.gen || '4.2') + ' 태블릿 접수', request.effects.includes('receipt'), '삭제된 환자 정보']);
  }
  if (person.rx) rows.push(['약국 업무 이력', request.done, accountLabel]);

  return <>
    <p>기존 병원·약국 이력에서 환자 연결과 개인정보를 정리하고 진료실·상태·시각은 유지합니다. 현재 상태와 처리 후 표시를 비교할 수 있습니다.</p>
    <div className="scroll"><table className="tiny">
      <thead><tr><th>이력</th><th>현재 이름·연락처</th><th>처리 후 이름·연락처</th><th>진료실</th></tr></thead>
      <tbody>{rows.map(([venue, erased, nameAfter]) => <tr key={venue}>
        <td>{venue}</td><td>{erased ? nameAfter : mask(person.name)}<br/>{erased ? '-' : '010-****-' + person.phone.slice(-4)}</td>
        <td>{nameAfter}<br/>-</td>
        <td>{venue === '약국 업무 이력' ? '해당 없음' : '제1진료실'}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

function NoteContent({number, request}) {
  switch (number) {
    case 1:
      return <ul className="dev-notes-list">
        <li>이름·전화번호로 회원 후보를 조회합니다. 본인·대리권, 요청 범위, 보전 여부와 진행 건을 확인한 요청만 일괄 처리에 포함합니다.</li>
        <li>비회원은 환자 정보 파기만 가능합니다. 이름·생년월일·성별 코드에 병원·접수 시각을 대조해 환자를 확정합니다.</li>
        <li>후보가 여러 명이거나 대리권이 확인되지 않은 자녀는 개별 확인으로 보냅니다.</li>
      </ul>;
    case 2:
      return <>
        <p>이 요청의 범위와 확인된 환자에 적용하는 작업입니다. 승인된 보존분은 운영본과 구분하고, 처리 결과를 검증한 뒤 완료로 표시합니다.</p>
        <div className="scroll"><table className="tiny">
          <thead><tr><th>업무 항목</th><th>처리 기준</th></tr></thead>
          <tbody>{actions(request).map(([id, title, description]) =>
            <tr key={id}><td>{title}</td><td>{description}</td></tr>)}</tbody>
        </table></div>
      </>;
    case 3: return <HistoryPreview request={request}/>;
    case 4:
      return <ul className="dev-notes-list">
        <li>대면 접수·예약은 실제 취소·종료와 정산을 확인합니다. 4.2 자동 종료 플래그만 수신한 건은 대기를 유지합니다.</li>
        <li>비대면 진료 시작 전에는 취소 조건을 확인합니다. 진료 중이거나 금액 미입력이면 청구를 기다리고, 금액이 정해지면 고객이 결제합니다. 결제에 필요한 회원과 해당 환자·자녀의 연결을 유지합니다.</li>
        <li>미전달 처방은 고객이 수령 또는 포기를 선택합니다. 이미 전달한 처방은 약국 처리·환불 종료를 확인합니다.</li>
        <li>{request.flow === 'linked'
          ? '대기 사유가 모두 해소되면 다음 날 00:00 KST에 새 진행 건·환불·보전 여부를 다시 확인합니다. 자정 배치 체험 버튼은 이 예약 시각을 앞당겨 보는 시안 전용 조작입니다.'
          : '기존 수동 요청은 대기 사유가 해소되면 운영자가 다시 검토하고 처리합니다.'}</li>
      </ul>;
    case 5:
      return <ul className="dev-notes-list">
        <li>회원 탈퇴 확정 시 대상 계정의 전체 기기 세션·서버 예약 발송과 푸시·분석 서비스 연결을 해제합니다.</li>
        <li>기기에 예약된 알림은 앱에서 정리합니다. 오프라인 기기는 다음 앱 실행 시 탈퇴 상태를 확인하고 반영합니다.</li>
        <li>외부 서비스의 삭제 결과는 요청 단위로 확인합니다. 시안의 앱 재실행·업체 결과 수신 버튼으로 두 회신을 각각 체험할 수 있습니다.</li>
      </ul>;
  }
}

export function DevelopmentNotes({numbers, request}) {
  const [active, setActive] = useState(null);
  const trigger = useRef(null);
  useLayoutEffect(() => {
    if (active === null && trigger.current?.isConnected) {
      trigger.current.focus({preventScroll:true});
      trigger.current = null;
    }
  }, [active]);

  return <>
    <span className="dev-notes" role="group" aria-label="개발 참고">
      <span className="dev-notes-label">개발 참고</span>
      {numbers.map(number => <button type="button" key={number} className="dev-note-trigger"
        aria-label={'개발 참고 ' + number + ' · ' + notes[number]} title={notes[number]}
        aria-haspopup="dialog" onClick={event => {trigger.current = event.currentTarget;setActive(number);}}>
        <span className="dev-note-dot">{number}</span>
      </button>)}
    </span>
    {active !== null && createPortal(
      <Modal title={notes[active]} sub={'개발 참고 ' + active + ' · 시안 전용' + (request ? ' · ' + request.id : '')}
        onClose={() => setActive(null)} footer={<button type="button" onClick={() => setActive(null)}>닫기</button>}>
        <NoteContent number={active} request={request}/>
      </Modal>, document.body)}
  </>;
}
