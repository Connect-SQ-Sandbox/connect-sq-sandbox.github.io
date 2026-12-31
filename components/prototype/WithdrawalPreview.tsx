import React, { useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft, FiCheck, FiChevronRight, FiClock, FiFileText,
  FiActivity, FiHome, FiMail, FiMenu, FiMoreHorizontal, FiRotateCcw,
  FiAlertCircle,
} from 'react-icons/fi';

const appPreviewUrl = 'https://connect-sq-sandbox.github.io/out/withdrawal-app.html?entry=my-reviews';
const reviewQr = require('../../assets/withdrawal-web/my-reviews-preview-qr.png');
const logo = require('../../assets/curation-price/goodoc-logo.svg');
const appFamilyIcon = require('../../assets/withdrawal-app/ic_short_cut_familySetting.svg');
const appReviewIcon = require('../../assets/withdrawal-app/ic_short_cut_history_review.svg');
const appLikeIcon = require('../../assets/withdrawal-app/ic_short_cut_like_list.svg');
const appSettingsIcon = require('../../assets/withdrawal-app/ic_settings.svg');

const scenarios = {
  member: '회원 · 계정과 파기 대상 있음',
  guest: '비회원 · 파기 대상 있음',
  mixed: '예약과 미수납이 함께 있음',
  held: '4.1 · 접수·예약 대기',
  guestHeld: '비회원 · 4.2 접수·예약 대기',
  item: '4.2 · 진료항목 예약',
  remote: '비대면진료 · 대기',
  active: '대면·비대면진료 · 진료 중',
  billing: '비대면진료 · 금액 미확정',
  unpaid: '진료비 미수납',
  empty: '계정·파기 대상 없음',
  ambiguous: '계정 연결 확인 필요',
  lookupError: '대상 조회 실패',
  runError: '파기 중 일시 오류',
} as const;

type Scenario = keyof typeof scenarios;
type Channel = 'web' | 'app';
type Step = 'more' | 'settings' | 'start' | 'login' | 'pass' | 'authFailed'
  | 'checking' | 'review' | 'scope' | 'held' | 'empty' | 'ambiguous' | 'lookupError'
  | 'processing' | 'cleaning' | 'runError' | 'done';

// In-memory preview only. No identity values, persistence, or outbound mail.
type PreviewRequest = {
  id: number;
  verifiedAt: number;
  confirmedAt?: number;
  completedAt?: number;
  mailSentAt?: number;
};
const validEmail = (value: string) => !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const memberless: Scenario[] = ['guest', 'guestHeld', 'empty', 'ambiguous', 'lookupError'];
const finalSteps: Step[] = ['processing', 'cleaning', 'runError', 'done'];

type CareItem = {
  id: string;
  label: string;
  clinic: string;
  state: 'cancel' | 'active' | 'billing' | 'pay';
  amount?: string;
};

function sampleCare(scenario: Scenario): CareItem[] {
  const receipt: CareItem = { id: 'receipt', label: '병원 접수', clinic: '예시의원', state: 'cancel' };
  const appointment: CareItem = { id: 'appointment', label: '병원 예약', clinic: '예시병원', state: 'cancel' };
  const item: CareItem = { id: 'item', label: '진료항목 예약', clinic: '예시의원', state: 'cancel' };
  const remote: CareItem = { id: 'remote', label: '비대면진료', clinic: '샘플의원', state: 'cancel' };
  const unpaid: CareItem = { ...remote, state: 'pay', amount: '8,500원' };
  switch (scenario) {
    case 'held':
    case 'guestHeld': return [receipt, appointment];
    case 'item': return [item];
    case 'remote': return [remote];
    case 'active': return [{ ...receipt, label: '대면진료', state: 'active' }, { ...remote, state: 'active' }];
    case 'billing': return [{ ...remote, state: 'billing' }];
    case 'unpaid': return [unpaid];
    case 'mixed': return [item, unpaid];
    default: return [];
  }
}

function initialScenario(): Scenario {
  const key = new URLSearchParams(window.location.search).get('scenario');
  return key && Object.prototype.hasOwnProperty.call(scenarios, key) ? key as Scenario : 'member';
}

