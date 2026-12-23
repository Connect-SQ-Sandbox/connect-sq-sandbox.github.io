import React, { useEffect, useRef, useState } from 'react';
import { FiCalendar, FiChevronDown, FiChevronLeft, FiChevronRight, FiDownload, FiInfo, FiLock, FiMenu, FiSearch, FiX } from 'react-icons/fi';
import {
  ACTIVE_MONTH, LAST_MONTH, DEMO_DATE, initialPayments, statuses,
  amount, canCharge, downloadStatement, entriesForMonth, fee, feeVat,
  isApproved, monthLabel, payout, rates, summaryForMonth, won,
} from './model';
import type { Payment, PaymentStatus } from './model';

type View = 'payments' | 'settlement' | 'settings' | 'appointments' | 'items';
type DialogState =
  | { type: 'verify'; next: () => void }
  | { type: 'detail' | 'cancel' | 'charge' | 'onsite'; id: string }
  | { type: 'terms' | 'account' };

const pageNames: Record<View, string> = {
  payments: '결제 내역', settlement: '정산 내역', settings: '결제·정산 설정',
  appointments: '예약 신청 내역', items: '진료항목',
};
const monthOptions = [ACTIVE_MONTH, LAST_MONTH];
const statusTone: Record<PaymentStatus, string> = {
  '미청구': 'orange', '결제 확인 중': 'blue', '결제 완료': 'green',
  '미수납': 'red', '청구 취소': 'grey', '결제 종료': 'grey',
  '현장 결제': 'grey', '환불 확인 중': 'blue', '환불 완료': 'grey',
};

function Status({ children, tone = 'grey' }: { children: React.ReactNode; tone?: string }) {
  return <span className={`ps-status ps-status--${tone}`}>{children}</span>;
}

function TitleBar({ onMenu }: { onMenu: () => void }) {
  return <div className="cn-titlebar">
    <div className="cn-ci">
      <button className="ps-mobile-menu" aria-label="메뉴 열기" onClick={onMenu}><FiMenu /></button>
      <span className="cn-ci-mark" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="7" fill="#0073FA" /><circle cx="10.2" cy="3.8" r="2.4" fill="#41D293" /></svg></span>
      <span className="cn-ci-name">굿닥 커넥트 4.2.0</span>
    </div>
    <div className="cn-winctrls" aria-hidden="true">{['─', '▢', '×'].map(control => <span key={control} className="cn-winbtn">{control}</span>)}</div>
  </div>;
}

function MenuItem({ label, sub, beta, expanded, selected, onClick }: {
  label: string; sub?: boolean; beta?: boolean; expanded?: boolean; selected?: boolean; onClick?: () => void;
}) {
  return <button className={`cn-nav-item${sub ? ' sub' : ''}${selected ? ' active' : ''}`}
    type="button" aria-current={selected ? 'page' : undefined} aria-expanded={expanded}
    onClick={onClick} disabled={!onClick}>
    <span className="cn-nav-label-wrap"><span className="cn-nav-label">{label}</span>{beta && <span className="cn-beta">beta</span>}</span>
    {expanded !== undefined && <span className="cn-chevron">{expanded ? <FiChevronDown /> : <FiChevronRight />}</span>}
  </button>;
}

