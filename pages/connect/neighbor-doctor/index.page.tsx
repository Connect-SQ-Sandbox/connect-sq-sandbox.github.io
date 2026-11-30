import React, { useEffect, useRef, useState } from 'react';
import {
  LuBadgeCheck, LuCalendarDays, LuChevronDown, LuChevronLeft, LuChevronRight,
  LuEye, LuMapPin, LuMessageCircle, LuPlus, LuUsers, LuUserRound, LuX,
} from 'react-icons/lu';
import { VscChromeClose, VscChromeMaximize, VscChromeMinimize } from 'react-icons/vsc';

const logo = require('../../../assets/curation-price/goodoc-logo.svg');
const portrait = require('../../../assets/neighbor-doctor/doctor.jpg');
const activityPortraits = require('../../../assets/neighbor-doctor/activity-portraits.jpg');

const doctor = {
  name: '윤서진',
  role: '내과 전문의 · 원장',
  clinic: '마포 이웃내과의원',
  location: '서울 마포구 · 공덕역 인근',
  interests: ['건강검진 결과 상담', '만성질환 관리', '성인 예방접종'],
  credentials: ['내과 전문의', '전 가온의료원 내과 진료의', '대한내과학회 정회원'],
};

const areas = ['마포구', '서대문구', '전체 지역'] as const;
type Area = typeof areas[number];
type District = Exclude<Area, '전체 지역'>;
type ActivityDoctor = { name: string; specialty: string; district: District; online: boolean };
type Question = {
  id: number;
  area: District;
  title: string;
  body: string;
  time: string;
  author: string;
  views: number;
};
type Answers = Record<number, string>;
type View = 'qa' | 'profile' | 'connect';
type FeedFilter = '전체 질문' | '답변 대기' | '내 답변';

const activityDoctors: ActivityDoctor[] = [
  { name: '김서윤', specialty: '내과', district: '마포구', online: true },
  { name: '박준호', specialty: '가정의학과', district: '마포구', online: false },
  { name: '이하은', specialty: '소아청소년과', district: '마포구', online: true },
  { name: '정민수', specialty: '정형외과', district: '마포구', online: false },
  { name: '한지우', specialty: '피부과', district: '마포구', online: true },
  { name: '최유진', specialty: '산부인과', district: '마포구', online: false },
  { name: '오지훈', specialty: '이비인후과', district: '마포구', online: false },
  { name: '임수아', specialty: '가정의학과', district: '서대문구', online: true },
];

const questions: Question[] = [
  { id: 1, area: '마포구', author: '공덕동 주민', time: '어제', views: 92,
    title: '첫 진료 때 이전 병원 검사 결과도 가져가야 하나요?',
    body: '이사 와서 동네 내과를 처음 가려고 해요. 전에 받은 건강검진 결과지와 복용 중인 약 정보도 챙겨가면 좋을까요?' },
  { id: 2, area: '마포구', author: '아현동 주민', time: '2시간 전', views: 18,
    title: '건강검진 결과 상담만 받아도 되나요?',
    body: '회사에서 받은 검진 결과를 의사 선생님과 같이 보고 싶어요. 결과지 말고 예약할 때 미리 확인할 게 있나요?' },
  { id: 3, area: '마포구', author: '대흥동 주민', time: '4시간 전', views: 12,
    title: '직장 때문에 점심시간 전후에 가려는데 뭘 확인해야 할까요?',
    body: '처음 방문하는 의원이라 진료시간과 접수 마감 시간이 어떻게 다른지 궁금해요.' },
  { id: 4, area: '서대문구', author: '북아현동 주민', time: '3시간 전', views: 24,
    title: '다른 병원 처방전을 가져가도 괜찮나요?',
    body: '처음 가는 의원에서 평소 먹던 약을 설명하려고 해요. 약 봉투와 처방전 중 무엇을 챙기면 될까요?' },
  { id: 5, area: '서대문구', author: '연희동 주민', time: '어제', views: 31,
    title: '처음 방문할 때 접수부터 얼마나 여유를 두면 될까요?',
    body: '초진 접수 때 미리 준비해야 하는 서류나 확인할 사항이 있는지 궁금해요.' },
];

const seedAnswers: Answers = {
  1: '기존 검사 결과지와 복용 중인 약 목록이 있으면 가져오세요. 처음 진료할 때 이전 결과와 비교하고 현재 복용 중인 약을 확인하는 데 도움이 됩니다. 지참이 필요한 서류는 방문할 병원에 미리 확인해 주세요.',
};

