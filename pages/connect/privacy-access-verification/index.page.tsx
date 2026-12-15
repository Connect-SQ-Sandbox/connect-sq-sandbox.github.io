import React, { useEffect, useRef, useState } from 'react';

type Step = 'notice' | 'authenticating' | 'failure' | 'request' | 'success' | 'timeout';
const logo = require('../../../assets/curation-price/goodoc-logo.svg');
const preview = new URLSearchParams(window.location.search).get('preview');
const initialStep: Step = preview === 'request' || preview === 'success' || preview === 'timeout' ? preview : 'notice';
const requestLimit = 250;
type PassResult = 'success' | 'failure' | 'cancel';

const messageType = 'privacy-access-pass-preview';
const passTimeoutMs = 120_000;

function PassPopup({ onResult }: { onResult?: (result: PassResult) => void }) {
  function sendResult(result: PassResult) {
    if (onResult) return onResult(result);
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
        <p>PASS로 본인확인을 마친 뒤 안내를 받으실 이메일 주소와 열람 요청 내용을 입력해 주세요.</p>
      </div>

      <section className="wva-panel wva-scope" aria-labelledby="wva-scope-title">
        <h2 id="wva-scope-title">처리 범위</h2>
        <p>이번 사고와 관련해 고객님 본인의 유출 상세 내역 열람 요청을 처리합니다.</p>
      </section>

      <section className="wva-panel wva-privacy" aria-labelledby="wva-privacy-title">
        <h2 id="wva-privacy-title">[본인확인을 위한 개인정보 수집 및 이용 동의]</h2>
        <h2>1. 개인정보 수집 및 이용 목적</h2>
        <p>요청자 본인 확인, 사고 대응기록과의 대조, 열람 요청 처리 및 결과 안내에 이용합니다.</p>
        <h2>2. 수집 및 이용 개인정보</h2>
        <p>암호화된 이름, 암호화된 휴대전화번호, 암호화된 생년월일, 암호화된 성별, 암호화된 CI, 암호화된 이메일 주소, 동의 여부와 일시</p>
        <h2>3. 개인정보 수집 및 이용 보유 기간</h2>
        <p>본인확인을 위해 수집한 개인정보는 고객님의 열람 요청을 처리하고 최종 결과를 안내할 때까지 보유·이용합니다. 최종 안내가 완료되면 지체 없이 파기합니다.</p>
        <h2>4. 동의 거부 안내</h2>
        <p>동의를 거부하실 수 있습니다. 다만, 동의하지 않으시면 이 페이지에서 상세 내역 열람을 진행하기 어렵습니다.</p>
      </section>
    </>
  );
}

function RequestForm({ onComplete }: { onComplete: () => void }) {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [requestTouched, setRequestTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const requestLength = Array.from(requestText).length;
  const tooLong = requestLength > requestLimit;
  const isBlank = !requestText.trim();
  const requestError = tooLong ? `요청 내용을 ${requestLimit}자 이내로 줄여 주세요.`
    : requestTouched && isBlank ? '열람 요청 내용을 입력해 주세요.' : '';
  const validEmail = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email.trim());
  const showError = touched && !validEmail;
  const canSubmit = validEmail && !isBlank && !tooLong && !sending;

  useEffect(() => {
    if (!sending) return;
    const timer = window.setTimeout(onComplete, 650);
    return () => window.clearTimeout(timer);
  }, [sending, onComplete]);

  return (
    <form noValidate autoComplete="off" onSubmit={event => {
      event.preventDefault();
      if (canSubmit) setSending(true);
    }}>
      <p className="wv-intro wva-intro">이번 개인정보 유출로 고객님께 심려를 끼쳐 드린 점 진심으로 사과드립니다.</p>
      <div className="wva-field">
        <label htmlFor="wva-email">이메일 주소</label>
        <p id="wva-email-guide">상세 내역을 받아보실 이메일 주소를 입력해 주세요.</p>
        <input id="wva-email" type="email" autoCapitalize="none" spellCheck={false}
          placeholder="example@email.com" value={email} required disabled={sending}
          aria-invalid={showError} aria-describedby={showError ? 'wva-email-error' : 'wva-email-guide'}
          onChange={event => setEmail(event.currentTarget.value)}
          onBlur={() => setTouched(true)} />
        {showError && <p id="wva-email-error" role="alert">
          {email.trim() ? '이메일 주소를 올바른 형식으로 입력해 주세요.' : '이메일 주소를 입력해 주세요.'}
        </p>}
      </div>
      <div className="wva-field">
        <label htmlFor="wva-request">열람 요청 내용</label>
        <p id="wva-request-guide">열람을 원하시는 내역을 자유롭게 적어 주세요. 주민등록번호 등 추가 개인정보는 입력하지 말아 주세요.</p>
        <textarea id="wva-request" rows={4} required disabled={sending} value={requestText}
          placeholder="예) 이번에 유출된 병원 접수 내역과 리뷰를 확인하고 싶습니다."
          aria-invalid={!!requestError} aria-describedby="wva-request-guide wva-request-count wva-request-error"
          onChange={event => setRequestText(event.currentTarget.value)}
          onBlur={() => setRequestTouched(true)} />
        <div className="wva-feedback">
          <p id="wva-request-error" role="alert">{requestError}</p>
          <p id="wva-request-count">{requestLength} / {requestLimit}자</p>
        </div>
      </div>
      <div className="wva-actions">
        <button type="submit" className="wv-primary" disabled={!canSubmit} aria-live="polite">
          {sending ? '요청을 전송하고 있습니다' : '상세 내역 요청'}
        </button>
      </div>
    </form>
  );
}