function SideNav({ view, go, planned, open }: { view: View; go: (view: View) => void; planned: boolean; open: boolean }) {
  const [reservationExpanded, setReservationExpanded] = useState(true);
  const [paymentExpanded, setPaymentExpanded] = useState(true);
  const link = (page: View) => <MenuItem key={page} label={pageNames[page]} sub selected={view === page} onClick={() => go(page)} />;

  return <nav className={`cn-nav${open ? ' ps-nav-open' : ''}`} aria-label="커넥트 메뉴">
    <div className="cn-nav-scroll">
      <div className="cn-nav-group">
        <div className="cn-nav-header">서비스 운영</div>
        <MenuItem label="차트 접수·예약" expanded={false} />
        <MenuItem label="진료 예약" beta expanded={reservationExpanded} onClick={() => setReservationExpanded(!reservationExpanded)} />
        {reservationExpanded && <>{link('appointments')}{link('items')}<MenuItem label="진료 예약 설정" sub /></>}
        {planned && <>
          <MenuItem label="결제·정산" expanded={paymentExpanded} onClick={() => setPaymentExpanded(!paymentExpanded)} />
          {paymentExpanded && (['payments', 'settlement', 'settings'] as const).map(link)}
        </>}
        <MenuItem label="병원 약관" expanded={false} />
        <MenuItem label="장치 및 프로그램 관리" />
      </div>
      <div className="cn-nav-divider"><span /></div>
      <div className="cn-nav-group">
        <div className="cn-nav-header">병원 홍보</div>
        <MenuItem label="병원 검색 정보" expanded={false} />
        <MenuItem label="병원 소식 알림" expanded={false} />
      </div>
      <div className="cn-nav-divider"><span /></div>
      <div className="cn-nav-group">
        <div className="cn-nav-header">외부 플랫폼 연동</div>
        <MenuItem label="카카오톡 예약하기" expanded={false} />
        <MenuItem label="연동 설정" />
      </div>
    </div>
    <div className="cn-nav-footer"><MenuItem label="고객센터" /><MenuItem label="환경 설정" /></div>
  </nav>;
}

function Header({ view, description }: { view: View; description: string }) {
  return <header className="cn-header ps-header">
    <h1 className="cn-header-title">{pageNames[view]}</h1>
    <p className="cn-header-desc">{description}</p>
  </header>;
}

function MonthSelect({ month, setMonth }: { month: string; setMonth: (month: string) => void }) {
  return <label className="ps-field-icon"><FiCalendar aria-hidden="true" />
    <select aria-label="조회 월" value={month} onChange={event => setMonth(event.target.value)}>
      {monthOptions.map(option => <option key={option} value={option}>{monthLabel(option)}</option>)}
    </select>
  </label>;
}

