import React, { useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft, FiCheck, FiChevronRight, FiClock, FiFileText,
  FiActivity, FiHome, FiMail, FiMenu, FiMoreHorizontal, FiRotateCcw,
  FiUser, FiAlertCircle,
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
  held: '진행 중인 예약 있음',
  empty: '계정·파기 대상 없음',
  ambiguous: '계정 연결 확인 필요',
  lookupError: '대상 조회 실패',
  runError: '파기 중 일시 오류',
} as const;

type Scenario = keyof typeof scenarios;
type Channel = 'web' | 'app';
type Step = 'more' | 'settings' | 'start' | 'login' | 'notice' | 'pass' | 'authFailed'
  | 'checking' | 'review' | 'scope' | 'email' | 'held' | 'empty' | 'ambiguous' | 'lookupError'
  | 'received' | 'runError' | 'done';

const emailAddress = 'sample@example.com';
const memberless: Scenario[] = ['guest', 'empty', 'ambiguous', 'lookupError'];
const finalSteps: Step[] = ['received', 'runError', 'done'];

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
      <h2>작성한 리뷰는 어떻게 처리되나요?</h2>
      <dl className="wn-review-rules">
        <div><dt>삭제되는 정보</dt><dd>작성자 이름·이메일 등 개인을 알아볼 수 있는 정보와 리뷰에 올린 사진을 삭제합니다. 리뷰에서 접수·예약·진료 기록으로 이어지는 연결도 끊습니다.</dd></div>
        <div><dt>남는 정보</dt><dd>작성자는 ‘탈퇴한 회원’으로 표시됩니다. 별점·선택형 평가·작성일과, 이름·연락처·방문일처럼 작성자를 알아볼 수 있는 내용을 지운 본문이 남을 수 있습니다.</dd></div>
      </dl>
      <p>누가 작성했는지 알아볼 수 있는 내용을 지우기 어려운 경우에는 리뷰를 삭제합니다.</p>
      <div className="wn-review-next">
        <h3>리뷰 전체를 삭제하고 싶으신가요?</h3>
        {channel === 'web' ? <>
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
        </> : <>
          <p>탈퇴 전에 ‘나의 리뷰’에서 <strong>⋯ → 삭제하기</strong>를 눌러 주세요. 삭제한 뒤 뒤로 가면 이 화면에서 계속할 수 있습니다.</p>
          <button className="wn-inline" type="button" onClick={onOpen}>나의 리뷰로 이동 <FiChevronRight aria-hidden="true" /></button>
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

function Status({ kind, title, children }: { kind: 'ok' | 'wait' | 'alert' | 'info'; title: string; children: React.ReactNode }) {
  const Icon = kind === 'ok' ? FiCheck : kind === 'wait' ? FiClock : kind === 'alert' ? FiAlertCircle : FiFileText;
  return (
    <section className="wn-status">
      <span className={'wn-result-icon wn-result-' + kind}><Icon aria-hidden="true" /></span>
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  );
}

export function WithdrawalPreview({ channel }: { channel: Channel }) {
  const isApp = channel === 'app';
  const [scenario, setScenario] = useState<Scenario>('member');
  const [fromWebReviewLink] = useState(
    () => isApp && new URLSearchParams(window.location.search).get('entry') === 'my-reviews'
  );
  const [signedIn, setSignedIn] = useState(isApp && !fromWebReviewLink);
  const [stack, setStack] = useState<Step[]>(fromWebReviewLink ? ['more', 'login'] : [isApp ? 'more' : 'start']);
  const [reviewAfterLogin, setReviewAfterLogin] = useState(fromWebReviewLink);
  const [agreed, setAgreed] = useState(false);
  const [readScope, setReadScope] = useState(false);
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [reviewDeleted, setReviewDeleted] = useState(false);
  const [authVerified, setAuthVerified] = useState(false);
  const [retried, setRetried] = useState(false);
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
  const back = () => setStack(previous => previous.length > 1 ? previous.slice(0, -1) : previous);

  function reset(nextSignedIn = isApp, nextScenario = scenario) {
    setScenario(nextScenario);
    setSignedIn(nextSignedIn && !memberless.includes(nextScenario));
    setStack([isApp ? 'more' : 'start']);
    setAgreed(false);
    setReadScope(false);
    setEmailConfirmed(false);
    setReviewDeleted(false);
    setAuthVerified(false);
    setReviewAfterLogin(false);
    setRetried(false);
    setMailPreview(false);
    if (demo.current) demo.current.open = false;
  }

  useEffect(() => {
    if (isApp) stage.current?.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, isApp]);

  useEffect(() => {
    if (step !== 'checking') return;
    const next: Step = ['held', 'empty', 'ambiguous', 'lookupError'].includes(scenario)
      ? scenario as Step
      : 'scope';
    const timeout = window.setTimeout(() => replace(next), 400);
    return () => window.clearTimeout(timeout);
  }, [step, scenario]);

  function beginLookup(replacing = false) {
    setReadScope(false);
    if (replacing) replace('checking');
    else push('checking');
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
    if (reviewAfterLogin) {
      setReviewAfterLogin(false);
      replace('review');
      return;
    }
    setScenario('member');
    setReadScope(false);
    setStack([isApp ? 'more' : 'start', 'notice']);
  }

  function confirm() {
    if (!readScope) return;
    if (isMember) push('email');
    else setStack(['received']);
  }

  function processRequest() {
    if (scenario === 'runError' && !retried) setStack(['runError']);
    else setStack(['done']);
  }

  const titleByStep: Partial<Record<Step, string>> = {
    more: '더보기', settings: '설정', login: '로그인', notice: '회원 탈퇴', pass: '본인확인',
    authFailed: '본인확인', checking: '처리 대상 확인', scope: '처리 대상 확인', review: '나의 리뷰',
    email: '결과 수신 이메일', received: '요청 접수', done: '처리 결과', runError: '처리 상태',
  };
  const scope = [
    ...(isMember ? [
      ['굿닥 계정과 앱 이용 정보', '계정과 프로필의 이름·연락처·이메일, 계정에 연결된 앱 이용 정보를 삭제합니다.'],
      ['등록 가족 프로필', '현재 계정에 등록된 가족 프로필과, 연결이 확인된 가족 기록의 개인정보를 삭제합니다.'],
    ] : []),
    ['접수·예약 개인정보', '접수·예약 기록에서 이름, 연락처, 생년월일 등 개인을 알아볼 수 있는 정보를 삭제합니다. 접수·예약 일시와 상태 등 병원 업무 이력은 남을 수 있습니다.'],
    ...(isMember ? [
      ['진료·조제 개인정보', '진료·조제 기록에서 연락처, 주소 등 파기 대상 개인정보와 개인 식별 연결을 제거합니다.'],
      ['저장된 결제수단', '등록한 카드·결제수단 연결을 삭제합니다. 보존이 필요한 결제 금액과 거래 이력은 정해진 기준으로 보관합니다.'],
    ] : []),
    ...(isMember ? [] : [['대리 접수 개인정보', '법정대리인으로 접수한 사실이 확인된 기록에서 가족의 파기 대상 개인정보를 삭제합니다.']]),
    ['병원 약관 동의', '확인된 병원 약관 동의를 철회하고, 동의서에 적힌 이름·연락처 원본을 삭제합니다. 동의·철회 이력은 정해진 기준으로 남을 수 있습니다.'],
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
            <GroupRow label={signedIn ? '회원 탈퇴' : '회원 탈퇴·개인정보 파기'} onClick={() => push(signedIn ? 'notice' : 'start')} />
          </section>
        </div>
      );
      break;
    case 'start':
      content = <>
        <h1>굿닥 회원 탈퇴 및 <br />개인정보 파기</h1>
        <p className="wn-intro">본인확인 후 처리할 정보를 확인할 수 있습니다. 가입된 굿닥 계정이 확인되면 회원 탈퇴를 포함한 처리 범위를 보여드립니다.</p>
        <section className="wn-panel wn-scope-panel"><h2>처리 범위</h2>
          <ul>
            <li>계정이 확인되면 계정과 이름·연락처·이메일 등 계정 정보를 삭제합니다.</li>
            <li>접수·예약·진료 기록에서 파기 대상 이름·연락처·생년월일 등을 삭제합니다. 병원·약국 업무 이력은 남을 수 있습니다.</li>
            <li>법정대리인으로 대리 접수한 기록이 확인되면 해당 가족의 파기 대상 개인정보도 삭제합니다.</li>
            <li>확인된 병원 약관 동의를 철회하고, 동의서에 적힌 이름·연락처 원본을 삭제합니다.</li>
          </ul>
        </section>
        {!isApp && <ReviewNotice channel={channel} onOpen={openReview} />}
        {signedIn && <p className="wn-session"><FiUser aria-hidden="true" /> 로그인된 계정으로 진행합니다.</p>}
        {!signedIn && <section className="wn-panel wn-notice-panel wn-privacy-panel">
          <h2>[본인확인을 위한 개인정보 수집 및 이용 동의]</h2>
          <div className="wn-privacy-items">
            <section><h3>1. 개인정보 수집 및 이용 목적</h3><p>요청자 본인확인, 대상 확인 및 요청 처리에 이용합니다.</p></section>
            <section><h3>2. 수집 및 이용 개인정보</h3><p>암호화된 이름·휴대전화번호·생년월일·성별, 동의 여부와 일시</p></section>
            <section><h3>3. 개인정보 수집 및 이용 보유 기간</h3><p>요청을 확정한 경우 처리 완료 후 파기합니다. 확정하지 않은 경우 인증 유효기간이 지나면 파기합니다.</p></section>
            <section><h3>4. 동의 거부 안내</h3><p>동의하지 않으면 이 화면에서 본인확인을 진행할 수 없습니다.</p></section>
          </div>
        </section>}
      </>;
      actions = signedIn ? primary('현재 계정으로 계속', () => push('notice')) : <>
        <label className="wn-check"><input type="checkbox" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
          <span><strong>[필수]</strong> 개인정보 수집·이용에 동의합니다.</span>
        </label>
        {primary('본인인증으로 계속', () => push('pass'), !agreed)}
        <button type="button" className="wn-text-button" onClick={openAccountLogin}>로그인해서 진행</button>
      </>;
      break;
    case 'login':
      content = <div className="wn-login">
        <img src={logo} alt="굿닥" width="104" />
        <h1>간편 로그인으로<br />더 다양한 서비스를 이용하세요.</h1>
        <p className="wn-intro">{reviewAfterLogin
          ? '로그인하면 나의 리뷰에서 작성한 리뷰를 확인하고 삭제할 수 있습니다.'
          : '로그인한 계정의 회원 탈퇴를 진행할 수 있습니다.'}</p>
      </div>;
      actions = <>
        <button type="button" className="wn-button wn-kakao" onClick={logIn}>카카오로 시작하기</button>
        <button type="button" className="wn-button wn-apple" onClick={logIn}>Apple로 시작하기</button>
        {!reviewAfterLogin && <button type="button" className="wn-text-button" onClick={() => replace('start')}>본인인증으로 진행</button>}
      </>;
      break;
    case 'notice':
      content = <div className="wn-member-notice">
        <h1>{isApp ? '탈퇴하기 전에 꼭 확인해 주세요.' : '회원 탈퇴 전에 확인해 주세요'}</h1>
        <section><h2>회원 탈퇴와 개인정보 파기</h2>
          <ol>
            <li>탈퇴하면 현재 계정을 사용할 수 없으며 복구할 수 없습니다.</li>
            <li>삭제되는 정보와 탈퇴 후 남는 항목을 다음 화면에서 확인해 주세요.</li>
          </ol>
        </section>
        {!reviewDeleted && <ReviewNotice channel={channel} onOpen={openReview} />}
        {reviewDeleted && <p className="wn-reviewed"><FiCheck aria-hidden="true" /> 작성한 리뷰를 삭제했습니다.</p>}
      </div>;
      actions = primary('처리 대상 확인', () => beginLookup());
      break;
    case 'pass':
      content = <Status kind="info" title="PASS 본인확인">예시 본인확인을 진행합니다.</Status>;
      actions = <>
        {primary('인증 성공', () => { setAuthVerified(true); beginLookup(true); })}
        {secondary('인증 실패', () => replace('authFailed'))}
      </>;
      break;
    case 'authFailed':
      content = <Status kind="alert" title="본인확인을 완료하지 못했어요">다시 본인확인을 진행해 주세요.</Status>;
      actions = primary('본인인증 다시 하기', () => replace('pass'));
      break;
    case 'checking':
      content = <Status kind="wait" title="처리할 정보를 확인하고 있어요">잠시만 기다려 주세요.</Status>;
      break;
    case 'scope':
      content = <>
        {authVerified && <p className="wn-verified"><FiCheck aria-hidden="true" /> 본인확인 완료</p>}
        <h1>{isMember ? (signedIn ? '회원 탈퇴와 파기 범위를 확인해 주세요' : '가입된 굿닥 계정이 확인되었습니다') : '파기할 개인정보를 확인해 주세요'}</h1>
        <p className="wn-intro">{isMember
          ? '요청을 확정하면 굿닥 계정이 삭제되고 회원 탈퇴가 진행됩니다. 아래 개인정보도 함께 파기되며 복구할 수 없습니다.'
          : '요청을 확정하면 아래 항목에 포함된 개인정보를 파기합니다. 파기한 개인정보는 복구할 수 없습니다.'}</p>
        <section className="wn-panel wn-scope-panel"><h2>처리할 항목</h2>
          <ul className="wn-scope-items">{scope.map(([label, description]) => (
            <li key={label}><FiCheck aria-hidden="true" /><div><strong>{label}</strong><p>{description}</p></div></li>
          ))}</ul>
        </section>
        {isMember && !reviewDeleted && <ReviewNotice channel={channel} onOpen={openReview} />}
        {isMember && reviewDeleted && <p className="wn-reviewed"><FiCheck aria-hidden="true" /> 작성한 리뷰를 삭제했습니다.</p>}
        <p className="wn-footnote">개인정보를 제거한 병원·약국의 업무 이력과 보존 대상 정보는 정해진 기준에 따라 남을 수 있습니다.</p>
      </>;
      actions = <>
        <label className="wn-check"><input type="checkbox" checked={readScope} onChange={event => setReadScope(event.target.checked)} />
          <span>{isMember ? '계정 탈퇴와 개인정보 파기 범위를 확인했습니다.' : '개인정보 파기 범위를 확인했습니다.'}</span>
        </label>
        {primary(isMember ? '다음 · 결과 수신 이메일 확인' : '개인정보 파기 요청', confirm, !readScope)}
        <button type="button" className="wn-text-button" onClick={() => reset(signedIn)}>돌아가기</button>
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
    case 'email':
      content = <>
        <h1>처리 결과를 받을<br />이메일을 확인해 주세요</h1>
        <p className="wn-intro">요청을 확정하면 회원 탈퇴와 개인정보 파기가 시작됩니다. 완료 결과는 아래 주소로 안내해 드립니다.</p>
        <section className="wn-panel wn-notice-panel wn-email"><FiMail aria-hidden="true" />{emailAddress}</section>
      </>;
      actions = <>
        <label className="wn-check"><input type="checkbox" checked={emailConfirmed} onChange={event => setEmailConfirmed(event.target.checked)} />
          <span>완료 메일을 받을 주소를 확인했습니다.</span>
        </label>
        {primary('회원 탈퇴 및 개인정보 파기 요청', () => setStack(['received']), !emailConfirmed)}
      </>;
      break;
    case 'held':
      content = <Status kind="wait" title="진행 중인 예약이 있어요">예약을 취소하거나 진료가 끝난 뒤 다시 시도해 주세요.</Status>;
      actions = primary('돌아가기', () => reset(signedIn));
      break;
    case 'empty':
      content = <Status kind="info" title="파기할 정보가 확인되지 않았어요">다른 정보로 이용하셨거나 확인이 더 필요하면 굿닥 고객지원에 문의해 주세요.</Status>;
      actions = primary('확인', () => reset(signedIn));
      break;
    case 'ambiguous':
      content = <Status kind="info" title="계정을 추가로 확인해 주세요">로그인하면 현재 계정의 탈퇴와 정보 파기를 진행할 수 있습니다.</Status>;
      actions = <>{primary('로그인해서 진행', openAccountLogin)}{secondary('돌아가기', () => reset(false))}</>;
      break;
    case 'lookupError':
      content = <Status kind="alert" title="처리 대상을 확인하지 못했어요">일시적인 오류가 발생했습니다. 잠시 뒤 다시 시도해 주세요.</Status>;
      actions = <>{primary('다시 조회', () => beginLookup(true))}{secondary('돌아가기', () => reset(signedIn))}</>;
      break;
    case 'received':
      content = <Status kind="wait" title="요청이 접수되었습니다">{isMember
        ? '확인하신 범위에 따라 처리하고 있습니다. 회원 탈퇴가 완료되면 확인하신 이메일 주소로 안내해 드리겠습니다.'
        : '확인하신 범위에 따라 개인정보를 처리하고 있습니다. 이 화면에서 처리 결과를 확인할 수 있습니다.'}</Status>;
      actions = primary('처리 결과 확인 (시안)', processRequest);
      break;
    case 'runError':
      content = <Status kind="alert" title="요청을 처리하고 있어요">일시적인 오류가 발생해 기존 요청을 다시 처리합니다. 같은 요청을 추가로 접수하실 필요는 없습니다.</Status>;
      actions = primary('재처리 결과 확인 (시안)', () => { setRetried(true); setStack(['done']); });
      break;
    case 'done':
      content = <>
        <Status kind="ok" title={isMember ? '회원 탈퇴 및 개인정보 파기가 완료되었습니다' : '개인정보 파기가 완료되었습니다'}>
          {isMember ? '확인하신 이메일 주소로 처리 결과를 안내했습니다.' : '확정하신 범위의 개인정보를 처리했습니다.'}
        </Status>
        <section className="wn-panel wn-completion">
          <div><FiCheck aria-hidden="true" /> 요청 범위의 개인정보 처리 완료</div>
          {authVerified && <div><FiCheck aria-hidden="true" /> 본인확인 정보 파기 완료</div>}
          {isMember && <div><FiMail aria-hidden="true" /> 완료 메일 발송 완료</div>}
        </section>
        {isMember && <button type="button" className="wn-inline wn-mail-link" onClick={() => setMailPreview(value => !value)} aria-expanded={mailPreview}>
          {mailPreview ? '완료 메일 닫기' : '완료 메일 미리보기'}
        </button>}
        {mailPreview && <section className="wn-panel wn-notice-panel">
          <h2>[굿닥] 회원 탈퇴가 완료되었습니다</h2>
          <p className="wn-footnote">받는 사람 {emailAddress}</p>
          <p>안녕하세요, 굿닥입니다. 요청하신 회원 탈퇴와 개인정보 파기가 완료되었습니다. 그동안 굿닥을 이용해 주셔서 감사합니다.</p>
        </section>}
      </>;
      actions = primary('처음으로', () => reset(false));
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
          <select aria-label="상황" value={scenario} onChange={event => reset(isApp && event.target.value === 'member', event.target.value as Scenario)}>
            {Object.entries(scenarios).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label><span>접속</span><select aria-label="접속" value={signedIn ? 'in' : 'out'} onChange={event => reset(event.target.value === 'in', event.target.value === 'in' && memberless.includes(scenario) ? 'member' : scenario)}>
          <option value="in">로그인</option><option value="out">로그아웃</option>
        </select></label>
        <button type="button" className="wn-demo-reset" aria-label="시안 초기화" onClick={() => reset(isApp, 'member')}><FiRotateCcw aria-hidden="true" /></button>
        <p>가상 데이터와 모의 인증으로 동작합니다.</p>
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
