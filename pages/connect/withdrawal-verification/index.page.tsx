import React, { useEffect, useRef, useState } from 'react';

type VerificationState = 'ready' | 'pending' | 'success' | 'failure';
type DemoResult = 'success' | 'failure';

const logo = require('../../../assets/curation-price/goodoc-logo.svg');
const checkboxOff = require('../../../assets/withdrawal-verification/checkbox-off.svg');
const checkboxStyle = { '--wv-checkbox-off': `url("${checkboxOff.replace(/"/g, '%22')}")` } as React.CSSProperties;
const resultType = 'pass-preview-result';
const previewTimeoutMs = 120_000;
const noticeCacheKey = 'withdrawal-notice-v6-agreed';
const scopeCacheKey = 'withdrawal-scope-v6-agreed';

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

function WithdrawalNotice({ revised }: { revised: boolean }) {
  return (
    <>
      <h1 id="wv-scope-title">굿닥 회원 탈퇴 및<br />개인정보 파기를 위한 본인인증</h1>
      <p className="wv-intro wva-intro">
        안녕하세요, 굿닥입니다.<br />
        PASS를 통해 본인 인증하시면 굿닥에서 회원탈퇴와 개인정보 파기를 진행하고 이메일 또는 문자로 결과를 통지해드립니다.
      </p>
      <section className="wva-panel wva-scope wv-scope-list" aria-labelledby="wv-notice-title">
        <h2 id="wv-notice-title">처리 범위</h2>
        {revised ? (
          <ul>
            <li>굿닥 회원인 경우 탈퇴와 함께 계정을 삭제하고, 앱 이용 정보와 가족 프로필에 담긴 개인정보를 파기합니다.</li>
            <li>회원 여부와 관계없이 PASS로 확인한 이름·휴대전화번호·생년월일 등을 대조해 본인의 접수·예약·진료 기록에 담긴 개인정보를 파기합니다.</li>
            <li>법정대리인으로 자녀 등 가족의 접수·예약을 대신한 이력이 확인되면 해당 기록에 담긴 가족의 개인정보도 파기합니다. 비회원도 포함됩니다.</li>
            <li>굿닥에서 직접 동의했거나 가족의 법정대리인으로 동의한 병원 약관은 동의 철회와 동의서에 적힌 이름·연락처 원본 파기를 함께 신청합니다.</li>
          </ul>
        ) : (
          <ul>
            <li>회원: 회원 탈퇴와 개인정보 파기</li>
            <li>비회원: 병원 접수·예약에 사용된 이름·휴대전화번호 등 개인정보 파기</li>
          </ul>
        )}
      </section>
      <section className="wva-panel wva-privacy wv-scope-privacy" aria-labelledby="wv-privacy-title">
        <h2 id="wv-privacy-title">[본인확인을 위한 개인정보 수집 및 이용 동의]</h2>
        <h3>1. 개인정보 수집 및 이용 목적</h3>
        <p>요청자 본인 확인, 회원 탈퇴 및 개인정보 파기 요청을 위한 대조, 처리 및 결과 안내에 이용합니다.</p>
        <h3>2. 수집 및 이용 개인정보</h3>
        <p>암호화된 이름, 암호화된 휴대전화번호, 암호화된 생년월일, 암호화된 성별, 동의여부와 일시</p>
        <h3>3. 개인정보 수집 및 이용 보유 기간</h3>
        <p>탈퇴 및 파기 작업에 대한 결과 통지 후 즉시 파기<br />(탈퇴 및 파기 요청일로부터 최대 10영업일 내 통지 후 즉시 파기)</p>
        <h3>4. 동의 거부 안내</h3>
        <p>이용자께서는 동의를 거부할 권리가 있습니다. 다만, 탈퇴 및 개인정보 파기 작업을 위해서는 본 동의가 필요하며, 동의 거부 시 상세 내역 열람이 어렵습니다.</p>
      </section>
    </>
  );
}

function VerificationPage({ revised }: { revised: boolean }) {
  const agreementKey = revised ? scopeCacheKey : noticeCacheKey;
  const [state, setState] = useState<VerificationState>('ready');
  const [agreed, setAgreed] = useState(() => getCachedAgreement(agreementKey));
  const isScopePage = state === 'ready' || state === 'pending';
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state === 'success' || state === 'failure') {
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
        setAgreed(false);
      }
      setState(result);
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
  }, [state, agreementKey]);

  function startVerification() {
    if (!agreed) return;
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
      <main className="wv-main">
        {state === 'success' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인이 완료되었습니다</h1>
            <section className="wva-panel wva-scope" aria-label="처리 안내">
              <h2>회원 탈퇴·개인정보 파기 요청이 접수되었습니다</h2>
              <p>개인정보에 대한 처리 결과는 이메일 또는 문자로 안내해 드리겠습니다.</p>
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

        {isScopePage && (
          <div className="wv-notice-content">
            <WithdrawalNotice revised={revised} />

            <div className="wva-actions wv-scope-actions" style={checkboxStyle}>
              <label className="wv-agreement">
                <input type="checkbox" required checked={agreed} disabled={state === 'pending'}
                  onChange={event => {
                    const checked = event.target.checked;
                    setAgreed(checked);
                    cacheAgreement(agreementKey, checked);
                  }} />
                <span>{revised
                  ? '[필수] 처리 범위를 읽었으며, 개인정보 수집·이용 방식에 동의합니다.'
                  : '안내를 읽었으며 개인정보 수집·이용에 동의합니다.'}</span>
              </label>
              <button className="wv-primary" type="button" onClick={startVerification} disabled={!agreed}>
                {state === 'pending' ? 'PASS 창 다시 보기' : '본인인증 진행'}
              </button>
              {state === 'pending' && <p className="wv-pending" role="status">PASS 본인확인 결과를 기다리고 있습니다.</p>}
            </div>
          </div>
        )}

        <footer className="wva-contact">
          <p>· <a href="https://link.goodoc.co.kr/privacy-policy-goodoc" target="_blank" rel="noreferrer">굿닥 개인정보 처리방침</a></p>
          <p>· 탈퇴·개인정보 파기 문의: <a href="tel:1661-8173">1661-8173</a> / <a href="mailto:privacy@goodoc.co.kr">privacy@goodoc.co.kr</a></p>
          <p className="wv-preview-note">검토용 시안 · 가상 PASS 사용 · 실제 접수 없음</p>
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