function PaymentList({ payments, open }: { payments: Payment[]; open: (payment: Payment) => void }) {
  const [month, setMonth] = useState(ACTIVE_MONTH);
  const [status, setStatus] = useState<PaymentStatus | ''>('');
  const [query, setQuery] = useState('');
  const matches = payments.filter(payment =>
    payment.day.startsWith(month) && (!status || payment.status === status)
    && `${payment.name.replace('*', '')} ${payment.name} ${payment.id} ${payment.item}`.includes(query.trim()),
  );

  return <>
    <Header view="payments" description="진료항목별 앱 결제 상태와 정산 예정액을 확인합니다." />
    <div className="ps-content">
      <div className="ps-tools">
        <MonthSelect month={month} setMonth={setMonth} />
        <select aria-label="결제 상태" value={status} onChange={event => setStatus(event.target.value as PaymentStatus | '')}>
          <option value="">전체 상태</option>{statuses.map(option => <option key={option}>{option}</option>)}
        </select>
        <label className="ps-field-icon ps-search"><FiSearch aria-hidden="true" />
          <input aria-label="환자명·예약번호·진료항목 검색" placeholder="환자명, 예약번호, 진료항목" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <button className="ps-button" aria-pressed={status === '미청구'} onClick={() => setStatus(status === '미청구' ? '' : '미청구')}>미청구만 보기</button>
      </div>
      <div className="ps-table-label">전체 <strong>{matches.length}</strong>건</div>
      <div className="ps-table-wrap" tabIndex={0} aria-label="결제 내역 표">
        <table className="ps-table">
          <thead><tr><th>진료일 / 예약번호</th><th>환자 / 진료항목</th><th className="ps-number">진료비</th><th className="ps-number">쿠폰 <small>굿닥 부담</small></th><th className="ps-number">환자 결제액</th><th>결제 상태</th><th className="ps-number">정산 예정액</th><th><span className="ps-sr">상세</span></th></tr></thead>
          <tbody>{matches.map(payment => <tr key={payment.id}>
            <td>{payment.day}<small>{payment.id}</small></td><td>{payment.name}<small>{payment.item}</small></td>
            <td className="ps-number">{won(payment.total)}<small>{payment.taxable ? '부가세 포함' : '면세'}</small></td>
            <td className="ps-number">{isApproved(payment) ? won(payment.coupon) : '–'}</td>
            <td className="ps-number">{isApproved(payment) || payment.status === '결제 완료' ? won(amount(payment)) : '–'}</td>
            <td><Status tone={statusTone[payment.status]}>{payment.status}</Status></td>
            <td className="ps-number">{isApproved(payment) && payment.status === '결제 완료' ? <strong>{won(payout(payment))}</strong> : '–'}</td>
            <td><button className="ps-button ps-button--small" aria-label={`${payment.id} 결제 상세`} onClick={() => open(payment)}>상세</button></td>
          </tr>)}
            {!matches.length && <tr><td colSpan={8} className="ps-empty">조건에 맞는 결제 내역이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  </>;
}

function Settlements({ payments, open }: { payments: Payment[]; open: (payment: Payment) => void }) {
  const [month, setMonth] = useState(ACTIVE_MONTH);
  const rows = entriesForMonth(payments, month);
  const sums = summaryForMonth(rows);
  const paid = month === LAST_MONTH;
  const metrics = [
    { title: '총 진료비', value: sums.total, footer: `환자 결제 ${won(sums.patient)} + 쿠폰 ${won(sums.coupon)}` },
    { title: '수수료', value: -sums.fees, footer: '수수료 부가세 포함' },
    { title: '취소·상계', value: sums.adjustment, footer: '환불에 따른 정산 차감' },
    { title: paid ? '지급액' : '지급 예정액', value: sums.net, footer: paid ? '지급 완료' : '월 마감 전', primary: true },
  ];
  return <>
    <Header view="settlement" description="월별 지급액과 진료 건별 정산 내역을 확인합니다." />
    <div className="ps-content">
      <div className="ps-tools ps-tools--between">
        <div className="ps-tools">
          <MonthSelect month={month} setMonth={setMonth} />
          <Status tone={paid ? 'green' : 'blue'}>{paid ? '지급 완료' : '정산 예정'}</Status>
          <span className="ps-muted">{paid ? '지급일 2027.07.20' : '지급 예정일 2027.08.20'}</span>
        </div>
        <button className="ps-button" onClick={() => downloadStatement(month, rows)}><FiDownload aria-hidden="true" />엑셀용 CSV</button>
      </div>
      <div className="ps-metrics">
        {metrics.map(metric => <div key={metric.title} className={`ps-metric${metric.primary ? ' ps-metric--primary' : ''}`}>
          <span>{metric.title}</span><strong>{won(metric.value)}</strong><small>{metric.footer}</small>
        </div>)}
      </div>
      <div className="ps-info"><FiInfo aria-hidden="true" /><span>쿠폰 할인액은 굿닥이 부담합니다. 지급 후 취소한 건은 다음 정산에서 차감됩니다.</span></div>
      <div className="ps-table-label">건별 정산 내역 <strong>{rows.length}</strong>건</div>
      <div className="ps-table-wrap" tabIndex={0} aria-label="건별 정산 표">
        <table className="ps-table">
          <thead><tr><th>반영일 / 예약번호</th><th>환자 / 진료항목</th><th className="ps-number">진료비</th><th className="ps-number">쿠폰</th><th className="ps-number">환자 결제액</th><th className="ps-number">수수료</th><th className="ps-number">정산액</th><th>구분</th></tr></thead>
          <tbody>{rows.map(({ payment, day, sign }) => <tr key={`${payment.id}-${sign}`}>
            <td>{day}<small>{payment.id}</small></td>
            <td><button className="ps-text-button" onClick={() => open(payment)}>{payment.name} 상세</button><small>{payment.item}</small></td>
            <td className="ps-number">{won(sign * payment.total)}</td><td className="ps-number">{won(sign * payment.coupon)}</td>
            <td className="ps-number">{won(sign * amount(payment))}</td>
            <td className="ps-number">{won(sign * (fee(payment) + feeVat(payment)))}</td>
            <td className={`ps-number${sign < 0 ? ' ps-negative' : ''}`}><strong>{won(sign * payout(payment))}</strong></td>
            <td><Status tone={sign === 1 ? 'blue' : 'red'}>{sign === 1 ? '결제' : '취소 차감'}</Status></td>
          </tr>)}
            {!rows.length && <tr><td colSpan={8} className="ps-empty">정산 내역이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  </>;
}

function Settings({ enabled, setEnabled, go, open, requested }: {
  enabled: boolean; setEnabled: (value: boolean) => void; go: (view: View) => void;
  open: (dialog: DialogState) => void; requested: boolean;
}) {
  return <>
    <Header view="settings" description="병원의 앱 결제 이용 상태와 정산 정보를 관리합니다." />
    <div className="ps-content ps-settings">
      <section className="ps-panel">
        <h2>앱 결제 이용</h2>
        <div className="ps-settings-row"><div><strong>이용 상태</strong><p>진료 후 병원이 청구하면 환자 앱으로 결제합니다.</p></div><Status tone={enabled ? 'green' : 'blue'}>{enabled ? '사용 중' : '이용 가능'}</Status></div>
        <div className="ps-settings-row"><div><strong>앱 결제 받기</strong><p>끄기 전에 접수한 앱 결제 예약은 계속 청구할 수 있습니다.</p></div>
          <button className="ps-switch" role="switch" aria-label="앱 결제 받기" aria-checked={enabled} onClick={() => setEnabled(!enabled)}><span /></button>
        </div>
        <div className="ps-settings-row"><div><strong>진료항목별 결제 설정</strong><p>비급여 구분, 과세 여부, 부가세 표시를 관리합니다.</p></div><button className="ps-button" onClick={() => go('items')}>진료항목</button></div>
      </section>
      <section className="ps-panel">
        <h2>정산 정보</h2>
        <div className="ps-settings-row"><div><strong>정산 계좌</strong><p>예시은행 · •••• 1234</p></div>
          <button className="ps-button" disabled={requested} onClick={() => open({ type: 'account' })}>{requested ? '변경 요청 완료' : '계좌 변경 요청'}</button>
        </div>
        <div className="ps-settings-row"><div><strong>결제수단별 수수료</strong><p>카카오페이 {rates.카카오페이}% · 카드 {rates.카드}%</p></div><span className="ps-muted">시안 예시 요율 · 부가세 별도</span></div>
        <div className="ps-settings-row"><div><strong>앱 결제·정산 약관</strong><p>동의 완료</p></div><button className="ps-button" onClick={() => open({ type: 'terms' })}>동의 내역</button></div>
      </section>
    </div>
  </>;
}

function Appointments({ payments, planned, open }: { payments: Payment[]; planned: boolean; open: (payment: Payment) => void }) {
  return <>
    <Header view="appointments" description="등록한 진료항목으로 예약 받은 내역을 관리합니다." />
    <div className="ps-content">
      <div className="ps-table-label">예약 신청 내역</div>
      <div className="ps-table-wrap" tabIndex={0} aria-label="예약 신청 목록">
        <table className="ps-table ps-appointment-table">
          <thead><tr><th>예약일</th><th>예약번호</th><th>환자명</th><th>진료항목</th><th>예약 상태</th>{planned && <><th>결제 상태</th><th>처리</th></>}</tr></thead>
          <tbody>{payments.filter(payment => payment.day.startsWith(ACTIVE_MONTH)).slice(0, 5).map(payment => <tr key={payment.id}>
            <td>{payment.day}</td><td>{payment.id}</td><td>{payment.name}</td><td>{payment.item}</td><td><Status>{payment.status === '미청구' ? '예약 확정' : '진료 완료'}</Status></td>
            {planned && <><td><Status tone={statusTone[payment.status]}>{payment.status}</Status></td>
              <td><button className={`ps-button ps-button--small${canCharge(payment) ? ' ps-button--primary' : ''}`} onClick={() => open(payment)}>{canCharge(payment) ? '청구' : '상세'}</button></td></>}
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  </>;
}

type ItemSettings = { cover: string; tax: string; vat: string; enabled: boolean };

function Items({ planned, hospitalEnabled, settings, setSettings }: {
  planned: boolean; hospitalEnabled: boolean; settings: ItemSettings; setSettings: (value: ItemSettings) => void;
}) {
  const { cover, tax, vat, enabled } = settings;
  const available = hospitalEnabled && cover === '비급여' && tax !== '확인 필요';
  const update = (changes: Partial<ItemSettings>) => {
    const next = { ...settings, ...changes };
    if (next.cover !== '비급여' || next.tax === '확인 필요') next.enabled = false;
    setSettings(next);
  };
  const total = tax === '과세' && vat === '별도' ? 110000 : 100000;
  return <>
    <Header view="items" description="예약에 노출할 진료항목과 가격 옵션을 관리합니다." />
    <div className="ps-content ps-settings">
      <section className="ps-panel">
        <h2>치아미백</h2>
        <div className="ps-settings-row"><strong>가격 옵션</strong><span>1회 · 고정가 100,000원</span></div>
      </section>
      {planned && <section className="ps-panel">
        <h2>앱 결제 설정</h2>
        <div className="ps-settings-row"><label htmlFor="ps-cover">보험 구분</label><select id="ps-cover" value={cover} onChange={event => update({ cover: event.target.value })}><option>비급여</option><option>급여·국가지원</option><option>혼합</option></select></div>
        <div className="ps-settings-row"><label htmlFor="ps-tax">과세 구분</label><select id="ps-tax" value={tax} onChange={event => update({ tax: event.target.value })}><option>과세</option><option>면세</option><option>확인 필요</option></select></div>
        {tax === '과세' && <div className="ps-settings-row"><label htmlFor="ps-vat">진료비 부가세</label><select id="ps-vat" value={vat} onChange={event => update({ vat: event.target.value })}><option>포함</option><option>별도</option></select></div>}
        <div className="ps-settings-row"><div><strong>이 항목 앱 결제 받기</strong><p>병원 앱 결제가 켜져 있고 비급여·과세 구분을 확정한 항목에 적용됩니다.</p></div>
          <button className="ps-switch" role="switch" aria-label="이 항목 앱 결제 받기" aria-checked={available && enabled} disabled={!available} onClick={() => update({ enabled: !enabled })}><span /></button>
        </div>
        <div className="ps-settings-row"><div><strong>환자 앱 예상 총액</strong><p>실제 진료비는 방문 후 병원이 확정합니다.</p></div><strong>{tax === '확인 필요' ? '–' : won(total)}</strong></div>
      </section>}
    </div>
  </>;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);

  return <dialog ref={ref} className="ps-dialog" aria-labelledby="ps-dialog-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="ps-dialog-head"><h2 id="ps-dialog-title">{title}</h2><button className="ps-icon-button" aria-label="닫기" onClick={onClose}><FiX /></button></div>
    {children}
  </dialog>;
}

function PaymentDetail({ payment, open }: { payment: Payment; open: (dialog: DialogState) => void }) {
  const approved = isApproved(payment);
  const canceled = payment.status === '환불 완료';
  return <>
    <div className="ps-detail-meta"><span>{payment.id} · {payment.name} · {payment.item}</span><Status tone={statusTone[payment.status]}>{payment.status}</Status></div>
    <dl className="ps-breakdown">
      <div><dt>진료비</dt><dd>{won(payment.total)}</dd></div>
      {approved && <>
        <div><dt>쿠폰 (굿닥 부담)</dt><dd>{won(payment.coupon)}</dd></div>
        <div><dt>{canceled ? '환자 환불액' : '환자 결제액'}</dt><dd>{won(amount(payment))}</dd></div>
        <div><dt>수수료</dt><dd>{won(fee(payment))}</dd></div>
        <div><dt>수수료 부가세</dt><dd>{won(feeVat(payment))}</dd></div>
        <div className="ps-breakdown-total"><dt>{canceled ? '정산 차감액' : '건별 정산액'}</dt><dd>{won(payout(payment))}</dd></div>
      </>}
    </dl>
    {canceled && <p className="ps-muted">전체 취소 · {payment.canceledAt} · {payment.reason}</p>}
    {!approved && payment.status === '결제 완료' && <p className="ps-muted">0원 청구로 결제가 완료되었습니다. 정산에 포함되지 않습니다.</p>}
    {payment.status === '결제 확인 중' && <div className="ps-info"><FiInfo aria-hidden="true" />결제 결과를 확인 중입니다. 결과가 확정되면 처리할 수 있습니다.</div>}
    {payment.status === '미수납' && <p className="ps-muted">환자가 앱에서 다시 결제할 수 있습니다.</p>}
    <div className="ps-dialog-actions">
      {(canCharge(payment) || payment.status === '미수납') && <button className="ps-button" onClick={() => open({ type: 'onsite', id: payment.id })}>현장 결제 처리</button>}
      {canCharge(payment) && <button className="ps-button ps-button--primary" onClick={() => open({ type: 'charge', id: payment.id })}>진료비 청구</button>}
      {payment.status === '결제 완료' && approved && <button className="ps-button ps-button--danger" onClick={() => open({ type: 'cancel', id: payment.id })}>전체 취소</button>}
    </div>
  </>;
}

function PaymentAction({ payment, type, onSubmit, onBack }: {
  payment: Payment; type: 'cancel' | 'charge' | 'onsite';
  onSubmit: (patch: Partial<Payment>, message: string) => void; onBack: () => void;
}) {
  const [reason, setReason] = useState('');
  const [total, setTotal] = useState(String(payment.total));
  const [confirmed, setConfirmed] = useState(false);
  const charging = type === 'charge';
  const canceling = type === 'cancel';
  const value = Number(total);
  const validTotal = total !== '' && Number.isSafeInteger(value) && value >= 0 && (value === 0 || value >= 100);
  const higher = validTotal && value > payment.total;
  const allowed = charging ? validTotal && (!higher || (confirmed && Boolean(reason.trim()))) : Boolean(reason.trim());
  const refundText = payment.paidAt?.startsWith(LAST_MONTH) ? '다음 정산에서 차감됩니다.' : '이달 정산에서 빠집니다.';

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!allowed) return;
    if (canceling) {
      onSubmit({ status: '환불 완료', canceledAt: DEMO_DATE, reason }, '전체 취소가 반영되었습니다.');
    } else if (!charging) {
      onSubmit({ status: '현장 결제', reason }, '현장 결제로 처리했습니다.');
    } else if (value > 0 && value <= payment.coupon) {
      onSubmit({ status: '미수납', total: value, reason: '예시 쿠폰 적용 불가' }, '쿠폰을 적용할 수 없어 미수납으로 처리했습니다.');
    } else {
      onSubmit({ status: '결제 완료', total: value, coupon: value ? payment.coupon : 0, paidAt: value ? DEMO_DATE : undefined },
        value ? '결제 승인이 반영되어 정산 예정액이 생성되었습니다.' : '0원 청구를 완료했습니다.');
    }
  }

  return <form className="ps-action" onSubmit={submit}>
    {charging ? <>
      <label htmlFor="ps-charge-total">최종 진료비</label>
      <input id="ps-charge-total" type="number" min="0" step="1" inputMode="numeric" value={total} onChange={event => { setTotal(event.target.value); setConfirmed(false); }} />
      {total !== '' && !validTotal && <p className="ps-negative">0원 또는 100원 이상을 입력해 주세요.</p>}
      <p className="ps-muted">{payment.taxable ? '환자가 안내받은 부가세 포함 총액을 입력하세요.' : '최종 진료비가 확정되면 자동결제를 요청합니다.'}</p>
      {higher && <>
        <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> 예상 진료비보다 높은 금액임을 확인했습니다.</label>
        <label htmlFor="ps-change-reason">금액 변경 사유</label>
        <input id="ps-change-reason" value={reason} onChange={event => setReason(event.target.value.trimStart())} />
      </>}
    </> : <>
      <p>{canceling ? `환자 결제액 ${won(amount(payment))}을 환불합니다. ${refundText}` : '이 예약은 병원에서 직접 결제합니다. 처리 후 앱 결제로 되돌릴 수 없습니다.'}</p>
      <label htmlFor="ps-action-reason">처리 사유</label>
      <select id="ps-action-reason" value={reason} onChange={event => setReason(event.target.value)}>
        <option value="">사유를 선택해 주세요</option><option>환자 요청</option><option>금액 오류</option><option>병원 운영</option><option>이미 현장에서 결제</option>
      </select>
    </>}
    <div className="ps-dialog-actions">
      <button className="ps-button" type="button" onClick={onBack}>돌아가기</button>
      <button className={`ps-button ${canceling ? 'ps-button--destructive' : 'ps-button--primary'}`} type="submit" disabled={!allowed}>
        {charging ? '청구하기' : canceling ? '전체 취소하기' : '현장 결제 확정'}
      </button>
    </div>
  </form>;
}

export default function ConnectPaymentSettlement() {
  const initialPreview = new URLSearchParams(location.search).get('preview') === 'settlement';
  const [planned, setPlanned] = useState(initialPreview);
  const [view, setView] = useState<View>(initialPreview ? 'payments' : 'appointments');
  const [payments, setPayments] = useState(initialPayments);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [verified, setVerified] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [requested, setRequested] = useState(false);
  const [notice, setNotice] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [itemSettings, setItemSettings] = useState<ItemSettings>({ cover: '비급여', tax: '과세', vat: '별도', enabled: true });
  const payment = dialog && 'id' in dialog ? payments.find(entry => entry.id === dialog.id) : undefined;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  function verify(next: () => void) {
    if (verified) next();
    else setDialog({ type: 'verify', next });
  }

  function go(next: View) {
    setMobileOpen(false);
    if (next === 'settlement' || next === 'settings') {
      verify(() => setView(next));
    } else {
      setView(next);
    }
  }

  function togglePreview() {
    const next = !planned;
    setPlanned(next);
    setView(next ? 'payments' : 'appointments');
    setDialog(null);
    setMobileOpen(false);
  }

  function openDetail(entry: Payment) {
    setDialog({ type: 'detail', id: entry.id });
  }

  function openDialog(next: DialogState) {
    if (next.type === 'cancel') verify(() => setDialog(next));
    else setDialog(next);
  }

  function updatePayment(id: string, patch: Partial<Payment>, message: string) {
    setPayments(rows => rows.map(entry => entry.id === id ? { ...entry, ...patch } : entry));
    setDialog({ type: 'detail', id });
    setNotice(message);
  }

  function dialogContent() {
    if (!dialog) return null;
    const close = () => setDialog(null);
    if (dialog.type === 'verify') return <Modal key="verify" title="정산 담당자 확인" onClose={close}>
      <p>정산 내역, 정산 설정, 결제 전체 취소는 담당자 확인 후 이용할 수 있습니다.</p>
      <div className="ps-info"><FiLock aria-hidden="true" />시안에서는 문자 발송 없이 확인 과정을 체험합니다.</div>
      <div className="ps-dialog-actions"><button className="ps-button" onClick={close}>닫기</button>
        <button className="ps-button ps-button--primary" onClick={() => { setVerified(true); close(); dialog.next(); }}>시안에서 확인</button></div>
    </Modal>;
    if (dialog.type === 'account') return <Modal key="account" title="정산 계좌 변경 요청" onClose={close}>
      <p>변경 요청 후 담당자가 서류를 확인합니다. 확인이 끝나면 새 계좌를 등록합니다.</p>
      <div className="ps-dialog-actions"><button className="ps-button ps-button--primary" onClick={() => { setRequested(true); setNotice('계좌 변경 요청을 저장했습니다.'); close(); }}>변경 요청</button></div>
    </Modal>;
    if (dialog.type === 'terms') return <Modal key="terms" title="앱 결제·정산 약관 동의 내역" onClose={close}>
      <p>앱 결제와 병원 정산에 필요한 약관에 동의한 상태입니다.</p>
      <div className="ps-info">시안용 동의 내역</div>
      <div className="ps-dialog-actions"><button className="ps-button" onClick={close}>확인</button></div>
    </Modal>;
    if (!payment) return null;
    if (dialog.type === 'detail') return <Modal key="detail" title="결제 상세" onClose={close}><PaymentDetail payment={payment} open={openDialog} /></Modal>;
    const titles = { cancel: '결제 전체 취소', charge: '진료비 청구', onsite: '현장 결제 처리' };
    return <Modal key={dialog.type} title={titles[dialog.type]} onClose={close}>
      <PaymentAction payment={payment} type={dialog.type} onSubmit={(patch, message) => updatePayment(payment.id, patch, message)} onBack={() => openDetail(payment)} />
    </Modal>;
  }

  return <div className="cn-artboard ps-artboard">
    <div className="ps-preview-tools">
      <div><strong>커넥트 웹 4.2</strong><span>{planned ? '미승인 시안 · 가상 데이터' : '현행 화면 · 가상 데이터'}</span></div>
      <button className="ps-button" type="button" aria-pressed={planned} onClick={togglePreview}>
        {planned ? <><FiChevronLeft aria-hidden="true" />현행 화면 보기</> : <>정산 시안 켜기<FiChevronRight aria-hidden="true" /></>}
      </button>
    </div>
    <div className="cn-screen ps-screen">
      <TitleBar onMenu={() => setMobileOpen(!mobileOpen)} />
      <div className="cn-body ps-body">
        <SideNav view={view} go={go} planned={planned} open={mobileOpen} />
        {mobileOpen && <button className="ps-mobile-scrim" aria-label="메뉴 닫기" onClick={() => setMobileOpen(false)} />}
        <main className="cn-main ps-main">
          {view === 'payments' && <PaymentList payments={payments} open={openDetail} />}
          {view === 'settlement' && <Settlements payments={payments} open={openDetail} />}
          {view === 'settings' && <Settings enabled={enabled} setEnabled={setEnabled} go={go} open={openDialog} requested={requested} />}
          {view === 'appointments' && <Appointments payments={payments} planned={planned} open={entry => setDialog({ type: canCharge(entry) ? 'charge' : 'detail', id: entry.id })} />}
          {view === 'items' && <Items planned={planned} hospitalEnabled={enabled} settings={itemSettings} setSettings={setItemSettings} />}
        </main>
      </div>
    </div>
    {dialogContent()}
    {notice && <div className="ps-toast" role="status">{notice}</div>}
  </div>;
}