const number = new Intl.NumberFormat('ko-KR');

function readView(): View {
  const view = window.location.hash.slice(1);
  return view === 'profile' || view === 'connect' ? view : 'qa';
}

function Avatar({ small = false }: { small?: boolean }) {
  return <img className={'nd-avatar' + (small ? ' nd-avatar-small' : '')} src={portrait} alt="" />;
}

function AreaSelect({ area, onChange }: { area: Area; onChange: (area: Area) => void }) {
  return (
    <label className="nd-area">
      <LuMapPin aria-hidden="true" />
      <select aria-label="지역 필터" value={area} onChange={event => onChange(event.target.value as Area)}>
        {areas.map(option => <option key={option}>{option}</option>)}
      </select>
      <LuChevronDown aria-hidden="true" />
    </label>
  );
}

function LiveActivity({ area }: { area: Area }) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [pager, setPager] = useState({ overflow: false, atEnd: false });
  const [selected, setSelected] = useState<ActivityDoctor | null>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    function update() {
      if (!row) return;
      const remaining = row.scrollWidth - row.clientWidth;
      const next = { overflow: remaining > 1, atEnd: remaining - row.scrollLeft < 2 };
      setPager(current => current.overflow === next.overflow && current.atEnd === next.atEnd ? current : next);
    }

    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, []);

  function pageStories() {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: row.clientWidth * (pager.atEnd ? -1 : 1) });
  }

  return <section className="nd-live-activity" aria-label="이웃의사 라이브 활동">
    <h2>이웃의사 라이브 활동</h2>
    <div className="nd-activity-track">
      <ul className="nd-activity-row" ref={rowRef}>
        {activityDoctors.map((doctor, index) => {
          if (area !== '전체 지역' && area !== doctor.district) return null;
          const status = doctor.online ? '온라인' : '오프라인';
          return <li key={doctor.name}>
            <button
              type="button"
              className="nd-activity-doctor"
              aria-label={doctor.name + ', ' + doctor.specialty + ', ' + status}
              aria-pressed={selected === doctor}
              onClick={() => setSelected(current => current === doctor ? null : doctor)}
            >
              <span className="nd-activity-ring" aria-hidden="true">
                <span className="nd-activity-photo" style={{
                  backgroundImage: 'url("' + activityPortraits + '")',
                  backgroundPosition: (index % 4 * 100 / 3) + '% ' + (index < 4 ? '0%' : '100%'),
                }} />
                <span className={'nd-activity-dot' + (doctor.online ? ' is-online' : '')} />
              </span>
              <strong>{doctor.name}</strong>
              <span className="nd-activity-specialty">{doctor.specialty}</span>
            </button>
          </li>;
        })}
      </ul>
      <button
        type="button"
        className="nd-activity-pager"
        hidden={!pager.overflow}
        aria-label={pager.atEnd ? '이전 이웃의사 보기' : '다음 이웃의사 보기'}
        onClick={pageStories}
      >
        {pager.atEnd ? <LuChevronLeft aria-hidden="true" /> : <LuChevronRight aria-hidden="true" />}
      </button>
    </div>
    {selected && <div className="nd-activity-selection">
      <div>
        <strong>{selected.name}</strong>
        <span>{selected.specialty} · {selected.district}</span>
      </div>
      <span role="status">{selected.online ? '온라인' : '오프라인'}</span>
      <button type="button" aria-label="의사 요약 닫기" onClick={() => setSelected(null)}><LuX aria-hidden="true" /></button>
    </div>}
  </section>;
}

function QuestionHeader({ question }: { question: Question }) {
  return (
    <div className="nd-author">
      <span className="nd-resident-icon"><LuUserRound aria-hidden="true" /></span>
      <div>
        <strong>{question.author}</strong>
        <span className="nd-author-meta">{question.area} · {question.time}</span>
      </div>
    </div>
  );
}

function AnswerPreview({ answer, compact = false }: { answer: string; compact?: boolean }) {
  return (
    <div className={'nd-answer' + (compact ? ' nd-answer-compact' : '')}>
      <div className="nd-answer-byline">
        <Avatar small />
        <div>
          <strong>{doctor.name} 원장 <LuBadgeCheck aria-label="의사 자격 확인" /></strong>
          <span>내과 전문의</span>
        </div>
      </div>
      <p>{answer}</p>
      {!compact && <a className="nd-profile-link" href="#profile">의사 프로필 <LuChevronRight aria-hidden="true" /></a>}
    </div>
  );
}

