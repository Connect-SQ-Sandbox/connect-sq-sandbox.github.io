import React, { useEffect, useRef, useState } from 'react';

type Step = 'notice' | 'authenticating' | 'failure' | 'verified';
type PassResult = 'success' | 'failure' | 'cancel';

const messageType = 'privacy-access-pass-preview';
const passTimeoutMs = 120_000;

function PassPopup() {
  function sendResult(result: PassResult) {
    const targetOrigin = window.location.protocol === 'file:' ? '*' : window.location.origin;
    window.opener?.postMessage({ type: messageType, result }, targetOrigin);
  }

  return (
    <main className="wv-page wv-popup" lang="ko">
      <div className="wv-popup-card">
        <h1>가상 PASS 본인확인</h1>
        <p>체험할 인증 결과를 선택해 주세요.</p>
        <button className="wv-primary" type="button" onClick={() => sendResult('success')}>
          인증 성공
        </button>
        <button className="wv-secondary" type="button" onClick={() => sendResult('failure')}>
          인증 실패
        </button>
        <button className="wv-secondary" type="button" onClick={() => sendResult('cancel')}>
          인증 취소
        </button>
      </div>
    </main>
  );
}

function VerificationNotice() {
  return (
    <>
      <div className="wv-intro wva-intro">
        <p>이번 개인정보 유출로 불편과 걱정을 드린 점 진심으로 사과드립니다.</p>
        <p>PASS로 본인확인을 완료하시면, 신청하신 개인정보 유출 상세 내역 열람에 대해 이메일로 안내해 드리겠습니다.</p>
      </div>

      <section className="wva-panel wva-scope" aria-labelledby="wva-scope-title">
        <h2 id="wva-scope-title">본인확인 대상</h2>
        <p>상세 정보 열람을 신청해 주신 분들을 대상으로 정보 열람 진행을 도와드리고 있습니다.</p>
      </section>

      <section className="wva-panel wva-privacy" aria-labelledby="wva-privacy-title">
        <h2 id="wva-privacy-title">본인확인 정보 수집·이용</h2>
        <dl>
          <div>
            <dt>목적</dt>
            <dd>사고 시점 기록 열람 요청 처리 및 결과 안내</dd>
          </div>
          <div>
            <dt>항목</dt>
            <dd>이름, 휴대전화번호, 생년월일, 성별, 연계정보(CI), 동의 여부와 일시</dd>
          </div>
        </dl>
        <h2>본인확인 정보 보관 및 파기</h2>
        <p>본인확인을 위해 수집한 개인정보는 고객님의 열람 요청을 처리하고 최종 결과를 안내할 때까지 보유·이용합니다. 최종 안내가 완료되면 지체 없이 파기합니다.</p>
        <h2>동의 거부 안내</h2>
        <p>동의를 거부하실 수 있습니다. 이 웹에서 본인확인을 하려면 동의가 필요합니다. 다른 신청 방법은 굿닥 고객지원에서 안내받으실 수 있습니다.</p>
      </section>
    </>
  );
}

function AccessVerification() {
  const [step, setStep] = useState<Step>('notice');
  const [agreed, setAgreed] = useState(false);
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step !== 'authenticating') {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [step]);

  useEffect(() => {
    if (step !== 'authenticating') return;

    function finish(result: PassResult) {
      popup.current?.close();
      popup.current = null;
      if (result === 'success') {
        setAgreed(false);
        setStep('verified');
      } else {
        setStep('failure');
      }
    }

    function receiveResult(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== popup.current) return;
      if (event.data?.type !== messageType) return;

      const result: unknown = event.data.result;
      if (result === 'success' || result === 'failure' || result === 'cancel') finish(result);
    }

    window.addEventListener('message', receiveResult);
    const timeout = window.setTimeout(() => finish('failure'), passTimeoutMs);
    const closed = window.setInterval(() => {
      if (popup.current?.closed) finish('cancel');
    }, 300);

    return () => {
      window.removeEventListener('message', receiveResult);
      window.clearTimeout(timeout);
      window.clearInterval(closed);
      popup.current?.close();
      popup.current = null;
    };
  }, [step]);

  function authenticate() {
    if (!agreed) return;
    if (popup.current && !popup.current.closed) {
      popup.current.focus();
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('preview', 'pass');
    popup.current = window.open(url.href, '_blank', 'popup,width=420,height=500');
    setStep(popup.current ? 'authenticating' : 'failure');
  }

  function startOver() {
    setAgreed(false);
    setStep('notice');
  }

  return (
    <div className="wv-page wva-page" lang="ko">
      <header className="wv-header">
        <span className="wv-brand">goodoc</span>
        <span className="wva-preview">검토용 시안 · 가상 PASS</span>
      </header>

      <main className="wv-main">
        {(step === 'notice' || step === 'authenticating') && (
          <>
            <h1 ref={heading} tabIndex={-1}>굿닥 개인정보 유출 내역 상세 열람을 위한 본인인증</h1>
            <VerificationNotice />
            <label className="wv-agreement">
              <input
                type="checkbox"
                checked={agreed}
                disabled={step === 'authenticating'}
                onChange={event => setAgreed(event.currentTarget.checked)}
              />
              <span>안내 내용을 읽었으며 개인정보 수집·이용에 동의합니다.</span>
            </label>
            <button className="wv-primary" type="button" onClick={authenticate} disabled={!agreed}>
              {step === 'authenticating' ? 'PASS 창 다시 보기' : '본인인증 진행'}
            </button>
            {step === 'authenticating' && (
              <p className="wv-pending" role="status">PASS 본인확인 결과를 기다리고 있습니다.</p>
            )}
          </>
        )}

        {step === 'failure' && (
          <>
            <button className="wva-back" type="button" onClick={() => setStep('notice')}>
              ← 이전으로
            </button>
            <h1 ref={heading} tabIndex={-1}>본인확인을 완료하지 못했습니다</h1>
            <p className="wv-intro">안내 화면에서 다시 시도해 주세요.</p>
            <button className="wv-primary" type="button" onClick={startOver}>처음으로</button>
          </>
        )}

        {step === 'verified' && (
          <>
            <h1 ref={heading} tabIndex={-1}>본인확인이 완료되었습니다</h1>
            <p className="wv-intro">개인정보 유출로 걱정을 드리고, 본인확인까지 부탁드리게 되어 진심으로 죄송합니다.</p>
            <section className="wva-panel wva-scope" aria-labelledby="wva-next-title">
              <h2 id="wva-next-title">열람 안내 메일</h2>
              <p>고객님의 개인정보 열람 신청을 처음 접수한 날부터 <strong>10영업일 이내</strong>에 열람 방법과 이후 절차를 안내해 드리겠습니다.</p>
              <p>안내 메일은 신청하실 때 확인한 이메일 주소로 보내드리며, 발신 주소는 굿닥 공식 도메인(<strong>@goodoc.co.kr</strong>)을 사용합니다.</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function PrivacyAccessVerification() {
  const isPassPopup = new URLSearchParams(window.location.search).get('preview') === 'pass' && window.opener;
  return isPassPopup ? <PassPopup /> : <AccessVerification />;
}