function CareNotice({ items, member, onResolve }: {
  items: CareItem[];
  member: boolean;
  onResolve: (item: CareItem) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<CareItem | null>(null);
  const paying = selected?.state === 'pay';
  const operation = member ? '회원 탈퇴와 개인정보 파기' : '개인정보 파기';
  const status = { cancel: '진료 대기', active: '진료 중', billing: '금액 미확정', pay: '미수납' };
  return <>
    <h1>먼저 확인할 내역이 {items.length}건 있어요</h1>
    <p className="wn-intro">아래 내역을 모두 처리한 뒤 {operation}를 진행할 수 있어요. 아직 삭제된 정보는 없어요.</p>
    <ul className="wn-care-list">
      {items.map(item => {
        const cancelLabel = item.id === 'receipt' ? '접수 취소' : item.id === 'remote' ? '비대면진료 신청 취소' : '예약 취소';
        return <li key={item.id} className="wn-panel wn-care-card">
          <div><h2>{item.label}</h2><span className={'wn-care-badge wn-care-' + item.state}>{status[item.state]}</span></div>
          <p className="wn-care-clinic">{item.clinic}</p>
          <p>{item.state === 'cancel' ? '진료를 받지 않으실 경우 취소해 주세요. 진료를 받으신다면 수납까지 마친 후 진행해 주세요.'
            : item.state === 'active' ? '진료가 끝나면 수납할 금액이 있는지 확인해 주세요.'
            : item.state === 'billing' ? '병원에서 진료비를 확정한 뒤 결제할 수 있어요.'
            : <>아직 결제하지 않은 진료비가 <strong>{item.amount}</strong> 있어요.</>}</p>
          {(item.state === 'cancel' || item.state === 'pay') &&
            <button type="button" className="wn-button wn-secondary" onClick={() => {
              setSelected(item);
              dialog.current?.showModal();
            }}>{item.state === 'pay' ? item.amount + ' 결제하기' : cancelLabel + '하기'}</button>}
        </li>;
      })}
    </ul>
    <p className="wn-footnote">병원에서 진료나 수납을 마치셨다면 ‘상태 다시 확인’을 눌러 주세요.</p>
    <dialog ref={dialog} className="wn-review-dialog wn-review-dialog-confirm wn-care-dialog" aria-labelledby="wn-care-question">
      {selected && <>
        <h2 id="wn-care-question">{paying ? selected.amount + '을 결제하시겠어요?' : (selected.id === 'receipt' ? '접수를' : selected.id === 'remote' ? '비대면진료 신청을' : '예약을') + ' 취소하시겠어요?'}</h2>
        <p>{selected.clinic} · {selected.label}</p>
        <p>{paying ? '시안에서는 실제로 결제되지 않아요.' : '취소한 내역은 복구할 수 없어요. 시안에서는 실제로 취소되지 않아요.'}</p>
        <div className="wn-review-dialog-actions">
          <button type="button" className="wn-button wn-secondary" onClick={() => dialog.current?.close()}>돌아가기</button>
          <button type="button" className="wn-button wn-primary" onClick={() => {
            dialog.current?.close();
            onResolve(selected);
          }}>{paying ? '결제하기' : '취소하기'}</button>
        </div>
      </>}
    </dialog>
  </>;
}

function Farewell({ member }: { member: boolean }) {
  return <div className="wn-farewell">
    <p>{member ? '그동안 굿닥과 함께해 주셔서 진심으로 감사합니다.' : '굿닥을 이용해 주셔서 감사합니다.'}</p>
    <p>{member ? '이렇게 인사를 드리게 되어 아쉽습니다. 언제 어디서나 건강하시기를 바랍니다.' : '늘 건강하시기를 바랍니다.'}</p>
  </div>;
}

function AppToolbar({ onReview }: { onReview: () => void }) {
  return (
    <div className="wn-app-tools">
      <div><img src={appFamilyIcon} width="40" height="40" alt="" /><span>가족관리</span></div>
      <button type="button" onClick={onReview}><img src={appReviewIcon} width="40" height="40" alt="" /><span>나의 리뷰</span></button>
      <div><img src={appLikeIcon} width="40" height="40" alt="" /><span>즐겨찾기</span></div>
    </div>
  );
}

function ReviewNotice({ channel, onOpen }: { channel: Channel; onOpen: () => void }) {
  return (
    <section className="wn-panel wn-notice-panel wn-review-notice">
      <h2>리뷰는 일부 남아요</h2>
      <p>사진과 개인정보는 삭제해요. 별점·평가·작성일과 개인정보를 지운 본문은 ‘탈퇴한 회원’으로 남아요.</p>
      <details className="wn-disclosure">
        <summary>리뷰 처리 기준 자세히 보기</summary>
        <p>계정과 접수·예약·진료 기록의 연결을 끊어요. 본문에서 이름·연락처·방문일 등 작성자를 알아볼 단서를 지우기 어려우면 리뷰 전체를 삭제해요.</p>
      </details>
      <div className="wn-review-next">
        {channel === 'web' ? <details className="wn-disclosure">
          <summary>리뷰 전체 삭제하기 · 앱 QR 보기</summary>
          <p>탈퇴 전에 굿닥 앱에서 로그인한 뒤 <strong>더보기 → 나의 리뷰 → ⋯ → 삭제하기</strong>를 눌러 주세요.</p>
          <div className="wn-review-qr">
            <a href={appPreviewUrl} target="_blank" rel="noopener noreferrer" aria-label="나의 리뷰 QR로 앱 로그인 시안 열기">
              <img src={reviewQr} alt="굿닥 앱 로그인 시안으로 이동하는 QR 코드" width="100" height="100" />
            </a>
            <div>
              <p>휴대폰 카메라로 QR을 스캔하세요. 앱이 없으면 설치한 뒤 로그인해 주세요.</p>
              <a className="wn-inline" href={appPreviewUrl} target="_blank" rel="noopener noreferrer">앱 로그인 시안 열기 <FiChevronRight aria-hidden="true" /></a>
            </div>
          </div>
          <p className="wn-footnote">리뷰 삭제가 끝나면 이 웹 화면으로 돌아와 탈퇴 요청을 계속해 주세요.</p>
        </details> : <>
          <button className="wn-inline" type="button" onClick={onOpen}>나의 리뷰에서 직접 삭제하기 <FiChevronRight aria-hidden="true" /></button>
        </>}
      </div>
    </section>
  );
}

function ReviewList({ deleted, onDelete }: { deleted: boolean; onDelete: () => void }) {
  const [tab, setTab] = useState<'hospital' | 'clinic'>('hospital');
  const [dialogStep, setDialogStep] = useState<'menu' | 'confirm'>('menu');
  const dialog = useRef<HTMLDialogElement>(null);

  function openMenu() {
    setDialogStep('menu');
    dialog.current?.showModal();
  }

  function deleteReview() {
    dialog.current?.close();
    onDelete();
  }

  return <>
    <div className="wn-review-tabs" aria-label="리뷰 분류">
      <button type="button" aria-pressed={tab === 'hospital'} onClick={() => setTab('hospital')}>병원 진료</button>
      <button type="button" aria-pressed={tab === 'clinic'} onClick={() => setTab('clinic')}>시술혜택</button>
    </div>
    {deleted || tab === 'clinic'
      ? <p className="wn-review-empty">작성하신 리뷰가 없어요</p>
      : <article className="wn-review-list-card">
          <div className="wn-review-card-heading">
            <div><h2>예시의원</h2><span>내원</span></div>
            <button type="button" className="wn-icon" aria-label="리뷰 더보기" onClick={openMenu}><FiMoreHorizontal aria-hidden="true" /></button>
          </div>
          <div className="wn-review-meta"><span className="wn-stars" aria-label="별 4개">★★★★☆</span><strong>4.0</strong><span>2026. 12. 10</span></div>
          <p>접수가 편리했어요.</p>
        </article>}
    <dialog ref={dialog} className={'wn-review-dialog wn-review-dialog-' + dialogStep} aria-label={dialogStep === 'menu' ? '리뷰 메뉴' : '리뷰 삭제 확인'}>
      {dialogStep === 'menu' ? <>
        <button type="button" className="wn-review-menu-action" onClick={() => setDialogStep('confirm')}>삭제하기</button>
        <button type="button" className="wn-review-menu-action" onClick={() => dialog.current?.close()}>닫기</button>
      </> : <>
        <h2>리뷰를 삭제하시겠어요?</h2>
        <p>삭제한 리뷰는 복구할 수 없습니다.</p>
        <div className="wn-review-dialog-actions">
          <button type="button" className="wn-button wn-secondary" onClick={() => dialog.current?.close()}>취소</button>
          <button type="button" className="wn-button wn-primary" onClick={deleteReview}>삭제</button>
        </div>
      </>}
    </dialog>
  </>;
}

function GroupRow({ label, detail, onClick }: { label: string; detail?: string; onClick?: () => void }) {
  const content = <><span>{label}</span>{detail ? <span className="wn-muted">{detail}</span> : <FiChevronRight aria-hidden="true" />}</>;
  return onClick
    ? <button type="button" className="wn-row" onClick={onClick}>{content}</button>
    : <div className="wn-row">{content}</div>;
}

function Status({ kind, title, children }: { kind: 'ok' | 'wait' | 'alert' | 'info' | 'progress'; title: string; children: React.ReactNode }) {
  const Icon = kind === 'ok' ? FiCheck : kind === 'wait' ? FiClock : kind === 'alert' ? FiAlertCircle : FiFileText;
  return (
    <section className="wn-status" role="status">
      <span className={'wn-result-icon wn-result-' + kind}>{kind !== 'progress' && <Icon aria-hidden="true" />}</span>
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  );
}

export function WithdrawalPreview({ channel }: { channel: Channel }) {
  const isApp = channel === 'app';
  const [scenario, setScenario] = useState<Scenario>(initialScenario);
  const [care, setCare] = useState<CareItem[]>(() => sampleCare(scenario));
  const [careUpdate, setCareUpdate] = useState('');
  const [settledAtClinic, setSettledAtClinic] = useState(false);
  const [fromWebReviewLink] = useState(
    () => isApp && new URLSearchParams(window.location.search).get('entry') === 'my-reviews'
  );
  const [signedIn, setSignedIn] = useState(isApp && !fromWebReviewLink && !memberless.includes(scenario));
  const [stack, setStack] = useState<Step[]>(fromWebReviewLink ? ['more', 'login'] : [isApp ? 'more' : 'start']);
  const [reviewAfterLogin, setReviewAfterLogin] = useState(fromWebReviewLink);
  const [agreed, setAgreed] = useState(false);
  const [readScope, setReadScope] = useState(false);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [request, setRequest] = useState<PreviewRequest | null>(null);
  const sequence = useRef(0);
  const [reviewDeleted, setReviewDeleted] = useState(false);
  const [mailPreview, setMailPreview] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const demo = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const step = stack[stack.length - 1];
  const isMember = signedIn || !memberless.includes(scenario);
  const final = finalSteps.includes(step);
  const canGoBack = stack.length > 1 && !final && step !== 'checking';
  const push = (value: Step) => setStack(previous => [...previous, value]);
  const replace = (value: Step) => setStack(previous => [...previous.slice(0, -1), value]);
  function back() {
    if (['scope', 'held', 'empty', 'ambiguous', 'lookupError'].includes(step)) {
      setRequest(null);
      setEmail('');
      setReadScope(false);
    }
    setStack(previous => previous.length > 1 ? previous.slice(0, -1) : previous);
  }

  function reset(nextSignedIn = isApp, nextScenario = scenario) {
    setScenario(nextScenario);
    setCare(sampleCare(nextScenario));
    setSettledAtClinic(false);
    setCareUpdate('');
    setSignedIn(nextSignedIn && !memberless.includes(nextScenario));
    setStack([isApp ? 'more' : 'start']);
    setAgreed(false);
    setReadScope(false);
    setEmail('');
    setEmailTouched(false);
    setRequest(null);
    setReviewDeleted(false);
    setReviewAfterLogin(false);
    setMailPreview(false);
    if (demo.current) demo.current.open = false;
  }

  useEffect(() => {
    if (isApp) stage.current?.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, isApp]);

  useEffect(() => {
    if (!request) return;
    // A single verified request drives lookup, confirmation, erasure and notification.
    // Confirmation is required before erasure.
    let timer: number;
    if (step === 'checking') {
      const next: Step = ['empty', 'ambiguous', 'lookupError'].includes(scenario)
        ? scenario as Step : care.length ? 'held' : 'scope';
      timer = window.setTimeout(() => replace(next), 650);
    } else if (request.confirmedAt && step === 'processing') {
      timer = window.setTimeout(() => replace(scenario === 'runError' ? 'runError' : 'cleaning'), 1650);
    } else if (step === 'runError') {
      timer = window.setTimeout(() => replace('cleaning'), 2100);
    } else if (step === 'cleaning') {
      timer = window.setTimeout(() => {
        setRequest({ ...request, completedAt: Date.now() });
        setSignedIn(false);
        setAgreed(false);
        setReadScope(false);
        setReviewAfterLogin(false);
        replace('done');
      }, 1150);
    } else if (step === 'done' && request.completedAt && email && !request.mailSentAt) {
      timer = window.setTimeout(() => setRequest({ ...request, mailSentAt: Date.now() }), 800);
    }
    return () => window.clearTimeout(timer);
  }, [step, scenario, request, email, care]);

  function verify() {
    if (!agreed || step !== 'pass') return;
    setRequest({ id: ++sequence.current, verifiedAt: Date.now() });
    setCareUpdate('');
    setEmail(signedIn ? 'sample@example.com' : '');
    setEmailTouched(false);
    setReadScope(false);
    if (settledAtClinic) {
      setCare([]);
      setSettledAtClinic(false);
      setCareUpdate('병원에서 진료와 수납이 끝난 것을 확인했어요.');
    }
    replace('checking');
  }

  function openReview() {
    if (signedIn) push('review');
    else {
      setReviewAfterLogin(true);
      push('login');
    }
  }

  function openAccountLogin() {
    setReviewAfterLogin(false);
    push('login');
  }

  function logIn() {
    setSignedIn(true);
    if (scenario === 'guestHeld') {
      setScenario('held');
    } else if (memberless.includes(scenario)) {
      setScenario('member');
      setCare([]);
      setCareUpdate('');
    }
    if (reviewAfterLogin) {
      setReviewAfterLogin(false);
      replace('review');
      return;
    }
    setReadScope(false);
    setRequest(null);
    setAgreed(false);
    setStack(isApp ? ['more', 'start'] : ['start']);
  }

  function checkCare(next: CareItem[], message: string) {
    if (step !== 'held' || !request || request.confirmedAt) return;
    setCare(settledAtClinic ? [] : next);
    setCareUpdate(settledAtClinic ? '병원에서 진료와 수납이 끝난 것을 확인했어요.' : message);
    setSettledAtClinic(false);
    setReadScope(false);
    if (demo.current) demo.current.open = false;
    replace('checking');
  }

  function resolveCare(item: CareItem) {
    if (item.state !== 'pay' && item.state !== 'cancel') return;
    checkCare(care.filter(row => row.id !== item.id), item.state === 'pay'
      ? '진료비 결제를 완료했어요.' : item.label + ' 취소를 완료했어요.');
  }

  function confirm() {
    if (step !== 'scope' || care.length || !readScope || !request || request.confirmedAt || !validEmail(email)) return;
    setEmail(email.trim());
    setRequest({ ...request, confirmedAt: Date.now() });
    setStack(['processing']);
  }

  const titleByStep: Partial<Record<Step, string>> = {
    more: '더보기', settings: '설정', login: '로그인', start: '본인확인', pass: '본인확인',
    authFailed: '본인확인', checking: '대상 조회', scope: '최종 확인', held: '진료 내역 확인', review: '나의 리뷰',
    processing: '처리 중', cleaning: '처리 중', done: '처리 결과', runError: '처리 중',
  };
  const scope = [
    ...(isMember ? [
      ['계정·앱 이용 정보', '이름, 연락처, 이메일, 이용 정보와 저장한 결제수단 연결을 삭제해요.'],
      ['가족 정보', '가족 프로필을 삭제하고, 법정대리인으로 접수한 가족의 개인정보도 지워요.'],
    ] : [['가족 정보', '법정대리인으로 접수한 가족 기록에서 개인정보를 삭제해요.']]),
    [isMember ? '접수·예약·진료·조제' : '접수·예약', '이름, 연락처, 생년월일, 주소 등 개인정보를 지워요. 일시와 처리 상태 등 업무 이력은 남아요.'],
    ['병원 약관', '동의를 철회하고 이름과 연락처 원본을 지워요. 동의·철회 이력은 남을 수 있어요.'],
    ...(isMember ? [['결제 기록', '보관이 필요한 결제 금액과 거래 이력은 정해진 기간 동안 보관해요.']] : []),
  ];

  let content: React.ReactNode;
  let actions: React.ReactNode;
  const primary = (label: string, action: () => void, disabled = false) => (
    <button type="button" className="wn-button wn-primary" onClick={action} disabled={disabled}>{label}</button>
  );
  const secondary = (label: string, action: () => void) => (
    <button type="button" className="wn-button wn-secondary" onClick={action}>{label}</button>
  );

  switch (step) {
    case 'more':
      content = (
        <div className="wn-app-more">
          <section className="wn-profile">
            {signedIn
              ? <><div><strong>예시 사용자님</strong><p>내 정보 관리</p></div><FiChevronRight aria-hidden="true" /></>
              : <button type="button" className="wn-profile-login" onClick={openAccountLogin}>
                  <strong>로그인 또는 회원가입</strong><FiChevronRight aria-hidden="true" />
                </button>}
          </section>
          {!signedIn && <div className="wn-app-login-links">
            <button type="button" className="wn-inline" onClick={() => push('start')}>회원 탈퇴·개인정보 파기 <FiChevronRight aria-hidden="true" /></button>
          </div>}
          <AppToolbar onReview={openReview} />
          <div className="wn-more-menu">
            <section className="wn-feature-list"><h2>아이 건강</h2>
              <GroupRow label="접종·검진 수첩" /><GroupRow label="성장 기록" /><GroupRow label="자녀 예상키 계산기" />
            </section>
            <section className="wn-feature-list"><h2>건강 관리</h2>
              <GroupRow label="약 먹기 알림" /><GroupRow label="건강검진 내역" />
            </section>
            <section className="wn-feature-list"><h2>콘텐츠</h2><GroupRow label="건강매거진" /><GroupRow label="투표" /></section>
            <section className="wn-feature-list"><h2>고객센터 · 문의</h2>
              <GroupRow label="공지사항" /><GroupRow label="서비스 이용 문의" /><GroupRow label="병원 / 약국 가입 문의" />
            </section>
          </div>
        </div>
      );
      break;
    case 'settings':
      content = (
        <div className="wn-settings">
          {signedIn && <section><h2>알림</h2><GroupRow label="알림 설정" /></section>}
          <section><h2>약관・정보</h2><GroupRow label="약관 및 개인정보 처리 동의" /><GroupRow label="굿닥 버전" detail="예시 버전" /></section>
          <section><h2>계정 관리</h2>
            {signedIn && <GroupRow label="로그아웃" onClick={() => reset(false, 'guest')} />}
            <GroupRow label={signedIn ? '회원 탈퇴' : '회원 탈퇴·개인정보 파기'} onClick={() => push('start')} />
          </section>
        </div>
      );
      break;
    case 'start':
      content = <>
        <h1>굿닥 회원 탈퇴 및<br />개인정보 파기</h1>
        <p className="wn-intro">{signedIn ? '로그인한 계정도 PASS 본인확인이 필요해요.' : '회원과 비회원 모두 PASS로 본인확인을 해 주세요.'} 다음 화면에서 삭제할 정보를 확인하고 확정해야 파기가 시작돼요.</p>
        <section className="wn-panel wn-notice-panel wn-privacy-panel">
          <h2>본인확인을 위한 개인정보 수집·이용</h2>
          <dl className="wn-privacy-items">
            <div><dt>목적</dt><dd>본인확인, 파기 대상 조회 및 요청 처리</dd></div>
            <div><dt>항목</dt><dd>이름·휴대전화번호·생년월일·성별(암호화), 동의 여부와 일시</dd></div>
            <div><dt>보유 기간</dt><dd>처리 완료 시 본인확인 정보를 파기해요. 확정하지 않으면 인증 유효기간이 끝날 때 파기해요.</dd></div>
          </dl>
          <p>동의를 거부할 수 있어요. 동의하지 않으면 본인확인을 진행할 수 없어요.</p>
        </section>
      </>;
      actions = <>
        <label className="wn-check"><input type="checkbox" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
          <span><strong>[필수]</strong> 개인정보 수집·이용에 동의합니다.</span>
        </label>
        {primary('PASS로 본인확인', () => push('pass'), !agreed)}
        {!signedIn && <button type="button" className="wn-text-button" onClick={openAccountLogin}>로그인 후 본인확인</button>}
      </>;
      break;
    case 'login':
      content = <div className="wn-login">
        <img src={logo} alt="굿닥" width="104" />
        <h1>간편 로그인으로<br />더 다양한 서비스를 이용하세요.</h1>
        <p className="wn-intro">{reviewAfterLogin
          ? '로그인하면 나의 리뷰에서 작성한 리뷰를 확인하고 삭제할 수 있습니다.'
          : '로그인한 뒤에도 PASS 본인확인이 필요해요.'}</p>
      </div>;
      actions = <>
        <button type="button" className="wn-button wn-kakao" onClick={logIn}>카카오로 시작하기</button>
        <button type="button" className="wn-button wn-apple" onClick={logIn}>Apple로 시작하기</button>
        {!reviewAfterLogin && <button type="button" className="wn-text-button" onClick={back}>이전 화면으로</button>}
      </>;
      break;
    case 'pass':
      content = <Status kind="info" title="PASS 본인확인">예시 본인확인을 진행합니다.</Status>;
      actions = <>
        {primary('인증 성공', verify)}
        {secondary('인증 실패', () => replace('authFailed'))}
      </>;
      break;
    case 'authFailed':
      content = <Status kind="alert" title="본인확인을 완료하지 못했어요">다시 본인확인을 진행해 주세요.</Status>;
      actions = primary('본인인증 다시 하기', () => replace('pass'));
      break;
    case 'checking':
      content = <Status kind="progress" title="처리할 정보를 확인하고 있어요">잠시만 기다려 주세요.</Status>;
      break;
    case 'scope':
      content = <>
        {careUpdate && <p role="status" className="wn-care-update"><FiCheck aria-hidden="true" />{careUpdate}</p>}
        <h1>{isMember ? '굿닥 계정이 확인됐어요' : '파기할 정보를 확인해 주세요'}</h1>
        <p className="wn-intro">{isMember
          ? <>확정하면 <strong>회원 탈퇴와 개인정보 파기</strong>가 함께 진행돼요. 계정과 삭제한 정보는 복구할 수 없어요.</>
          : '가입된 계정이 확인되지 않았어요. 아래 기록에서 개인정보를 삭제하면 복구할 수 없어요.'}</p>
        <section className="wn-panel wn-scope-panel">
          <ul className="wn-summary">
            {isMember && <li>계정·가족 프로필과 결제수단 연결 삭제</li>}
            <li>{isMember ? '접수·예약·진료·조제' : '접수·예약'} 기록에서 본인과 법정대리인으로 접수한 가족의 개인정보 삭제</li>
            <li>병원 약관 동의 철회 및 이름·연락처 원본 삭제</li>
          </ul>
          <details className="wn-disclosure">
            <summary>삭제 항목과 남는 정보 자세히 보기</summary>
            <ul className="wn-scope-items">{scope.map(([label, description]) => (
              <li key={label}><FiCheck aria-hidden="true" /><div><strong>{label}</strong><p>{description}</p></div></li>
            ))}</ul>
          </details>
        </section>
        {isMember && !reviewDeleted && <ReviewNotice channel={channel} onOpen={openReview} />}
        {isMember && reviewDeleted && <p className="wn-reviewed"><FiCheck aria-hidden="true" /> 작성한 리뷰를 삭제했어요.</p>}
        <div className="wn-email">
          <label htmlFor="wn-address">완료 안내 이메일 <span>(선택)</span></label>
          <input id="wn-address" type="email" inputMode="email" autoComplete="off" spellCheck={false}
            value={email} maxLength={254} placeholder="example@email.com"
            onChange={event => setEmail(event.target.value)} onBlur={() => setEmailTouched(true)}
            aria-invalid={emailTouched && !validEmail(email)} aria-describedby="wn-email-help" />
          <p id="wn-email-help" className="wn-footnote" aria-live="polite">{emailTouched && !validEmail(email)
            ? '이메일 주소를 확인하거나 입력한 내용을 지워 주세요.'
            : '비워 두면 화면에서만 결과를 확인할 수 있어요.'}</p>
        </div>
      </>;
      actions = <>
        <label className="wn-check"><input type="checkbox" checked={readScope} onChange={event => setReadScope(event.target.checked)} />
          <span>{isMember ? '회원 탈퇴와 개인정보 파기에 동의합니다.' : '개인정보 파기에 동의합니다.'}</span>
        </label>
        {primary(isMember ? '탈퇴하고 개인정보 파기하기' : '개인정보 파기하기', confirm, !readScope || !validEmail(email))}
      </>;
      break;
    case 'review':
      content = <ReviewList deleted={reviewDeleted} onDelete={() => {
        setReviewDeleted(true);
        setReadScope(false);
      }} />;
      if (fromWebReviewLink && stack.length === 2) {
        actions = <p className="wn-footnote">리뷰 삭제를 마쳤다면 요청을 시작한 웹 화면에서 계속해 주세요.</p>;
      }
      break;
    case 'held':
      content = <>
        {careUpdate && <p role="status" className="wn-care-update">{careUpdate}</p>}
        {!settledAtClinic && <CareNotice items={care} member={isMember} onResolve={resolveCare} />}
      </>;
      actions = <>
        {primary('상태 다시 확인', () => checkCare(care, '아직 처리할 내역이 남아 있어요.'))}
        <button type="button" className="wn-text-button" onClick={back}>나중에 진행하기</button>
      </>;
      break;
    case 'empty':
      content = <Status kind="info" title="파기할 정보가 확인되지 않았어요">다른 정보로 이용하셨거나 확인이 더 필요하면 굿닥 고객지원에 문의해 주세요.</Status>;
      actions = primary('확인', () => reset(signedIn));
      break;
    case 'ambiguous':
      content = <Status kind="info" title="계정을 추가로 확인해 주세요">로그인 후 PASS로 다시 본인확인을 해 주세요.</Status>;
      actions = <>{primary('로그인해서 진행', openAccountLogin)}{secondary('돌아가기', () => reset(false))}</>;
      break;
    case 'lookupError':
      content = <Status kind="alert" title="처리 대상을 확인하지 못했어요">일시적인 오류가 발생했습니다. 잠시 뒤 다시 시도해 주세요.</Status>;
      actions = <>{primary('다시 조회', () => { setScenario('member'); replace('checking'); })}{secondary('돌아가기', () => reset(signedIn))}</>;
      break;
    case 'processing':
    case 'cleaning':
    case 'runError':
      content = <Status kind="progress" title={step === 'cleaning' ? '본인확인 정보를 지우고 있어요'
        : step === 'runError' ? '잠시 후 자동으로 다시 시도해요'
        : isMember ? '회원 탈퇴와 개인정보 파기를 진행하고 있어요' : '개인정보를 파기하고 있어요'}>
        {step === 'runError' ? '일시적인 오류가 발생했어요. 다시 신청할 필요는 없어요.' : '완료될 때까지 이 화면에서 잠시 기다려 주세요.'}
      </Status>;
      break;
    case 'done':
      content = <>
        <Status kind="ok" title={isMember ? '회원 탈퇴와 개인정보 파기가 완료되었습니다' : '개인정보 파기가 완료되었습니다'}>
          본인확인에 사용한 정보도 함께 삭제했습니다.
        </Status>
        <Farewell member={isMember} />
        {email && <section className="wn-panel wn-completion" aria-live="polite">
          <div><FiMail aria-hidden="true" /><span>{request?.mailSentAt ? '완료 메일을 발송했습니다.' : '완료 메일을 발송하고 있습니다.'}<br />{email}</span></div>
          {request?.mailSentAt && <button type="button" className="wn-inline wn-mail-link" onClick={() => setMailPreview(value => !value)} aria-expanded={mailPreview}>
            {mailPreview ? '완료 메일 닫기' : '완료 메일 미리보기'}
          </button>}
        </section>}
        {mailPreview && <section className="wn-panel wn-notice-panel">
          <h2>{isMember ? '[굿닥] 회원 탈퇴 및 개인정보 파기 완료' : '[굿닥] 개인정보 파기 완료'}</h2>
          <p>안녕하세요, 굿닥입니다. 요청하신 {isMember ? '회원 탈퇴와 ' : ''}개인정보 파기를 완료했습니다. 본인확인에 사용한 정보도 함께 삭제했습니다.</p>
          <Farewell member={isMember} />
        </section>}
      </>;
      actions = primary('처음으로', () => reset(false), !!email && !request?.mailSentAt);
      break;
  }

  const screenContent = (
    <div ref={heading} tabIndex={-1} className={'wn-content wn-content-' + step}>{content}</div>
  );
  const screenActions = actions && <div className="wn-actions">{actions}</div>;

  return (
    <main className={'wn-preview ' + (isApp ? 'wn-app-preview' : 'wn-web-preview')} lang="ko">
      <details ref={demo} className="wn-demo">
        <summary>시안 설정</summary>
        <div className="wn-demo-panel" aria-label="시안 설정">
        <span className="wn-demo-badge">검토용 시안</span>
        <label><span>상황</span>
          <select aria-label="상황" value={scenario} onChange={event => reset(isApp && signedIn, event.target.value as Scenario)}>
            {Object.entries(scenarios).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label><span>접속</span><select aria-label="접속" value={signedIn ? 'in' : 'out'} onChange={event => reset(event.target.value === 'in', event.target.value === 'in' && memberless.includes(scenario) ? 'member' : scenario)}>
          <option value="in">로그인</option><option value="out">로그아웃</option>
        </select></label>
        <button type="button" className="wn-demo-reset" aria-label="시안 초기화" onClick={() => reset(isApp, 'member')}><FiRotateCcw aria-hidden="true" /></button>
        <p>인증·취소·결제·파기·메일 발송은 모의 동작입니다. 실제 정보는 입력하지 마세요.</p>
        {step === 'held' && <button type="button" className="wn-demo-change" onClick={() => {
          setSettledAtClinic(true);
          setCareUpdate('시안에서 병원 처리를 마쳤어요. 상태를 다시 확인해 주세요.');
          if (demo.current) demo.current.open = false;
        }}>병원에서 모든 진료·수납 완료 (시안)</button>}
        {step === 'held' && !settledAtClinic && care.some(item => item.state === 'active') &&
          <button type="button" className="wn-demo-change" onClick={() =>
            checkCare(care.map(item => item.state === 'active' ? { ...item, state: 'billing' } : item), '진료가 끝났어요. 병원에서 진료비를 확인 중이에요.')}>병원에서 진료 종료 (시안)</button>}
        {step === 'held' && !settledAtClinic && care.some(item => item.state === 'billing') && <>
          <button type="button" className="wn-demo-change" onClick={() =>
            checkCare(care.map(item => item.state === 'billing' ? { ...item, state: 'pay', amount: item.id === 'remote' ? '8,500원' : '5,000원' } : item), '진료비가 확정됐어요.')}>병원에서 금액 확정 (시안)</button>
        </>}
        {request && <p aria-live="polite">모의 요청 #{request.id} · {request.completedAt ? '파기 및 인증정보 삭제 완료' : request.confirmedAt ? '자동 처리 중' : '인증 기록 저장 · 미확정'}
          {request.completedAt && (request.mailSentAt ? ' · 메일 발송 완료' : email ? ' · 발송 중' : ' · 메일 미신청')}</p>}
        </div>
      </details>
      <div className={'wn-shell wn-step-' + step}>
        {isApp ? <>
          <div className="wn-device-status" aria-hidden="true">
            <span>9:41</span><span className="wn-device-icons"><i className="wn-cellular" /><i className="wn-battery" /></span>
          </div>
          <header className={'wn-header wn-app-header ' + (step === 'more' ? 'wn-more-header' : '')}>
            {canGoBack && <button type="button" className="wn-icon" aria-label="이전 화면" onClick={back}><FiArrowLeft /></button>}
            <strong role={step === 'review' ? 'heading' : undefined} aria-level={step === 'review' ? 1 : undefined}>{titleByStep[step] || '회원 탈퇴·개인정보 파기'}</strong>
            {step === 'more' && <button type="button" className="wn-icon wn-settings-link" aria-label="설정" onClick={() => push('settings')}><img src={appSettingsIcon} width="24" height="24" alt="" /></button>}
          </header>
          <div ref={stage} className="wn-scroll">{screenContent}</div>
          {screenActions}
        </> : <>
          <header className="wn-header wn-web-header"><div className="wn-web-header-inner">
            <img src={logo} alt="굿닥" width="96" height="32" />
          </div></header>
          <div className="wn-web-main"><div className="wn-web-card">
            {canGoBack && <button type="button" className="wn-web-back" aria-label="이전 화면" onClick={back}><FiArrowLeft aria-hidden="true" /></button>}
            {screenContent}
            {screenActions}
            <footer className="wn-web-footer">
              <p>· <a href="https://link.goodoc.co.kr/privacy-policy-goodoc" target="_blank" rel="noreferrer">굿닥 개인정보 처리방침</a></p>
              <p>· 탈퇴·개인정보 파기 문의</p>
            </footer>
          </div></div>
        </>}
        {isApp && step === 'more' && <nav className="wn-app-tabs" aria-label="하단 메뉴">
          {[['홈', FiHome], ['건강관리', FiActivity], ['내 진료', FiFileText], ['더보기', FiMenu]].map(([label, Icon]) => {
            const TabIcon = Icon as typeof FiHome;
            return <div key={String(label)} className={label === '더보기' ? 'wn-current-tab' : ''}><TabIcon aria-hidden="true" /><span>{String(label)}</span></div>;
          })}
        </nav>}
      </div>
    </main>
  );
}
