import React, { useEffect, useRef, useState } from 'react';

type VerificationState = 'ready' | 'pending' | 'email' | 'success' | 'failure';
type DemoResult = 'success' | 'failure';

const logo = require('../../../assets/curation-price/goodoc-logo.svg');
const checkboxOff = require('../../../assets/withdrawal-verification/checkbox-off.svg');
const checkboxStyle = { '--wv-checkbox-off': `url("${checkboxOff.replace(/"/g, '%22')}")` } as React.CSSProperties;
const resultType = 'pass-preview-result';
const previewTimeoutMs = 120_000;
const noticeCacheKey = 'withdrawal-notice-v5-agreed';
const scopeCacheKey = 'withdrawal-scope-v4-requested';
const familyCacheKey = 'withdrawal-scope-v4-family';
const privacyCacheKey = 'withdrawal-scope-v4-agreed';

function getCachedAgreement(key: string) {
  try {
    return window.sessionStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}

function cacheAgreement(key: string, agreed: boolean) {
  try {
    if (agreed) window.sessionStorage.setItem(key, 'yes');
    else window.sessionStorage.removeItem(key);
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
    <form autoComplete="off" noValidate onSubmit={event => {
      event.preventDefault();
      if (valid) onComplete();
    }}>
      <div className="wva-field">
        <label htmlFor="wv-result-email">이메일 주소</label>
        <p id="wv-email-guide">회원 탈퇴·개인정보 파기 결과를 받으실 이메일 주소를 입력해 주세요.</p>
        <input id="wv-result-email" type="email" placeholder="example@email.com" autoCapitalize="none"
          spellCheck={false} required maxLength={254} value={email} onChange={event => setEmail(event.target.value)}
          onBlur={() => setTouched(true)} aria-invalid={showError}
          aria-describedby={showError ? 'wv-email-guide wv-email-error' : 'wv-email-guide'} />
        {showError && <p id="wv-email-error" role="alert">
          {email.trim() ? '이메일 주소를 올바른 형식으로 입력해 주세요.' : '이메일 주소를 입력해 주세요.'}
        </p>}
      </div>
      <button type="submit" className="wv-primary" disabled={!valid}>확인</button>
    </form>
  );
}

function OriginalNotice() {
  return (
    <>
      <h1>굿닥 회원 탈퇴 및 개인정보 파기를 위한 본인인증</h1>
      <div className="wv-intro wva-intro">
        <p>PASS로 본인확인을 완료하신 뒤 이메일 주소를 입력해 주세요. 회원 탈퇴 및 개인정보 파기 결과를 입력하신 주소로 안내해 드리겠습니다.</p>
      </div>

      <section className="wva-panel wva-scope" aria-labelledby="wv-notice-title">
        <h2 id="wv-notice-title">처리 범위</h2>
        <p><strong>회원</strong>은 회원 탈퇴와 파기 대상 개인정보 처리를 진행합니다.</p>
        <p><strong>비회원</strong>은 병원 접수·예약에 사용된 이름·휴대전화번호 등 파기 대상 개인정보를 처리합니다.</p>
        <p>병원·약국 업무 이력은 유지하며, 병원 동의 응답과 법령상 보존 대상은 해당 기준에 따라 관리합니다.</p>
      </section>

      <section className="wva-panel wva-privacy" aria-labelledby="wv-privacy-title">
        <h2 id="wv-privacy-title">[본인확인을 위한 개인정보 수집 및 이용 동의]</h2>
        <h3>1. 개인정보 수집 및 이용 목적</h3>
        <p>회원 탈퇴·개인정보 파기 요청자의 본인 확인, 처리 대상 대조, 요청 처리 및 결과 안내에 이용합니다.</p>
        <h3>2. 수집 및 이용 개인정보</h3>
        <p>암호화된 이름, 암호화된 휴대전화번호, 암호화된 생년월일, 암호화된 성별, 암호화된 이메일 주소, 동의 여부와 일시</p>
        <h3>3. 개인정보 수집 및 이용 보유 기간</h3>
        <p>요청 처리와 최종 결과 안내에 필요한 기간 동안 보관합니다. 필요가 없어진 정보는 지체 없이 파기하며, 법령상 보존 의무가 있는 정보는 해당 기간 동안 분리 보관합니다.</p>
        <h3>4. 동의 거부 안내</h3>
        <p>동의를 거부하실 수 있습니다. 동의하지 않으시면 이 화면에서 본인확인을 진행할 수 없으며, 굿닥 고객지원으로 탈퇴·개인정보 파기를 요청하실 수 있습니다.</p>
      </section>
    </>
  );
}

function RequestScope() {
  return (
    <>
      <h1 id="wv-scope-title">굿닥 회원 탈퇴 및<br />개인정보 파기를 위한 본인인증</h1>
      <p className="wv-intro wva-intro">
        안녕하세요, 굿닥입니다.<br />
        아래 내용을 확인한 후 PASS로 본인인증을 해 주세요. 처리 결과는 인증 후 입력하신 이메일로 안내해 드립니다.
      </p>

      <section className="wva-panel wva-scope wv-scope-list" aria-labelledby="wv-notice-title">
        <h2 id="wv-notice-title">처리 범위</h2>
        <ul>
          <li>
            <strong>회원 탈퇴</strong>
            굿닥 회원인 경우 탈퇴와 함께 계정을 삭제합니다. 앱 이용 중 수집한 개인정보와 계정에 등록한 가족 프로필의 개인정보도 파기합니다.
          </li>
          <li>
            <strong>본인의 접수·예약·진료 정보</strong>
            회원 여부와 관계없이 PASS로 확인한 이름·휴대전화번호·생년월일 등을 대조해 본인의 기록을 찾습니다. 확인된 기록에 담긴 개인정보를 파기합니다.
          </li>
          <li>
            <strong>자녀 등 가족의 정보</strong>
            굿닥에서 법정대리인으로 자녀나 가족의 접수·예약을 대신한 이력이 확인되면, 해당 기록에 담긴 가족의 개인정보도 파기합니다. 비회원도 포함됩니다.
          </li>
          <li>
            <strong>병원 약관 동의 철회</strong>
            굿닥에서 직접 동의했거나 가족의 법정대리인으로 동의한 병원 약관이 대상입니다. 동의 철회와 동의서에 적힌 이름·연락처 원본 파기를 함께 신청합니다.
          </li>
        </ul>
        <p className="wv-scope-note">굿닥이 보관하는 정보에만 적용됩니다. 요청 처리 이력과 일부 결제 증빙은 별도로 보관합니다.</p>
      </section>
      <section id="wv-privacy-notice" className="wva-panel wva-privacy wv-scope-privacy" aria-labelledby="wv-privacy-title">
        <h2 id="wv-privacy-title">[본인확인을 위한 개인정보 수집 및 이용 동의]</h2>
        <h3>1. 개인정보 수집 및 이용 목적</h3>
        <p>요청자 본인과 처리 대상을 확인하고, 요청을 처리한 뒤 결과를 안내하는 데 이용합니다.</p>
        <h3>2. 수집 및 이용 개인정보</h3>
        <p>이름, 휴대전화번호, 생년월일, 성별, 이메일 주소(모두 암호화) 및 동의 여부와 일시</p>
        <h3>3. 개인정보 보유 및 이용 기간</h3>
        <p>요청 처리와 결과 안내에 필요한 기간까지 보관하고, 필요가 없어진 정보는 지체 없이 파기합니다.</p>
        <h3>4. 동의 거부 안내</h3>
        <p>동의를 거부하실 수 있습니다. 동의하지 않으시면 이 페이지에서 본인인증을 진행할 수 없으며, 고객지원에 문의하실 수 있습니다.</p>
      </section>
    </>
  );
}

function VerificationPage({ revised }: { revised: boolean }) {
  const agreementKey = revised ? privacyCacheKey : noticeCacheKey;
  const [state, setState] = useState<VerificationState>('ready');
  const [agreed, setAgreed] = useState(() => getCachedAgreement(agreementKey));
  const [requested, setRequested] = useState(() => revised && getCachedAgreement(scopeCacheKey));
  const [familyAgreed, setFamilyAgreed] = useState(() => revised && getCachedAgreement(familyCacheKey));
  const isScopePage = revised && (state === 'ready' || state === 'pending');
  const readyToVerify = agreed && (!revised || (requested && familyAgreed));
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state === 'email' || state === 'success' || state === 'failure') {
      heading.current?.focus();
      window.scrollTo(0, 0);
    }
  }, [state]);

  useEffect(() => {
    if (state !== 'pending') return;

    function finish(result: DemoResult) {
      popup.current?.close();
      popup.current = null;
      if (result === 'success') {
        cacheAgreement(agreementKey, false);
        if (revised) {
          cacheAgreement(scopeCacheKey, false);
          cacheAgreement(familyCacheKey, false);
        }
        setFamilyAgreed(false);
        setRequested(false);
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
  }, [state, agreementKey, revised]);

  function startVerification() {
    if (!readyToVerify) return;
    if (popup.current && !popup.current.closed) {
      popup.current.focus();
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('preview', 'pass');
    url.hash = '';
    popup.current = window.open(url.href, '_blank', 'popup,width=430,height=500');
    setState(popup.current ? 'pending' : 'failure');
  }

  return (
    <div className={`wv-page wva-page wv-withdrawal${isScopePage ? ' wv-request-page' : ''}`} lang="ko">
      <header className="wv-header wv-demo-header">
        <a href="https://goodoc.io/info"><img src={logo} width="96" height="32" alt="굿닥" /></a>
        {state === 'ready' ? (
          <select className="wva-preview" aria-label="검토용 시안 선택"
            value={revised ? 'scope' : 'original'}
            onChange={event => {
              const url = new URL(window.location.href);
              url.searchParams.set('preview', event.target.value);
              url.hash = '';
              window.location.replace(url.href);
            }}>
            <option value="original">검토용 · 기존안</option>
            <option value="scope">검토용 · 변경안</option>
          </select>
        ) : <span className="wva-preview">검토용 · 실제 접수 없음</span>}
      </header>
      <main className={state === 'email' ? 'wv-main wv-email-stage' : 'wv-main'}>
        {state === 'email' && (
          <>
            <h1 ref={heading} tabIndex={-1}>처리 결과를 받을 이메일 주소</h1>
            <p className="wv-intro wva-intro">본인확인이 완료되었습니다. 입력하신 주소로 요청 처리 결과를 안내해 드리겠습니다.</p>
            <ResultEmailForm onComplete={() => setState('success')} />
          </>
        )}
        {state === 'success' && (
          <>
            <h1 ref={heading} tabIndex={-1}>{revised ? '요청이 접수되었습니다' : '본인확인이 완료되었습니다'}</h1>
            <section className="wva-panel wva-scope" aria-label="처리 안내">
              <h2>{revised ? '신청하신 내용을 확인한 뒤 처리하겠습니다.' : '회원 탈퇴·개인정보 파기 요청이 접수되었습니다'}</h2>
              <p>개인정보에 대한 처리 결과는 이메일로 안내해 드리겠습니다.</p>
            </section>
          </>
        )}

        {state === 'failure' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인을 완료하지 못했습니다</h1>
            <p className="wv-intro wva-intro">PASS에서 본인확인 결과를 받지 못했습니다. 팝업이 열리는지 확인한 후 다시 시도해 주세요.</p>
            <div className="wva-actions">
              <button className="wv-primary" type="button" onClick={startVerification}>
                다시 시도
              </button>
            </div>
          </>
        )}

        {(state === 'ready' || state === 'pending') && (
          <div className="wv-notice-content">
            {revised ? <RequestScope /> : <OriginalNotice />}

            <div className={revised ? 'wva-actions wv-scope-actions' : 'wva-actions'}
              style={revised ? checkboxStyle : undefined}>
              {revised && (
                <label className="wv-agreement">
                  <input type="checkbox" required checked={requested} disabled={state === 'pending'}
                    onChange={event => {
                      setRequested(event.target.checked);
                      cacheAgreement(scopeCacheKey, event.target.checked);
                    }} />
                  <span><strong>[필수]</strong> 본인 정보 파기와 병원 약관 동의 철회를 요청합니다. 회원인 경우 탈퇴도 요청합니다.</span>
                </label>
              )}
              {revised && (
                <label className="wv-agreement">
                  <input type="checkbox" required checked={familyAgreed} disabled={state === 'pending'}
                    onChange={event => {
                      setFamilyAgreed(event.target.checked);
                      cacheAgreement(familyCacheKey, event.target.checked);
                    }} />
                  <span><strong>[필수]</strong> 법정대리인으로 자녀 등 가족을 대신해 접수한 적이 있다면, 해당 가족의 개인정보도 함께 파기하는 데 동의합니다.</span>
                </label>
              )}
              <div className="wv-consent-line">
                <label className="wv-agreement">
                  <input type="checkbox" required checked={agreed} disabled={state === 'pending'}
                    onChange={event => {
                      const checked = event.target.checked;
                      setAgreed(checked);
                      cacheAgreement(agreementKey, checked);
                    }} />
                  <span>{revised ? <strong>[필수] </strong> : '안내를 읽었으며 '}개인정보 수집·이용에 동의합니다.</span>
                </label>
                {revised && <a href="#wv-privacy-notice" aria-label="개인정보 수집·이용 안내 보기">보기</a>}
              </div>
              <button className="wv-primary" type="button" onClick={startVerification} disabled={!readyToVerify}>
                {state === 'pending' ? 'PASS 창 다시 보기' : '본인인증 진행'}
              </button>
              {state === 'pending' && <p className="wv-pending" role="status">PASS 본인확인 결과를 기다리고 있습니다.</p>}
            </div>
          </div>
        )}

        <footer className="wva-contact">
          <p>· <a href="https://link.goodoc.co.kr/privacy-policy-goodoc" target="_blank" rel="noreferrer">굿닥 개인정보 처리방침</a></p>
          <p>· 탈퇴·개인정보 파기 문의: <a href="tel:1661-8173">1661-8173</a> / <a href="mailto:privacy@goodoc.co.kr">privacy@goodoc.co.kr</a></p>
          <p className="wv-preview-note">검토용 시안 · 가상 PASS 및 테스트 이메일 사용</p>
        </footer>
      </main>
    </div>
  );
}

export default function WithdrawalVerification() {
  const preview = new URLSearchParams(window.location.search).get('preview');
  if (preview === 'pass' && window.opener) return <PassPreviewPopup />;
  return <VerificationPage revised={preview === 'scope'} />;
}