function ContactFooter() {
  return (
    <footer className="wva-contact">
      <p>· 사고 경위와 대응 조치는 굿닥 공식 <a href="https://goodoc.io/notices?id=4" target="_blank" rel="noreferrer">공지사항</a>에서 확인하실 수 있습니다.</p>
      <p>· 문의: 주식회사 굿닥 IT Security (<a href="tel:1661-8173">1661-8173</a> / <a href="mailto:privacy@goodoc.co.kr">privacy@goodoc.co.kr</a>)</p>
    </footer>
  );
}

function AccessVerification() {
  const [step, setStep] = useState<Step>(initialStep);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const popup = useRef<Window | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step !== 'authenticating') {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [step]);

  function finish(result: PassResult) {
    popup.current?.close();
    popup.current = null;
    if (result === 'success') {
      setAgreed(false);
      setStep('request');
    } else {
      setStep('failure');
    }
  }

  useEffect(() => {
    if (step !== 'authenticating' || !popup.current) return;

    function receiveResult(event: MessageEvent) {
      const expectedOrigin = window.location.protocol === 'file:' ? 'null' : window.location.origin;
      if (event.origin !== expectedOrigin || event.source !== popup.current) return;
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

    if (window.matchMedia('(max-width: 640px)').matches) {
      window.scrollTo(0, 0);
      setStep('authenticating');
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('preview', 'pass');
    popup.current = window.open(url.href, '_blank', 'popup,width=420,height=500');
    setStep(popup.current ? 'authenticating' : 'failure');
  }

  function startOver() {
    setAgreed(false);
    setSimulateTimeout(false);
    setStep('notice');
  }

  if (step === 'authenticating' && !popup.current) return <PassPopup onResult={finish} />;

  return (
    <div className="wv-page wva-page" lang="ko">
      <header className="wv-header">
        <img src={logo} width="100" alt="굿닥" />
        {step === 'request' ? (
          <select className="wva-preview" aria-label="시안 요청 결과 선택" value={simulateTimeout ? 'timeout' : 'success'}
            onChange={event => setSimulateTimeout(event.currentTarget.value === 'timeout')}>
            <option value="success">시안 설정 · 정상 응답</option>
            <option value="timeout">시안 설정 · 응답 없음</option>
          </select>
        ) : <span className="wva-preview">검토용 시안 · 가상 PASS</span>}
      </header>

      <main className="wv-main">
        {(step === 'notice' || step === 'authenticating') && (
          <>
            <h1 ref={heading} tabIndex={-1}>굿닥 개인정보 유출 내역 상세 열람을 위한 본인인증</h1>
            <VerificationNotice />
            <div className="wva-actions">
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
            </div>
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

        {step === 'request' && (
          <>
            <h1 ref={heading} tabIndex={-1}>개인정보 유출 상세 내역 요청서</h1>
            <RequestForm onComplete={() => setStep(simulateTimeout ? 'timeout' : 'success')} />
          </>
        )}

        {step === 'success' && (
          <>
            <h1 ref={heading} tabIndex={-1}>상세 내역 열람 요청이 접수되었습니다</h1>
            <div className="wv-intro wva-intro">
              <p>이번 개인정보 유출로 고객님께 불편과 걱정을 끼쳐 드린 점 깊이 사과드립니다.</p>
              <p>굿닥은 개인정보 보호 절차를 다시 점검하고 보안 조치를 강화하겠습니다. 번거로우신 가운데 본인확인과 요청서 작성에 협조해 주셔서 감사합니다.</p>
            </div>
            <section className="wva-panel wva-scope" aria-labelledby="wva-next-title">
              <h2 id="wva-next-title">열람 방법을 이메일로 안내해 드리겠습니다</h2>
              <p>고객님의 열람 요청을 처음 접수한 날부터 <strong>10영업일 이내</strong>에 열람하실 수 있는 내역과 확인 방법을 안내해 드리겠습니다.</p>
              <p>안내 메일은 요청서에 입력하신 이메일 주소로 보내드립니다. 발신 주소의 도메인이 굿닥 공식 도메인(<strong>goodoc.co.kr</strong>)인지 확인해 주세요.</p>
            </section>
          </>
        )}

        {step === 'timeout' && (
          <>
            <h1 ref={heading} tabIndex={-1}>요청 접수 여부를 확인하지 못했습니다</h1>
            <div className="wv-intro wva-intro">
              <p>서버에서 응답을 받지 못했습니다. 요청 과정에서 다시 불편을 끼쳐 드려 진심으로 죄송합니다.</p>
              <p>잠시 후 처음부터 다시 시도해 주세요. 같은 문제가 계속되면 아래 문의처로 연락해 주시기 바랍니다.</p>
            </div>
            <div className="wva-actions">
              <button className="wv-primary" type="button" onClick={startOver}>처음으로</button>
            </div>
          </>
        )}
        <ContactFooter />
      </main>
    </div>
  );
}

export default function PrivacyAccessVerification() {
  const isPassPopup = preview === 'pass' && window.opener;
  return isPassPopup ? <PassPopup /> : <AccessVerification />;
}
