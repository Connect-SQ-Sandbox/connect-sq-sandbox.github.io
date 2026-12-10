/**
 * 병원 약관 동의 내역 · 검토용 모바일 시안
 * 버전 v1 · 2026-12-10 · https://connect-sq-sandbox.github.io/out/hospital-consent.html
 * 더보기 → 설정 → 로그인 또는 모의 본인인증 → 병원별 응답 → 변경·파기 요청
 * React · plain CSS · 예시 데이터 · 네트워크 0
 */
import React, { useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiBookOpen, FiChevronRight, FiGrid, FiHeart, FiHome, FiSettings, FiTrash2 } from 'react-icons/fi';
import { certificationArtwork } from './artwork';

type Screen = 'more' | 'settings' | 'entry' | 'intro' | 'name' | 'phone' | 'verify' | 'list';
type Session = 'guest' | 'signed-in' | 'verified';
type ConsentStatus = '동의' | '미동의' | '철회' | '병원 확인 중';

type Consent = {
  id: string;
  title: string;
  date: string;
  status: ConsentStatus;
};
type Hospital = {
  name: string;
  address: string;
  records: Consent[];
};
type Prompt = { kind: 'exit' } | { kind: 'change' | 'purge'; id: string; title: string; hospital: string; agree: boolean };

const samples: Hospital[] = [
  {
    name: '예시가정의학과',
    address: '서울시 마포구 예시로 12',
    records: [
      { id: 'a-1', title: '개인정보 수집·이용 동의', date: '2026.12.03', status: '동의' },
      { id: 'a-2', title: '광고성 정보 수신 동의', date: '2026.12.03', status: '미동의' },
    ],
  },
  {
    name: '예시내과',
    address: '서울시 마포구 예시로 34',
    records: [
      { id: 'b-1', title: '개인정보 수집·이용 동의', date: '2026.11.20', status: '동의' },
      { id: 'b-2', title: '민감정보 처리 동의', date: '2026.11.20', status: '동의' },
    ],
  },
];

const previous: Partial<Record<Screen, Screen>> = {
  settings: 'more',
  entry: 'settings',
  intro: 'entry',
  list: 'settings',
};
const certificationSteps: Screen[] = ['name', 'phone', 'verify'];
const scenarioNames: Record<Session, string> = {
  guest: '비로그인',
  'signed-in': '로그인 · 인증 전',
  verified: '로그인 · 인증 완료',
};

function Header({ title, back, settings }: { title?: string; back?: () => void; settings?: () => void }) {
  if (settings) {
    return (
      <header className="hc-header hc-header--more">
        <h1>더보기</h1>
        <button type="button" className="hc-icon" aria-label="설정" onClick={settings}><FiSettings /></button>
      </header>
    );
  }
  return (
    <header className="hc-header">
      <button type="button" className="hc-icon hc-back" aria-label="뒤로" onClick={back}><FiArrowLeft /></button>
      {title && <h1>{title}</h1>}
    </header>
  );
}

function SettingRow({ title, value, onClick }: { title: string; value?: string; onClick?: () => void }) {
  if (!onClick) return <div className="hc-setting-row"><span>{title}</span>{value && <span className="hc-muted">{value}</span>}</div>;
  return <button type="button" className="hc-setting-row" onClick={onClick}>{title}<FiChevronRight aria-hidden="true" /></button>;
}