function AskQuestion({ area, onBack, onAdd }: {
  area: Area;
  onBack: () => void;
  onAdd: (question: Pick<Question, 'area' | 'title' | 'body'>) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [localArea, setLocalArea] = useState<Question['area']>(area === '전체 지역' ? '마포구' : area);
  return (
    <>
      <header className="nd-phone-bar">
        <button className="nd-icon-button" aria-label="질문 목록으로 돌아가기" onClick={onBack}><LuChevronLeft /></button>
        <strong>질문하기</strong>
      </header>
      <form className="nd-ask" onSubmit={event => {
        event.preventDefault();
        if (title.trim() && body.trim()) onAdd({ area: localArea, title: title.trim(), body: body.trim() });
      }}>
        <p>진료 준비에 관해 궁금한 점을 남겨보세요. 예시 내용만 입력해 주세요.</p>
        <label>지역
          <select value={localArea} onChange={event => setLocalArea(event.target.value as Question['area'])}>
            <option>마포구</option><option>서대문구</option>
          </select>
        </label>
        <label>제목
          <input placeholder="예: 초진 때 무엇을 준비하나요?" value={title} onChange={event => setTitle(event.target.value)} maxLength={70} required />
        </label>
        <label>내용
          <textarea placeholder="연락처나 건강정보가 포함되지 않도록 작성해 주세요." value={body} onChange={event => setBody(event.target.value)} maxLength={350} rows={5} required />
        </label>
        <button className="nd-primary" disabled={!title.trim() || !body.trim()}>질문 등록</button>
      </form>
    </>
  );
}

function PatientFeed({ entries, answers, followed, onAdd }: {
  entries: Question[];
  answers: Answers;
  followed: boolean;
  onAdd: (question: Pick<Question, 'area' | 'title' | 'body'>) => void;
}) {
  const [area, setArea] = useState<Area>('마포구');
  const [followingOnly, setFollowingOnly] = useState(false);
  const [asking, setAsking] = useState(false);
  const visible = entries.filter(question =>
    (area === '전체 지역' || question.area === area) && (!followingOnly || (followed && Boolean(answers[question.id])))
  );

  if (asking) return <AskQuestion area={area} onBack={() => setAsking(false)} onAdd={question => {
    onAdd(question);
    setArea(question.area);
    setFollowingOnly(false);
    setAsking(false);
  }} />;

  return (
    <>
      <header className="nd-phone-bar">
        <span className="nd-phone-brand"><img src={logo} alt="굿닥" /></span>
        <AreaSelect area={area} onChange={setArea} />
      </header>
      <div className="nd-phone-scroll">
        <section className="nd-app-intro">
          <h1>이웃의사 Q&amp;A</h1>
          <p>우리 동네 의사에게 물어보세요</p>
        </section>
        <div className="nd-mobile-tabs" aria-label="질문 보기">
          <button aria-pressed={!followingOnly} onClick={() => setFollowingOnly(false)}>동네 질문</button>
          <button aria-pressed={followingOnly} onClick={() => setFollowingOnly(true)}>팔로잉</button>
        </div>
        {!followingOnly && <LiveActivity key={area} area={area} />}
        <div className="nd-mobile-feed">
          {visible.map(question => (
            <article className="nd-mobile-card" key={question.id}>
              <QuestionHeader question={question} />
              <h2>{question.title}</h2>
              <p>{question.body}</p>
              {answers[question.id]
                ? <AnswerPreview answer={answers[question.id]} />
                : <span className="nd-pending"><LuMessageCircle aria-hidden="true" /> 답변 대기 중</span>}
            </article>
          ))}
          {visible.length === 0 && <p className="nd-empty">이 지역에 팔로우한 의사의 답변이 아직 없어요.</p>}
        </div>
      </div>
      <div className="nd-phone-footer nd-feed-footer">
        <button className="nd-primary" onClick={() => setAsking(true)}><LuPlus aria-hidden="true" /> 질문하기</button>
      </div>
    </>
  );
}

function DoctorProfile({ entries, answers, followed, onFollow }: {
  entries: Question[];
  answers: Answers;
  followed: boolean;
  onFollow: () => void;
}) {
  const [showAnswers, setShowAnswers] = useState(false);
  const [bookingNotice, setBookingNotice] = useState(false);
  const answered = entries.filter(question => answers[question.id]);

  useEffect(() => {
    if (!bookingNotice) return;
    const timeout = window.setTimeout(() => setBookingNotice(false), 3200);
    return () => window.clearTimeout(timeout);
  }, [bookingNotice]);

  return (
    <>
      <header className="nd-phone-bar">
        <a className="nd-icon-button" aria-label="Q&A로 돌아가기" href="#qa"><LuChevronLeft /></a>
        <strong>의사 프로필</strong>
      </header>
      <div className="nd-phone-scroll">
        <div className="nd-profile-identity">
          <Avatar />
          <div>
            <span className="nd-verified"><LuBadgeCheck aria-hidden="true" /> 의사 자격 확인</span>
            <h1>{doctor.name} 원장</h1>
            <p>{doctor.role}</p>
          </div>
        </div>
        <div className="nd-profile-summary">
          <strong>{doctor.clinic}</strong>
          <p><LuMapPin aria-hidden="true" /> {doctor.location}</p>
          <div className="nd-phone-follow">
            <span>팔로워 <strong>{number.format(124 + Number(followed))}</strong></span>
            <button className="nd-outline" aria-pressed={followed} onClick={onFollow}>
              {!followed && <LuPlus aria-hidden="true" />}{followed ? '팔로잉' : '팔로우'}
            </button>
          </div>
        </div>
        <div className="nd-mobile-tabs" aria-label="프로필 보기">
          <button aria-pressed={!showAnswers} onClick={() => setShowAnswers(false)}>소개</button>
          <button aria-pressed={showAnswers} onClick={() => setShowAnswers(true)}>공개 답변 {answered.length}</button>
        </div>
        {showAnswers ? <div className="nd-profile-details">
          {answered.map(question => <article className="nd-profile-answer" key={question.id}>
            <h2>{question.title}</h2>
            <p>{answers[question.id]}</p>
          </article>)}
        </div> : <div className="nd-profile-details">
          <section>
            <h2>진료 관심 분야</h2>
            <ul className="nd-tags">{doctor.interests.map(interest => <li key={interest}>{interest}</li>)}</ul>
          </section>
          <section>
            <h2>자격·경력</h2>
            <ul className="nd-credentials">{doctor.credentials.map(item => <li key={item}>{item}</li>)}</ul>
          </section>
          {answered[0] && <section>
            <h2>최근 답변</h2>
            <button className="nd-recent-answer" onClick={() => setShowAnswers(true)}>
              <LuMessageCircle aria-hidden="true" />
              <span>{answered[0].title}</span>
              <LuChevronRight aria-hidden="true" />
            </button>
          </section>}
        </div>}
      </div>
      {bookingNotice && <div className="nd-booking-notice" role="status">예약 신청 버튼을 확인했어요.</div>}
      <div className="nd-phone-footer">
        <button className="nd-primary" onClick={() => setBookingNotice(true)}><LuCalendarDays aria-hidden="true" /> 예약 신청</button>
      </div>
    </>
  );
}

function ConnectNav() {
  return <nav className="cn-nav nd-connect-nav" aria-label="커넥트 메뉴">
    <div className="cn-nav-scroll">
      <div className="cn-nav-group">
        <div className="cn-nav-header">서비스 운영</div>
        <div className="cn-nav-item"><span className="cn-nav-label">차트 접수·예약</span><span className="cn-chevron"><LuChevronRight /></span></div>
        <div className="cn-nav-item"><span className="cn-nav-label">비급여 예약</span><span className="cn-chevron"><LuChevronDown /></span></div>
        {['예약 신청 내역', '진료항목 관리', '운영 설정'].map(label => <div className="cn-nav-item sub" key={label}><span className="cn-nav-label">{label}</span></div>)}
        <div className="cn-nav-item"><span className="cn-nav-label">병원 약관</span><span className="cn-chevron"><LuChevronRight /></span></div>
      </div>
      <div className="cn-nav-divider"><span /></div>
      <div className="cn-nav-group">
        <div className="cn-nav-header">병원 홍보</div>
        {['병원 검색 정보', '병원 소식 알림'].map(label => <div className="cn-nav-item" key={label}><span className="cn-nav-label">{label}</span><span className="cn-chevron"><LuChevronRight /></span></div>)}
        <a href="#connect" className="cn-nav-item active nd-new-menu" aria-current="page"><LuMessageCircle aria-hidden="true" /><span className="cn-nav-label">이웃 의료 지원</span></a>
      </div>
      <div className="cn-nav-divider"><span /></div>
      <div className="cn-nav-group">
        <div className="cn-nav-header">외부 플랫폼 연동</div>
        <div className="cn-nav-item"><span className="cn-nav-label">카카오톡 예약하기</span><span className="cn-chevron"><LuChevronRight /></span></div>
        <div className="cn-nav-item"><span className="cn-nav-label">연동 설정</span></div>
      </div>
    </div>
    <div className="cn-nav-footer">
      <div className="cn-nav-divider"><span /></div>
      {['고객센터', '환경 설정'].map(label => <div className="cn-nav-item" key={label}><span className="cn-nav-label">{label}</span></div>)}
    </div>
  </nav>;
}

function ComposeAnswer({ question, onCancel, onSubmit }: {
  question: Question;
  onCancel: () => void;
  onSubmit: (answer: string) => void;
}) {
  const [answer, setAnswer] = useState('');
  return <form className="nd-compose" onSubmit={event => {
    event.preventDefault();
    if (answer.trim()) onSubmit(answer.trim());
  }}>
    <label htmlFor={'answer-' + question.id}><Avatar small /> {doctor.name} 원장으로 답변</label>
    <textarea id={'answer-' + question.id} placeholder="주민에게 도움이 되는 일반적인 안내를 남겨주세요." value={answer} onChange={event => setAnswer(event.target.value)} maxLength={500} rows={3} required />
    <div className="nd-compose-actions">
      <span>{answer.length} / 500</span>
      <button type="button" className="nd-outline" onClick={onCancel}>취소</button>
      <button className="nd-primary" disabled={!answer.trim()}>답변 게시</button>
    </div>
  </form>;
}

function DoctorSummary({ followers }: { followers: number }) {
  return <aside className="nd-rail" aria-label="내 프로필과 반응">
    <section className="nd-rail-card nd-my-profile">
      <h2>내 의사 프로필</h2>
      <div className="nd-rail-identity">
        <Avatar />
        <div><strong>{doctor.name} 원장 <LuBadgeCheck aria-label="의사 자격 확인" /></strong><span>{doctor.clinic}</span></div>
      </div>
      <div className="nd-follower-stat"><LuUsers aria-hidden="true" /><span>팔로워</span><strong>{number.format(followers)}명</strong></div>
      <a className="nd-outline" href="#profile">내 프로필 보기 <LuChevronRight aria-hidden="true" /></a>
    </section>
    <section className="nd-rail-card nd-week-stats">
      <h2>지난 7일 내 답변 반응</h2>
      <dl>
        <div><dt><LuEye aria-hidden="true" /> 답변을 읽은 지역 이용자</dt><dd>268명</dd></div>
        <div><dt><LuUserRound aria-hidden="true" /> 답변에서 프로필을 연 이용자</dt><dd>37명</dd></div>
      </dl>
    </section>
  </aside>;
}

function Connect({ entries, answers, followers, onAnswer }: {
  entries: Question[];
  answers: Answers;
  followers: number;
  onAnswer: (id: number, answer: string) => void;
}) {
  const [area, setArea] = useState<Area>('마포구');
  const [filter, setFilter] = useState<FeedFilter>('전체 질문');
  const [composing, setComposing] = useState<number | null>(2);
  const [status, setStatus] = useState('');
  const regional = entries.filter(question => area === '전체 지역' || question.area === area);
  const waiting = regional.filter(question => !answers[question.id]);
  const visible = filter === '답변 대기' ? waiting : filter === '내 답변' ? regional.filter(question => answers[question.id]) : regional;
  const ordered = [...visible].sort((first, second) => Number(Boolean(answers[first.id])) - Number(Boolean(answers[second.id])));

  function changeArea(nextArea: Area) {
    setArea(nextArea);
    setComposing(null);
    setStatus('');
  }

  return <div className="cn-artboard nd-connect-stage">
    <div className="cn-screen">
      <div className="cn-titlebar">
        <div className="cn-ci"><span className="cn-ci-mark"><img src={logo} alt="" /></span><span className="cn-ci-name">굿닥 커넥트 4.2.0</span></div>
        <div className="cn-winctrls" aria-hidden="true"><span className="cn-winbtn"><VscChromeMinimize /></span><span className="cn-winbtn"><VscChromeMaximize /></span><span className="cn-winbtn"><VscChromeClose /></span></div>
      </div>
      <div className="cn-body">
        <ConnectNav />
        <main className="cn-main nd-connect-main">
          <header className="cn-header nd-connect-heading">
            <h1 className="cn-header-title">이웃 의료 지원</h1>
            <p className="cn-header-desc">우리 동네 주민의 질문에 답하고, 내 답변에 대한 반응을 확인하세요.</p>
          </header>
          <div className="nd-desk-content">
            <section className="nd-feed-column" aria-label="지역 질문 피드">
              <div className="nd-feed-title">
                <div><h2>지역 질문 피드</h2><p>답변 대기 {waiting.length}건</p></div>
                <AreaSelect area={area} onChange={changeArea} />
              </div>
              <div className="nd-feed-filters" aria-label="답변 상태">
                {(['전체 질문', '답변 대기', '내 답변'] as const).map(option => <button key={option} aria-pressed={filter === option} onClick={() => { setFilter(option); setComposing(null); }}>{option}</button>)}
              </div>
              <LiveActivity key={area} area={area} />
              {status && <div className="nd-post-status" role="status"><LuBadgeCheck aria-hidden="true" />{status}<button aria-label="알림 닫기" onClick={() => setStatus('')}><LuX /></button></div>}
              {ordered.map(question => <article className="nd-desk-card" key={question.id}>
                <div className="nd-desk-card-header">
                  <QuestionHeader question={question} />
                  <span className={'nd-state' + (answers[question.id] ? ' is-answered' : '')}>{answers[question.id] ? '답변 게시' : '답변 대기'}</span>
                </div>
                <h3>{question.title}</h3>
                <p>{question.body}</p>
                <div className="nd-card-actions">
                  <span className="nd-question-views"><LuEye aria-hidden="true" /> 조회 {question.views}</span>
                  {!answers[question.id] && composing !== question.id && <button className="nd-outline" onClick={() => { setComposing(question.id); setStatus(''); }}><LuMessageCircle aria-hidden="true" /> 답변 달기</button>}
                </div>
                {answers[question.id] && <AnswerPreview answer={answers[question.id]} compact />}
                {!answers[question.id] && composing === question.id && <ComposeAnswer question={question} onCancel={() => setComposing(null)} onSubmit={answer => {
                  onAnswer(question.id, answer);
                  setComposing(null);
                  setFilter('전체 질문');
                  setStatus('환자 앱 Q&A에 답변이 게시됐어요.');
                }} />}
              </article>)}
              {ordered.length === 0 && <p className="nd-empty">선택한 조건에 맞는 질문이 없어요.</p>}
            </section>
            <DoctorSummary followers={followers} />
          </div>
        </main>
      </div>
    </div>
  </div>;
}

export default function Page() {
  const [view, setView] = useState<View>(readView);
  const [entries, setEntries] = useState(questions);
  const [answers, setAnswers] = useState(seedAnswers);
  const [followed, setFollowed] = useState(false);

  useEffect(() => {
    const syncView = () => {
      setView(readView());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', syncView);
    return () => window.removeEventListener('hashchange', syncView);
  }, []);

  function addQuestion(question: Pick<Question, 'area' | 'title' | 'body'>) {
    setEntries(current => [{
      ...question,
      id: Math.max(...current.map(entry => entry.id)) + 1,
      author: '동네 주민',
      time: '방금',
      views: 0,
    }, ...current]);
  }

  return <div className="nd-demo">
    <header className="nd-demo-bar">
      <div className="nd-demo-inner">
        <div className="nd-demo-name"><img src={logo} alt="굿닥" /><strong>이웃의사</strong><span>검토용 시안 · 예시 데이터</span></div>
        <nav className="nd-switch" aria-label="체험 화면">
          <a href="#qa" aria-current={view === 'qa' ? 'page' : undefined}>앱 Q&amp;A</a>
          <a href="#profile" aria-current={view === 'profile' ? 'page' : undefined}>의사 프로필</a>
          <a href="#connect" aria-current={view === 'connect' ? 'page' : undefined}>굿닥 커넥트</a>
        </nav>
      </div>
    </header>
    {view === 'connect'
      ? <Connect entries={entries} answers={answers} followers={124 + Number(followed)} onAnswer={(id, answer) => setAnswers(current => ({ ...current, [id]: answer }))} />
      : <main className="nd-mobile-stage">
        <div className="nd-phone">
          {view === 'profile'
            ? <DoctorProfile entries={entries} answers={answers} followed={followed} onFollow={() => setFollowed(current => !current)} />
            : <PatientFeed entries={entries} answers={answers} followed={followed} onAdd={addQuestion} />}
        </div>
      </main>}
  </div>;
}
