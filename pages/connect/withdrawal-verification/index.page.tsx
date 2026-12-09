import React, { useEffect, useRef, useState } from 'react';

type VerificationState = 'ready' | 'pending' | 'success' | 'failure';
type DemoResult = 'success' | 'failure';

const resultType = 'pass-preview-result';
const previewTimeoutMs = 120_000;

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

function VerificationPage() {
  const [state, setState] = useState<VerificationState>('ready');
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state === 'success' || state === 'failure') heading.current?.focus();
  }, [state]);

  useEffect(() => {
    if (state !== 'pending') return;

    function finish(result: DemoResult) {
      popup.current?.close();
      popup.current = null;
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
  }, [state]);

  function startVerification() {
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
        <span className="wv-brand">goodoc</span>
      </header>
      <main className="wv-main">
        {state === 'success' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인이 완료되었습니다</h1>
            <section className="wv-card" aria-label="처리 안내">
              <p>이번 일로 불편과 걱정을 드린 점 진심으로 사과드립니다.</p>
              <p className="wv-status">처리 결과는 이메일로 안내해 드리겠습니다.</p>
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
            <h1>회원 탈퇴·개인정보 파기 본인확인</h1>
            <p className="wv-intro">요청을 처리하기 위해 휴대전화로 본인확인을 진행해 주세요.</p>
            <section className="wv-card" aria-label="휴대전화 본인확인">
              <p>PASS에서 본인확인을 마치면 이 화면으로 돌아옵니다.</p>
              <button className="wv-primary" type="button" onClick={startVerification}>
                {state === 'pending' ? 'PASS 창 다시 보기' : '본인확인하기'}
              </button>
              {state === 'pending' && <p className="wv-pending" role="status">PASS 본인확인 결과를 기다리고 있습니다.</p>}
            </section>
          </>
        )}

        <p className="wv-preview-note">검토용 시안입니다. 실제 인증이나 요청 처리는 진행되지 않습니다.</p>
      </main>
    </div>
  );
}

export default function WithdrawalVerification() {
  const isPopup = new URLSearchParams(window.location.search).get('preview') === 'pass' && window.opener;
  return isPopup ? <PassPreviewPopup /> : <VerificationPage />;
}