function Confirmation({ prompt, onCancel, onConfirm }: { prompt: Prompt; onCancel: () => void; onConfirm: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  const exit = prompt.kind === 'exit';
  const purge = prompt.kind === 'purge';
  const title = exit ? '본인 인증을 그만두시겠어요?' : purge ? '응답 파기를 요청할까요?' : prompt.agree ? '다시 동의할까요?' : '동의를 철회할까요?';
  const action = exit ? '인증 계속하기' : purge ? '파기 요청' : prompt.agree ? '동의하기' : '철회하기';
  return (
    <dialog className="hc-dialog" ref={box} aria-labelledby="hc-dialog-title" onCancel={event => { event.preventDefault(); onCancel(); }}>
      <h2 id="hc-dialog-title">{title}</h2>
      {!exit && <p>{prompt.hospital}<br />{prompt.title}{purge && <><br />병원 확인이 필요할 수 있어요.</>}</p>}
      {!exit && prompt.kind === 'change' && prompt.agree && (
        <details><summary>예시 동의서 내용 보기</summary><p>예시 병원이 환자 접수에 필요한 개인정보를 수집·이용하는 데 동의합니다.</p></details>
      )}
      <div className="hc-dialog-buttons">
        <button type="button" className="hc-button hc-button--gray" onClick={onCancel}>{exit ? '그만두기' : '취소'}</button>
        <button type="button" className="hc-button" onClick={onConfirm}>{action}</button>
      </div>
    </dialog>
  );
}

export default function Page() {
  const [screen, setScreen] = useState<Screen>('more');
  const [session, setSession] = useState<Session>('guest');
  const [entryScreen, setEntryScreen] = useState<Screen>('entry');
  const [prompt, setPrompt] = useState<Prompt>();
  const [filled, setFilled] = useState(false);
  const [hospitals, setHospitals] = useState(samples);
  const [notice, setNotice] = useState('');
  const app = useRef<HTMLDivElement>(null);

  function navigate(target: Screen) {
    setNotice('');
    setFilled(false);
    setScreen(target);
    app.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }

  function back() {
    if (certificationSteps.includes(screen)) setPrompt({ kind: 'exit' });
    else if (screen === 'intro') navigate(entryScreen);
    else if (previous[screen]) navigate(previous[screen]!);
  }

  function beginVerification(from: Screen) {
    setEntryScreen(from);
    navigate('intro');
  }

  function openConsent() {
    if (session === 'verified') navigate('list');
    else if (session === 'signed-in') beginVerification('settings');
    else navigate('entry');
  }

  function reset(next: Session = 'guest') {
    setSession(next);
    setPrompt(undefined);
    setHospitals(samples);
    navigate('more');
  }

  function finishPrompt() {
    if (!prompt) return;
    setPrompt(undefined);
    if (prompt.kind === 'exit') return;
    const selected = prompt;
    const status: ConsentStatus = selected.kind === 'purge' ? '병원 확인 중' : selected.agree ? '동의' : '철회';
    setHospitals(current => current.map(hospital => ({
      ...hospital,
      records: hospital.records.map(record => record.id === selected.id ? { ...record, status } : record),
    })));
    setNotice(selected.kind === 'purge' ? '파기 요청을 접수했어요.' : '동의 상태를 변경했어요.');
  }

  function cancelPrompt() {
    if (prompt?.kind === 'exit') navigate(entryScreen);
    setPrompt(undefined);
  }

  return (
    <main className="hc-preview" lang="ko">
      <aside className="hc-toolbar" aria-label="체험 설정">
        <div className="hc-preview-label"><strong>검토용 시안</strong><span>예시 데이터 · 모의 본인인증</span></div>
        <div className="hc-scenarios">
          {(Object.keys(scenarioNames) as Session[]).map(key => (
            <button type="button" key={key} aria-pressed={session === key} onClick={() => reset(key)}>{scenarioNames[key]}</button>
          ))}
        </div>
      </aside>

      <div className="hc-app" ref={app}>
        <div className="hc-status" aria-hidden="true"><span>10:48</span><span className="hc-signal">▮▮▮▮ LTE <span className="hc-battery" /></span></div>

        {screen === 'more' && (
          <>
            <Header settings={() => navigate('settings')} />
            <div className="hc-more-profile">
              <strong>{session === 'guest' ? '로그인하고 굿닥을 이용해 보세요' : '예시 사용자'}</strong>
              {session === 'signed-in' && <span>본인인증하고 다양한 서비스를 이용하세요</span>}
            </div>
            <div className="hc-more-section">
              <h2>아이 건강</h2>
              <SettingRow title="접종·검진 수첩" />
              <SettingRow title="성장 기록" />
              <SettingRow title="자녀 예상키 계산기" />
            </div>
            <div className="hc-more-section">
              <h2>건강 관리</h2>
              <SettingRow title="약 먹기 알림" />
              <SettingRow title="건강검진 내역" />
            </div>
            <div className="hc-more-section">
              <h2>고객센터 · 문의</h2>
              <SettingRow title="공지사항" />
              <SettingRow title="서비스 이용 문의" />
            </div>
            <nav className="hc-tabbar" aria-label="앱 탭">
              <span><FiHome />홈</span><span><FiHeart />건강관리</span>
              <span><FiBookOpen />내 진료</span><span aria-current="page"><FiGrid />더보기</span>
            </nav>
          </>
        )}

        {screen === 'settings' && (
          <>
            <Header title="설정" back={back} />
            <div className="hc-sections">
              {session !== 'guest' && <section className="hc-settings-section"><h2>알림</h2><SettingRow title="알림 설정" /></section>}
              <section className="hc-settings-section">
                <h2>약관・정보</h2>
                <SettingRow title="약관 및 개인정보 처리 동의" />
                <SettingRow title="굿닥 버전" value="50.14.0" />
              </section>
              <section className="hc-settings-section">
                <h2>내 데이터 관리</h2>
                <SettingRow title="병원 약관 동의 내역" onClick={openConsent} />
              </section>
              {session !== 'guest' && <section className="hc-settings-section"><h2>계정 관리</h2><SettingRow title="로그아웃" onClick={() => reset()} /></section>}
            </div>
          </>
        )}

        {screen === 'entry' && (
          <>
            <Header title="병원 약관 동의 내역" back={back} />
            <div className="hc-centered"><h2>동의 내역을 확인하려면<br />본인인증이 필요해요</h2></div>
            <div className="hc-actions">
              <button className="hc-button" type="button" onClick={() => beginVerification('entry')}>비회원 조회</button>
              <button className="hc-button hc-button--outline" type="button" onClick={() => { setSession('signed-in'); beginVerification('settings'); }}>로그인</button>
            </div>
          </>
        )}

        {screen === 'intro' && (
          <>
            <Header back={back} />
            <div className="hc-centered hc-intro">
              <h2>안전한 서비스 이용을 위해<br />본인 인증이 필요해요</h2>
              <p>모든 정보는 안전하게 보관돼요</p>
              <img src={certificationArtwork} alt="" width="375" height="228" />
            </div>
            <div className="hc-actions"><button className="hc-button" type="button" onClick={() => navigate('name')}>인증하기</button></div>
          </>
        )}

        {(screen === 'name' || screen === 'phone') && (
          <>
            <Header back={back} />
            <div className="hc-form">
              <h2>{screen === 'name' ? '이름을 입력해주세요' : '전화번호를 입력해주세요'}</h2>
              <button type="button" className="hc-demo-field" onClick={() => setFilled(true)}>
                {filled ? (screen === 'name' ? '예시 사용자' : '010-0000-0000') : (screen === 'name' ? '이름' : '휴대폰번호')}
                <span>예시 채우기</span>
              </button>
            </div>
            <div className="hc-actions">
              <button className="hc-button" type="button" disabled={!filled} onClick={() => navigate(screen === 'name' ? 'phone' : 'verify')}>확인</button>
            </div>
          </>
        )}

        {screen === 'verify' && (
          <>
            <Header back={back} />
            <div className="hc-form">
              <h2>PASS 본인확인</h2>
              <p>모의 본인인증 결과를 선택해주세요.</p>
              {notice && <p role="status">{notice}</p>}
            </div>
            <div className="hc-actions">
              <button className="hc-button" type="button" onClick={() => { if (session === 'signed-in') setSession('verified'); navigate('list'); }}>인증 성공</button>
              <button className="hc-button hc-button--gray" type="button" onClick={() => setNotice('인증에 실패했어요. 다시 시도해주세요.')}>인증 실패</button>
            </div>
          </>
        )}

        {screen === 'list' && (
          <>
            <Header title="병원 약관 동의 내역" back={back} />
            <div className="hc-hospitals">
              {hospitals.map(hospital => (
                <section className="hc-hospital" key={hospital.name}>
                  <header className="hc-hospital-heading">
                    <h2>{hospital.name}</h2>
                    <p>{hospital.address}</p>
                  </header>
                  {hospital.records.map(record => {
                    const checked = record.status === '동의';
                    const pending = record.status === '병원 확인 중';
                    return (
                      <div className="hc-record" key={record.id}>
                        <div className="hc-record-info">
                          <h3>{record.title}</h3>
                          <p><strong data-agreed={checked}>{record.status}</strong><span>{record.date}</span></p>
                        </div>
                        <button
                          className="hc-switch" type="button" role="switch" aria-checked={checked}
                          aria-label={hospital.name + ' ' + record.title} disabled={pending}
                          onClick={() => setPrompt({ kind: 'change', id: record.id, title: record.title, hospital: hospital.name, agree: !checked })}
                        ><span /></button>
                        <button
                          className="hc-trash" type="button" disabled={pending}
                          aria-label={hospital.name + ' ' + record.title + ' 파기 요청'}
                          onClick={() => setPrompt({ kind: 'purge', id: record.id, title: record.title, hospital: hospital.name, agree: false })}
                        ><FiTrash2 aria-hidden="true" /><span>파기 요청</span></button>
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
            {notice && <div className="hc-toast" role="status">{notice}<button className="hc-icon" type="button" aria-label="안내 닫기" onClick={() => setNotice('')}>×</button></div>}
          </>
        )}

        {prompt && <Confirmation prompt={prompt} onCancel={cancelPrompt} onConfirm={finishPrompt} />}
      </div>
    </main>
  );
}
