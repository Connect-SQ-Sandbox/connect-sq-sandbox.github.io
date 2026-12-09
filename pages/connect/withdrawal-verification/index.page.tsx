import React, { useEffect, useRef, useState } from 'react';

const sampleRequests = new Map([
  ['01000000101', '회원 탈퇴'],
  ['01000000102', '개인정보 파기'],
]);
const unregisteredSample = '01000000999';
const sampleCode = '123456';
const carriers = [
  { label: 'SKT', termsCode: 'skm' },
  { label: 'KT', termsCode: 'ktm' },
  { label: 'LG U+', termsCode: 'lgm' },
  { label: 'SKT 알뜰폰', termsCode: 'skm', mvno: true },
  { label: 'KT 알뜰폰', termsCode: 'ktm', mvno: true },
  { label: 'LG U+ 알뜰폰', termsCode: 'lgm', mvno: true },
];
type Carrier = (typeof carriers)[number];
const steps = ['전화번호 확인', '본인인증', '접수 완료'];

// The demo mirrors the existing web's required terms. In a hosted CheckPlus integration, the NICE
// page owns consent and reports the verification result to the server.
const niceTerms = [
  { id: '01', label: '개인정보 수집/이용 동의' },
  { id: '02', label: '고유식별정보 처리 동의' },
  { id: '03', label: '통신사 이용약관 동의' },
  { id: '04', label: '서비스 이용약관 동의' },
];
const mvnoTerm = { id: '05', label: '개인정보 제3자 제공 동의' };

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
          {label}
        </li>
      ))}
    </ol>
  );
}

