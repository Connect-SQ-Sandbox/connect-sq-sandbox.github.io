import React, { useEffect, useRef, useState } from 'react';

type VerificationState = 'ready' | 'pending' | 'email' | 'success' | 'failure';
type DemoResult = 'success' | 'failure';

const logo = require('../../../assets/curation-price/goodoc-logo.svg');
const resultType = 'pass-preview-result';
const previewTimeoutMs = 120_000;
const noticeCacheKey = 'withdrawal-notice-v4-agreed';

function getCachedAgreement() {
  try {
    return window.sessionStorage.getItem(noticeCacheKey) === 'yes';
  } catch {
    return false;
  }
}

function cacheAgreement(agreed: boolean) {
  try {
    if (agreed) window.sessionStorage.setItem(noticeCacheKey, 'yes');
    else window.sessionStorage.removeItem(noticeCacheKey);
  } catch {
    // The checkbox can still be used when session storage is disabled.
  }
}

function PassPreviewPopup() {
  function finish(result: DemoResult) {
    window.opener?.postMessage({ type: resultType, result }, window.location.origin);
  }

  return (
    <main className="wv-page wv-popup" lang="ko">
      <div className="wv-popup-card">
        <h1>PASS 본인확인</h1>
        <p>테스트할 인증 결과를 선택해 주세요.</p>
        <button className="wv-primary" type="button" onClick={() => finish('success')}>
          인증 성공
        </button>
        <button className="wv-secondary" type="button" onClick={() => finish('failure')}>
          인증 실패
        </button>
      </div>
    </main>
  );
}

function ResultEmailForm({ onComplete }: { onComplete: () => void }) {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email.trim());
  const showError = touched && !valid;

  return (
    <form className="wv-email-form" autoComplete="off" noValidate onSubmit={event => {
      event.preventDefault();
      if (valid) onComplete();
    }}>
      <label htmlFor="wv-result-email">이메일 주소</label>
      <p id="wv-email-guide">회원 탈퇴·개인정보 파기 결과를 받으실 이메일 주소를 입력해 주세요.</p>
      <input id="wv-result-email" type="email" placeholder="example@email.com" autoCapitalize="none"
        spellCheck={false} required maxLength={254} value={email} onChange={event => setEmail(event.target.value)}
        onBlur={() => setTouched(true)} aria-invalid={showError}
        aria-describedby={showError ? 'wv-email-guide wv-email-error' : 'wv-email-guide'} />
      {showError && <p id="wv-email-error" role="alert">
        {email.trim() ? '이메일 주소를 올바른 형식으로 입력해 주세요.' : '이메일 주소를 입력해 주세요.'}
      </p>}
      <button type="submit" className="wv-primary" disabled={!valid}>확인</button>
    </form>
  );
}

