import React, { useEffect, useRef, useState } from 'react';

const sampleRequests = new Map([
  ['01000000101', '회원 탈퇴'],
  ['01000000102', '개인정보 파기'],
]);
const unregisteredSample = '01000000999';
const sampleCode = '123456';
const carriers = ['SKT', 'KT', 'LG U+', '알뜰폰'];
const steps = ['전화번호 확인', '본인인증', '접수 완료'];

function digits(value: string, length: number) {
  return value.replace(/[^0-9]/g, '').slice(0, length);
}

function formatPhone(number: string) {
  return [number.slice(0, 3), number.slice(3, 7), number.slice(7)].filter(Boolean).join('-');
}

function StepList({ current }: { current: number }) {
  return (
    <ol className="wv-steps" aria-label="진행 단계">
      {steps.map((label, index) => (
        <li key={label} data-state={index < current ? 'done' : index === current ? 'current' : 'next'}
            aria-current={index === current ? 'step' : undefined}>
          <span className="wv-step-number" aria-hidden="true">{index < current ? '✓' : index + 1}</span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export default function WithdrawalVerification() {
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [carrier, setCarrier] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const requestKind = sampleRequests.get(phone);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (codeSent) codeInput.current?.focus();
  }, [codeSent]);

  function selectSample(number: string) {
    setPhone(number);
    setMessage('');
  }

  function checkPhone(event: React.FormEvent) {
    event.preventDefault();
    if (!/^010[0-9]{8}$/.test(phone)) {
      setMessage('휴대전화번호 11자리를 확인해 주세요.');
      return;
    }
    if (!requestKind) {
      setMessage('입력하신 번호로 진행할 수 없습니다. 요청할 때 사용한 번호를 확인해 주세요.');
      return;
    }
    setMessage('');
    setStep(1);
  }

  function clearVerification() {
    setCarrier('');
    setCode('');
    setCodeSent(false);
    setMessage('');
    setNotice('');
  }

  function returnToPhone(clearPhone = false) {
    clearVerification();
    if (clearPhone) setPhone('');
    setStep(0);
  }

  function requestCode() {
    if (!carrier) {
      setMessage('통신사를 선택해 주세요.');
      return;
    }
    setMessage('');
    setCode('');
    setCodeSent(true);
    setNotice(`테스트 인증번호 ${sampleCode}을 입력해 주세요.`);
    if (codeSent) codeInput.current?.focus();
  }

  function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    if (!codeSent) {
      requestCode();
      return;
    }
    if (code !== sampleCode) {
      setMessage('인증번호가 일치하지 않습니다. 번호를 확인하거나 다시 발급해 주세요.');
      return;
    }
    if (!requestKind) {
      returnToPhone();
      return;
    }
    clearVerification();
    setStep(2);
  }

  return (
    <div className="wv-page">
      <header className="wv-header">
        <div className="wv-container wv-header-row">
          <a className="wv-brand" href="../index.html" aria-label="Sandbox Connect 홈">
            <span className="wv-brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>플랫폼 <span className="wv-brand-divider" /> 개인정보 요청</span>
          </a>
          <span className="wv-preview">검토용 프로토타입</span>
        </div>
      </header>
      <main className="wv-container wv-main">
        <aside className="wv-intro">
          <div className="wv-mark" aria-hidden="true"><span /></div>
          <h1>탈퇴·정보 파기<br />{' '}요청 확인</h1>
          <p>이미 탈퇴 또는 개인정보 파기를 요청하셨다면, 본인인증을 완료해 주세요.</p>
          <StepList current={step} />
        </aside>

        <div className="wv-flow">
          <section className="wv-card" aria-labelledby="wv-current-heading">
            {step === 0 && (
              <>
                <h2 ref={heading} tabIndex={-1} id="wv-current-heading">휴대전화번호 확인</h2>
                <p className="wv-description">요청하실 때 사용한 휴대전화번호를 입력해 주세요.</p>
                <form className="wv-form" onSubmit={checkPhone} noValidate>
                  <label className="wv-label" htmlFor="wv-phone">휴대전화번호</label>
                  <input id="wv-phone" type="tel" inputMode="numeric" autoComplete="off"
                    value={formatPhone(phone)} placeholder="010-0000-0000"
                    aria-invalid={Boolean(message)} aria-describedby={message ? 'wv-error' : undefined}
                    onChange={event => { setPhone(digits(event.target.value, 11)); setMessage(''); }} />
                  {message && <p id="wv-error" className="wv-error" role="alert">{message}</p>}
                  <button className="wv-primary" type="submit">전화번호 확인 <span aria-hidden="true">→</span></button>
                </form>
              </>
            )}
            {step === 1 && (
              <>
                <h2 ref={heading} tabIndex={-1} id="wv-current-heading">NICE 본인인증</h2>
                <p className="wv-description">요청하신 분이 맞는지 휴대전화로 확인해 주세요.</p>
                <dl className="wv-phone-summary"><dt>확인한 번호</dt><dd>{phone.slice(0, 3)}-****-{phone.slice(-4)}</dd></dl>
                <form className="wv-form wv-auth-form" onSubmit={verifyCode} noValidate>
                  <fieldset className="wv-carriers" aria-describedby={message && !codeSent ? 'wv-error' : undefined}>
                    <legend className="wv-label">통신사</legend>
                    <div className="wv-carrier-options">
                      {carriers.map(option => (
                        <label key={option}>
                          <input type="radio" name="carrier" value={option} checked={carrier === option}
                            onChange={() => {
                              setCarrier(option); setMessage(''); setCode(''); setCodeSent(false); setNotice('');
                            }} />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {codeSent && (
                    <div className="wv-code-area">
                      <div className="wv-code-heading">
                        <label className="wv-label" htmlFor="wv-code">인증번호</label>
                        <button type="button" className="wv-text-button" onClick={requestCode}>다시 발급</button>
                      </div>
                      <input id="wv-code" ref={codeInput} type="text" inputMode="numeric" autoComplete="off"
                        value={code} placeholder="숫자 6자리" aria-invalid={Boolean(message)}
                        aria-describedby={message ? 'wv-error' : 'wv-notice'}
                        onChange={event => { setCode(digits(event.target.value, 6)); setMessage(''); }} />
                    </div>
                  )}
                  {message && <p id="wv-error" className="wv-error" role="alert">{message}</p>}
                  {!message && notice && <p id="wv-notice" className="wv-notice" role="status">{notice}</p>}
                  <button className="wv-primary" type="submit">{codeSent ? '인증 완료' : '인증번호 받기'} <span aria-hidden="true">→</span></button>
                </form>
                <button type="button" className="wv-link" onClick={() => returnToPhone()}>인증 취소하고 돌아가기</button>
              </>
            )}
            {step === 2 && (
              <div className="wv-complete">
                <span className="wv-success-mark" aria-hidden="true" />
                <h2 ref={heading} tabIndex={-1} id="wv-current-heading">{requestKind} 요청이<br />접수되었습니다</h2>
                <p className="wv-description">본인인증이 완료되었습니다.<br />처리 결과는 요청하실 때 남긴 이메일로 안내해 드립니다.</p>
                <div className="wv-result"><span>처리 상태</span><strong>접수 완료</strong></div>
                <button className="wv-secondary" type="button" onClick={() => returnToPhone(true)}>처음으로</button>
              </div>
            )}
          </section>
          <aside className="wv-demo" aria-label="테스트 안내">
            <strong>테스트 데이터</strong>
            {step === 0 ? (
              <>
                <p>실제 개인정보 대신 예시 번호를 사용해 주세요.</p>
                <div className="wv-samples">
                  <button type="button" onClick={() => selectSample('01000000101')}>등록 · 탈퇴</button>
                  <button type="button" onClick={() => selectSample('01000000102')}>등록 · 정보 파기</button>
                  <button type="button" onClick={() => selectSample(unregisteredSample)}>미등록 번호</button>
                </div>
              </>
            ) : step === 1 ? (
              <p>인증번호 받기를 누르면 화면에 테스트 번호가 표시됩니다. 실제 문자는 발송되지 않습니다.</p>
            ) : (
              <p>테스트 접수가 완료되었습니다. 실제 요청이나 이메일 발송은 발생하지 않습니다.</p>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