export default function WithdrawalVerification() {
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [carrier, setCarrier] = useState<Carrier | null>(null);
  const [checkedTerms, setCheckedTerms] = useState<string[]>([]);
  const [viewedTerm, setViewedTerm] = useState<{ label: string; url: string } | null>(null);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [message, setMessage] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const termDialog = useRef<HTMLDialogElement>(null);
  const requestKind = sampleRequests.get(phone);
  const requiredTerms = carrier?.mvno ? [...niceTerms, mvnoTerm] : niceTerms;
  const canRequestCode = Boolean(carrier) && requiredTerms.every(term => checkedTerms.includes(term.id));

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (codeSent) codeInput.current?.focus();
  }, [codeSent]);
  useEffect(() => {
    const dialog = termDialog.current;
    if (viewedTerm && dialog && !dialog.open) dialog.showModal();
  }, [viewedTerm]);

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

  function clearCode() {
    setCode('');
    setCodeSent(false);
    setMessage('');
  }

  function selectCarrier(option: Carrier | null) {
    setCarrier(option);
    setCheckedTerms([]);
    clearCode();
  }

  function toggleTerm(id: string, checked: boolean) {
    setCheckedTerms(previous => checked ? [...previous, id] : previous.filter(term => term !== id));
    clearCode();
  }

  function returnToPhone(clearPhone = false) {
    selectCarrier(null);
    if (clearPhone) setPhone('');
    setStep(0);
  }

  function requestCode() {
    if (!canRequestCode) return;
    setMessage('');
    setCode('');
    setCodeSent(true);
    if (codeSent) codeInput.current?.focus();
  }

  function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    if (!canRequestCode) return;
    if (!codeSent) {
      requestCode();
      return;
    }
    if (code !== sampleCode) {
      setMessage('인증번호가 일치하지 않습니다. 번호를 확인하거나 다시 발급해 주세요.');
      return;
    }
    selectCarrier(null);
    setStep(2);
  }

  return (
    <div className="wv-page" lang="ko">
      <div className="wv-shell">
        <header className="wv-header">
          <span className="wv-brand">굿닥</span>
          <span className="wv-preview">테스트 화면</span>
        </header>
        <main className="wv-main">
          <StepList current={step} />

          {step === 0 && (
            <>
              <div className="wv-intro">
                <h1>탈퇴·개인정보 파기<br />요청 확인</h1>
                <p>안녕하세요, 굿닥입니다.<br />이용에 불편을 드려 송구합니다.</p>
              </div>
              <p className="wv-guide">이미 탈퇴 또는 개인정보 파기를 요청하셨다면, 요청할 때 사용한 휴대전화번호로 본인인증을 진행해 주세요.</p>
              <form className="wv-form" onSubmit={checkPhone} noValidate>
                <label className="wv-label" htmlFor="wv-phone">휴대전화번호</label>
                <input id="wv-phone" type="tel" inputMode="numeric" autoComplete="off"
                  value={formatPhone(phone)} placeholder="010-0000-0000"
                  aria-invalid={Boolean(message)} aria-describedby={message ? 'wv-error' : 'wv-demo'}
                  onChange={event => { setPhone(digits(event.target.value, 11)); setMessage(''); }} />
                {message && <p id="wv-error" className="wv-error" role="alert">{message}</p>}
                <button className="wv-primary" type="submit">전화번호 확인</button>
              </form>
              <aside className="wv-demo" aria-label="테스트 안내">
                <p id="wv-demo">실제 개인정보 대신 테스트 번호를 사용해 주세요.</p>
                <div className="wv-samples">
                  {[
                    { number: '01000000101', label: '등록 · 탈퇴' },
                    { number: '01000000102', label: '등록 · 정보 파기' },
                    { number: unregisteredSample, label: '미등록 번호' },
                  ].map(sample => (
                    <button key={sample.number} type="button" onClick={() => { setPhone(sample.number); setMessage(''); }}>
                      {sample.label}
                    </button>
                  ))}
                </div>
              </aside>
            </>
          )}

          {step === 1 && (
            <>
              <h1 ref={heading} tabIndex={-1}>NICE 본인인증</h1>
              <p className="wv-description">통신사를 선택하고 필수 약관에 동의해 주세요.</p>
              <dl className="wv-phone-summary"><dt>확인한 번호</dt><dd>{phone.slice(0, 3)}-****-{phone.slice(-4)}</dd></dl>
              <form className="wv-form wv-auth-form" onSubmit={verifyCode} noValidate>
                <fieldset className="wv-carriers">
                  <legend className="wv-label">통신사</legend>
                  <div className="wv-carrier-options">
                    {carriers.map(option => (
                      <label key={option.label}>
                        <input type="radio" name="carrier" value={option.label} checked={carrier === option}
                          onChange={() => selectCarrier(option)} />
                        <span>{option.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {carrier && (
                  <fieldset className="wv-terms">
                    <legend className="wv-label">본인인증 필수 동의</legend>
                    <div className="wv-term-list">
                      {requiredTerms.map(term => (
                        <div className="wv-term-row" key={term.id}>
                          <label>
                            <input type="checkbox" checked={checkedTerms.includes(term.id)}
                              onChange={event => toggleTerm(term.id, event.target.checked)} />
                            <span><strong>필수</strong> {term.label}</span>
                          </label>
                          <button type="button" className="wv-term-view" aria-haspopup="dialog"
                            aria-label={`${term.label} 내용 보기`}
                            onClick={() => setViewedTerm({
                              label: term.label,
                              url: `https://cert.vno.co.kr/app/agree/app_agree_m_${carrier.termsCode}.jsp?gubun=${term.id}`,
                            })}>보기</button>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                )}
                {codeSent && (
                  <div className="wv-code-area">
                    <div className="wv-code-heading">
                      <label className="wv-label" htmlFor="wv-code">인증번호</label>
                      <button type="button" className="wv-text-button" onClick={requestCode}>다시 발급</button>
                    </div>
                    <input id="wv-code" ref={codeInput} type="text" inputMode="numeric" autoComplete="off"
                      value={code} placeholder="숫자 6자리" aria-invalid={Boolean(message)}
                      aria-describedby={message ? 'wv-error wv-demo-code' : 'wv-demo-code'}
                      onChange={event => { setCode(digits(event.target.value, 6)); setMessage(''); }} />
                    {message && <p id="wv-error" className="wv-error" role="alert">{message}</p>}
                    <p id="wv-demo-code" className="wv-notice" role="status">테스트 인증번호 <strong>{sampleCode}</strong></p>
                  </div>
                )}
                <button className="wv-primary" type="submit" disabled={!canRequestCode}>
                  {codeSent ? '인증 완료' : '인증번호 받기'}
                </button>
              </form>
              <button type="button" className="wv-link" onClick={() => returnToPhone()}>인증 취소하고 돌아가기</button>
              <p className="wv-demo wv-demo-note">가상 인증 화면입니다. 실제 인증 문자 발송 없이 체험할 수 있습니다.</p>
            </>
          )}

          {step === 2 && (
            <div className="wv-complete">
              <span className="wv-success-mark" aria-hidden="true" />
              <h1 ref={heading} tabIndex={-1}>{requestKind} 요청이<br />접수되었습니다</h1>
              <p className="wv-description">
                본인인증이 완료되었습니다.<br />
                굿닥에서 요청하실 때 남긴 이메일로 처리 결과를 안내해 드리겠습니다.
              </p>
              <p className="wv-description">이번 일로 불편을 드린 점 진심으로 사과드립니다.</p>
              <div className="wv-result"><span>처리 상태</span><strong>접수 완료</strong></div>
              <button className="wv-secondary" type="button" onClick={() => returnToPhone(true)}>처음으로</button>
              <p className="wv-demo wv-demo-note">가상 접수 화면입니다. 실제 요청 접수와 이메일 발송 없이 체험할 수 있습니다.</p>
            </div>
          )}
        </main>
        {viewedTerm && (
          <dialog ref={termDialog} className="wv-term-dialog" aria-labelledby="wv-term-heading"
            onClose={() => setViewedTerm(null)}>
            <div className="wv-term-dialog-header">
              <h2 id="wv-term-heading">{viewedTerm.label}</h2>
              <button className="wv-term-close" type="button" aria-label="약관 닫기"
                onClick={() => termDialog.current?.close()}>×</button>
            </div>
            <iframe className="wv-term-frame" src={viewedTerm.url} title={`${viewedTerm.label} 원문`}
              referrerPolicy="no-referrer" sandbox="" />
          </dialog>
        )}
      </div>
    </div>
  );
}