function VerificationPage() {
  const [state, setState] = useState<VerificationState>('ready');
  const [agreed, setAgreed] = useState(getCachedAgreement);
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state === 'email' || state === 'success' || state === 'failure') heading.current?.focus();
  }, [state]);

  useEffect(() => {
    if (state !== 'pending') return;

    function finish(result: DemoResult) {
      popup.current?.close();
      popup.current = null;
      if (result === 'success') {
        cacheAgreement(false);
        setAgreed(false);
      }
      setState(result === 'success' ? 'email' : 'failure');
    }

    function readResult(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== popup.current) return;
      if (event.data?.type !== resultType) return;

      const result: unknown = event.data.result;
      if (result === 'success' || result === 'failure') finish(result);
    }

    window.addEventListener('message', readResult);
    const responseTimeout = window.setTimeout(() => finish('failure'), previewTimeoutMs);
    const closeCheck = window.setInterval(() => {
      if (popup.current?.closed) finish('failure');
    }, 300);

    return () => {
      window.removeEventListener('message', readResult);
      window.clearInterval(closeCheck);
      window.clearTimeout(responseTimeout);
    };
  }, [state]);

  function startVerification() {
    if (!agreed) return;
    if (popup.current && !popup.current.closed) {
      popup.current.focus();
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('preview', 'pass');
    popup.current = window.open(url.href, '_blank', 'popup,width=430,height=500');
    setState(popup.current ? 'pending' : 'failure');
  }

  return (
    <div className="wv-page" lang="ko">
      <header className="wv-header">
        <img src={logo} width="100" alt="굿닥" />
      </header>
      <main className="wv-main">
        {state === 'email' && (
          <>
            <h1 ref={heading} tabIndex={-1}>처리 결과를 받을 이메일 주소</h1>
            <ResultEmailForm onComplete={() => setState('success')} />
          </>
        )}
        {state === 'success' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인이 완료되었습니다</h1>
            <section className="wv-card" aria-label="처리 안내">
              <p>이번 일로 불편과 걱정을 드린 점 진심으로 사과드립니다.</p>
              <p className="wv-status">개인정보에 대한 처리 결과는 이메일로 안내해 드리겠습니다.</p>
              <p className="wv-thanks">감사합니다.</p>
            </section>
          </>
        )}

        {state === 'failure' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인을 완료하지 못했습니다</h1>
            <section className="wv-card" aria-label="재시도 안내">
              <p>PASS의 본인확인 결과를 확인하지 못했습니다. 팝업이 열리는지 확인한 후 다시 시도해 주세요.</p>
              <button className="wv-primary" type="button" onClick={startVerification}>
                다시 시도
              </button>
            </section>
          </>
        )}

        {(state === 'ready' || state === 'pending') && (
          <>
            <h1>굿닥 회원 탈퇴 및 개인정보 파기를 위한 본인인증</h1>
            <p className="wv-intro">PASS로 본인확인을 마친 뒤 회원 탈퇴·개인정보 파기 결과를 받으실 이메일 주소를 입력해 주세요.</p>

            <section className="wv-card" aria-labelledby="wv-notice-title">
              <h2 id="wv-notice-title">탈퇴 및 개인정보 파기 안내</h2>
              <dl className="wv-notice">
                <div>
                  <dt>굿닥 회원이신 경우</dt>
                  <dd>굿닥 회원 탈퇴와 파기 대상 개인정보 처리가 함께 진행됩니다.</dd>
                </div>
                <div>
                  <dt>굿닥 회원이 아니신 경우</dt>
                  <dd>굿닥을 통한 병원 접수·예약에 사용된 이름, 휴대전화번호 등 파기 대상 개인정보를 삭제합니다.</dd>
                </div>
                <div>
                  <dt>유지되는 기록</dt>
                  <dd>병원·약국의 업무 이력은 유지합니다. 병원 동의 응답과 법령에 따라 보존하는 정보는 해당 기준에 따라 관리합니다.</dd>
                </div>
              </dl>
            </section>

            <section className="wv-card" aria-labelledby="wv-privacy-title">
              <h2 id="wv-privacy-title">본인확인을 위한 개인정보 수집 및 이용 동의</h2>
              <dl className="wv-notice">
                <div>
                  <dt>1. 개인정보 수집 및 이용 목적</dt>
                  <dd>탈퇴·개인정보 파기 요청 접수, 본인과 처리 대상 확인, 요청 처리 및 결과 안내</dd>
                </div>
                <div>
                  <dt>2. 수집 및 이용 개인정보</dt>
                  <dd>암호화된 이름, 암호화된 휴대전화번호, 암호화된 생년월일, 암호화된 성별, 암호화된 이메일 주소, 동의 여부와 일시</dd>
                </div>
                <div>
                  <dt>3. 개인정보 수집 및 이용 보유 기간</dt>
                  <dd>수집한 날부터 요청 처리와 최종 결과 안내를 마칠 때까지 보관합니다. 먼저 필요가 없어진 정보는 그때 지체 없이 파기합니다. 법령상 보존 의무가 있는 정보는 정해진 기간 동안 분리 보관합니다.</dd>
                </div>
                <div>
                  <dt>4. 동의 거부 안내</dt>
                  <dd>동의를 거부할 수 있습니다. 동의하지 않으면 이 화면에서 PASS 본인확인을 진행할 수 없으며, 굿닥 고객지원으로 요청하실 수 있습니다.</dd>
                </div>
              </dl>
              <a className="wv-policy-link" href="https://link.goodoc.co.kr/privacy-policy-goodoc" target="_blank" rel="noreferrer">
                굿닥 개인정보 처리방침
              </a>
              <label className="wv-agreement">
                <input type="checkbox" checked={agreed} disabled={state === 'pending'}
                  onChange={event => {
                    const checked = event.target.checked;
                    setAgreed(checked);
                    cacheAgreement(checked);
                  }} />
                <span>안내 내용을 읽었으며 개인정보 수집·이용에 동의합니다.</span>
              </label>
              <button className="wv-primary" type="button" onClick={startVerification} disabled={!agreed}>
                {state === 'pending' ? 'PASS 창 다시 보기' : '본인인증 진행'}
              </button>
              {state === 'pending' && <p className="wv-pending" role="status">PASS 본인확인 결과를 기다리고 있습니다.</p>}
            </section>
          </>
        )}

        <p className="wv-preview-note">검토용 시안입니다. 실제 인증과 요청 처리는 진행되지 않습니다. 시안에는 테스트 이메일을 사용해 주세요.</p>
      </main>
    </div>
  );
}

export default function WithdrawalVerification() {
  const isPopup = new URLSearchParams(window.location.search).get('preview') === 'pass' && window.opener;
  return isPopup ? <PassPreviewPopup /> : <VerificationPage />;
}
