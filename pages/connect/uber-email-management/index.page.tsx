import React, { useEffect, useRef, useState } from 'react';
import { MdInfoOutline, MdMenu, MdSearch, MdBrightness6 } from 'react-icons/md';
import Sidebar from '../uber-privacy-requests/Sidebar';

type Result = '완료 · 병원 동의 유지' | '완료 · 남은 병원 동의 없음' | '처리 실패';
type Tab = 'pending' | 'history';
type Recipient = { recipientName: string; recipient: string };
type Request = Recipient & {
  id: string;
  result: Result;
  requestedAt: number;
  reason: string;
  prompt: string;
  check: string;
};
type MailContent = Recipient & { subject: string; body: string };
type Email = {
  id: string;
  result: Result;
  method: '자동' | '수동';
  requestedAt: number;
  sentAt: string;
  content: MailContent;
  recipientPurged?: true;
};

const completeWithConsent: Result = '완료 · 병원 동의 유지';
const completeWithoutConsent: Result = '완료 · 남은 병원 동의 없음';
const processingFailed: Result = '처리 실패';
const day = 24 * 60 * 60 * 1000;
const storageKey = 'platform-demo-email-history-v1';
const sampleTime = demoStartedAt();
const requests: Request[] = [
  {
    id: 'MAIL-021', result: completeWithoutConsent, reason: '수신자 확인 필요',
    prompt: '원요청의 회신 주소와 수신자를 대조해 주세요.', check: '수신자 확인 완료',
    recipientName: '가상요청 가람', recipient: 'review-a@example.com', requestedAt: sampleTime - 11 * day,
  },
  {
    id: 'MAIL-022', result: completeWithConsent, reason: '동의 내역 확인 필요',
    prompt: '수신자와 병원 동의 내역을 대조해 주세요.', check: '수신자·동의 내역 확인 완료',
    recipientName: '가상요청 나래', recipient: 'review-b@example.com', requestedAt: sampleTime - 3 * day,
  },
  {
    id: 'MAIL-023', result: processingFailed, reason: '파기 처리 결과 확인 필요',
    prompt: '파기 작업이 종료된 건입니다. 수신자와 고객에게 안내할 처리 결과를 확인해 주세요.',
    check: '수신자·처리 결과 확인 완료', recipientName: '가상요청 다온', recipient: 'review-c@example.com',
    requestedAt: sampleTime - 2 * day,
  },
];

const initialHistory: Email[] = [
  {
    id: 'MAIL-018', result: completeWithConsent, method: '자동', requestedAt: sampleTime - 3 * day,
    sentAt: new Date(sampleTime - day / 2).toISOString(),
    content: { recipientName: '가상접수 라온', recipient: 'sent-a@example.com', ...getMessage(completeWithConsent) },
  },
  {
    id: 'MAIL-017', result: completeWithoutConsent, method: '수동', requestedAt: sampleTime - 11 * day,
    sentAt: new Date(sampleTime - day / 2).toISOString(),
    content: { recipientName: '가상접수 마루', recipient: 'sent-b@example.com', ...getMessage(completeWithoutConsent) },
  },
  {
    id: 'MAIL-016', result: completeWithoutConsent, method: '자동', requestedAt: sampleTime - 13 * day,
    sentAt: new Date(sampleTime - 12 * day).toISOString(),
    content: { recipientName: '', recipient: '', ...getMessage(completeWithoutConsent) },
    recipientPurged: true,
  },
];

const tabLabels: Record<Tab, string> = { pending: '수동 확인 필요', history: '발송 내역' };

function demoStartedAt() {
  const now = Date.now();
  try {
    const key = storageKey + '-started-at';
    const stored = Number(sessionStorage.getItem(key));
    if (stored > 0 && stored <= now) return stored;
    sessionStorage.setItem(key, String(now));
  } catch { /* The demo still works when browser storage is unavailable. */ }
  return now;
}

function restoreHistory(): Email[] {
  let sent: Email[] = [];
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) {
      sent = requests.flatMap(request => {
        const event = stored.find(item => item?.id === request.id && Number.isFinite(Date.parse(item.sentAt)));
        if (!event) return [];
        return [{
          id: request.id, result: request.result, method: '수동' as const, sentAt: event.sentAt,
          requestedAt: Number.isFinite(event.requestedAt) ? event.requestedAt : request.requestedAt,
          content: event.content ?? draftFor(request),
          recipientPurged: event.recipientPurged === true ? true : undefined,
        }];
      });
    }
  } catch { /* The demo still works when browser storage is unavailable. */ }
  return [...sent, ...initialHistory].map(email => purgeRecipient(email, Date.now()));
}

function getMessage(result: Result) {
  if (result === processingFailed) {
    return {
      subject: '[플랫폼] 개인정보 파기 처리 결과 안내',
      body: '요청하신 개인정보 파기 처리를 완료하지 못했습니다.\n처리 결과를 다시 확인해 후속 안내를 드리겠습니다.',
    };
  }
  const text = '요청하신 개인정보 파기 처리가 완료되었습니다.';
  return {
    subject: '[플랫폼] 개인정보 파기 처리 결과 안내',
    body: result === completeWithConsent
      ? text + '\n\n보관된 병원 약관 동의 내역\n예시 의료기관 A · 개인정보 수집 및 이용 동의 · 2026.11.20'
      : text + '\n처리 후 확인된 병원 약관 동의 내역은 없습니다.',
  };
}

function draftFor(request: Request): MailContent {
  return { recipientName: request.recipientName, recipient: request.recipient, ...getMessage(request.result) };
}

function purgeAt(email: Email) {
  const deadline = email.requestedAt + 10 * day;
  const sentAt = Date.parse(email.sentAt);
  return sentAt >= deadline ? sentAt + day : deadline;
}

function purgeRecipient(email: Email, now: number): Email {
  if (email.recipientPurged || now < purgeAt(email)) return email;
  const original = requests.find(request => request.id === email.id);
  const { recipientName, recipient, subject, body } = email.content;
  const values = [recipientName, recipient, original?.recipientName, original?.recipient]
    .filter((value): value is string => Boolean(value));
  const redact = (text: string) => values.reduce((value, identity) => {
    const literal = identity.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    return value.replace(new RegExp(literal, 'gi'), '-');
  }, text);
  return {
    ...email, recipientPurged: true,
    content: { recipientName: '', recipient: '', subject: redact(subject), body: redact(body) },
  };
}

function matchesQuery(id: string, name: string, query: string) {
  return id.includes(query) || name.toUpperCase().includes(query);
}

const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function formatTime(date: number | string) {
  return timeFormatter.format(new Date(date)) + ' KST';
}

export default function EmailManagement() {
  const [history, setHistory] = useState(restoreHistory);
  const [tab, setTab] = useState<Tab>('pending');
  const [selection, setSelection] = useState(requests.find(request => !history.some(email => email.id === request.id))?.id || '');
  const [historyId, setHistoryId] = useState('');
  const [checked, setChecked] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, MailContent>>({});
  const [editing, setEditing] = useState<MailContent | null>(null);
  const [editError, setEditError] = useState('');
  const detailTitle = useRef<HTMLHeadingElement>(null);
  const focusSentDetail = useRef(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(history.filter(email => email.method === '수동' && requests.some(request => request.id === email.id)))); }
    catch { /* The demo still works when browser storage is unavailable. */ }
    const nextExpiry = Math.min(...history.filter(email => !email.recipientPurged).map(purgeAt));
    if (!Number.isFinite(nextExpiry)) return;
    const applyExpiry = () => {
      const now = Date.now();
      if (now >= nextExpiry) setHistory(previous => previous.map(email => purgeRecipient(email, now)));
    };
    const timer = window.setTimeout(applyExpiry, Math.max(0, nextExpiry - Date.now()));
    document.addEventListener('visibilitychange', applyExpiry);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', applyExpiry);
    };
  }, [history]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : ''; }, [dark]);
  useEffect(() => {
    if (tab === 'history' && focusSentDetail.current) {
      focusSentDetail.current = false;
      detailTitle.current?.focus();
    }
  }, [tab, historyId]);

  const pending = requests.filter(request => !history.some(email => email.id === request.id));
  const query = search.trim().toUpperCase();
  const matchingRequests = pending.filter(request =>
    matchesQuery(request.id, drafts[request.id]?.recipientName ?? request.recipientName, query) && (!filter || request.reason === filter));
  const matchingHistory = history.filter(email =>
    matchesQuery(email.id, email.content.recipientName, query) && (!filter || email.method === filter));
  const request = tab === 'pending' ? matchingRequests.find(row => row.id === selection) : undefined;
  const email = tab === 'history' ? matchingHistory.find(row => row.id === historyId) : undefined;
  const preview = request ? drafts[request.id] ?? draftFor(request) : null;

  function closeEditor() {
    setEditing(null);
    setEditError('');
    setChecked(false);
  }

  function startEdit() {
    if (!preview) return;
    setEditing({ ...preview });
    setChecked(false);
    setMessage('');
  }

  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request || !editing) return;
    const content = {
      recipientName: editing.recipientName.trim(),
      recipient: editing.recipient.trim(),
      subject: editing.subject.trim(),
      body: editing.body.trim(),
    };
    if (!content.recipientName || !content.subject || !content.body) {
      setEditError('수신자 이름, 메일 제목과 본문을 입력해 주세요.');
      return;
    }
    setDrafts(previous => ({ ...previous, [request.id]: content }));
    if (!matchesQuery(request.id, content.recipientName, query)) setSearch('');
    closeEditor();
    setMessage('수정 내용을 저장했습니다. 수신자와 본문을 다시 확인해 주세요.');
  }

  function chooseTab(next: Tab) {
    if (next === tab) return;
    setTab(next);
    setSearch('');
    setFilter('');
    closeEditor();
    setMessage('');
  }

  function send() {
    if (!request || !preview || !checked || editing) return;
    const receipt: Email = {
      id: request.id, result: request.result, method: '수동', requestedAt: request.requestedAt,
      sentAt: new Date().toISOString(), content: preview,
    };
    setHistory(previous => previous.some(item => item.id === receipt.id) ? previous : [receipt, ...previous]);
    setDrafts(previous => {
      const next = { ...previous };
      delete next[receipt.id];
      return next;
    });
    setSelection(pending.find(row => row.id !== request.id)?.id || '');
    chooseTab('history');
    focusSentDetail.current = true;
    setHistoryId(receipt.id);
    setMessage(receipt.id + ' 모의 발송을 완료했습니다.');
  }

  return <div className="mail-demo">
    <Sidebar page="이메일 발송 관리" open={menu} toggle={setMenu} standalone />
    {menu && <button type="button" className="scrim" aria-label="메뉴 닫기" onClick={() => setMenu(false)} />}
    <main className="mail-main">
      <div className="toolbar">
        <button type="button" className="mobilemenu" aria-label="메뉴 열기" onClick={() => setMenu(true)}><MdMenu size={20} /></button>
        <span>검토용 시안 · 가상 데이터</span><strong>운영자 OP-01</strong>
        <button type="button" className="theme" aria-label="화면 테마 전환" aria-pressed={dark} onClick={() => setDark(value => !value)}><MdBrightness6 size={16} /></button>
      </div>
      <div className="breadcrumb">플랫폼 유저 <span aria-hidden="true">›</span> 이메일 발송 관리</div>
      <div className="titleline"><h1>이메일 발송 관리</h1></div>
      <div className="request-tabs" role="tablist" aria-label="이메일 발송 관리">
        {(['pending', 'history'] as const).map(key => (
          <button type="button" key={key} id={'mail-tab-' + key} role="tab" aria-selected={tab === key} aria-controls="mail-workspace"
            tabIndex={tab === key ? 0 : -1} onClick={() => chooseTab(key)} onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'Home' ? 'pending' : event.key === 'End' ? 'history' : key === 'pending' ? 'history' : 'pending';
              chooseTab(next);
              document.getElementById('mail-tab-' + next)?.focus();
            }}>
            {tabLabels[key]}{key === 'pending' && <span className="mail-tab-count">{pending.length}</span>}
          </button>
        ))}
      </div>
      <div className="mail-message" role="status">{message}</div>
      <div className="mail-workspace" id="mail-workspace" role="tabpanel" aria-labelledby={'mail-tab-' + tab}>
        <section className="mail-list" aria-label={tabLabels[tab]}>
          <div className="mail-filters">
            <label className="mail-search"><MdSearch size={20} aria-hidden="true" /><input aria-label="요청 ID 또는 수신자 이름 검색" value={search}
              placeholder="요청 ID 또는 이름 검색" onChange={event => { setSearch(event.target.value); closeEditor(); }} /></label>
            <select aria-label={tab === 'pending' ? '확인 사유' : '발송 방식'} value={filter}
              onChange={event => { setFilter(event.target.value); closeEditor(); }}>
              <option value="">{tab === 'pending' ? '전체 사유' : '전체 방식'}</option>
              {(tab === 'pending' ? requests.map(row => row.reason) : ['자동', '수동']).map(label => <option key={label}>{label}</option>)}
            </select>
          </div>
          <table className="mail-table" aria-label={tabLabels[tab] + ' 목록'}>
            <thead><tr><th scope="col">요청 ID</th><th scope="col">수신자 이름</th><th scope="col">{tab === 'pending' ? '처리 결과' : '발송 방식'}</th>
              <th scope="col">{tab === 'pending' ? '확인 사유' : '발송 상태'}</th></tr></thead>
            <tbody>{tab === 'pending' ? matchingRequests.map(row => (
              <tr key={row.id} className={request?.id === row.id ? 'selected' : ''} onClick={() => { if (row.id !== selection) { setSelection(row.id); closeEditor(); setMessage(''); } }}>
                <td><button type="button" className="mail-id" aria-pressed={request?.id === row.id}>{row.id}</button></td>
                <td>{drafts[row.id]?.recipientName ?? row.recipientName}</td>
                <td><span className={'badge ' + (row.result === processingFailed ? 'amber' : 'green')}>{row.result === processingFailed ? '처리 실패' : '처리 완료'}</span></td>
                <td>{row.reason}</td>
              </tr>
            )) : matchingHistory.map(row => (
              <tr key={row.id} className={email?.id === row.id ? 'selected' : ''} onClick={() => setHistoryId(row.id)}>
                <td><button type="button" className="mail-id" aria-pressed={email?.id === row.id}>{row.id}</button></td>
                <td>{row.content.recipientName || '-'}</td>
                <td>{row.method}</td><td><span className="badge green">발송 완료</span></td>
              </tr>
            ))}</tbody>
          </table>
          {(tab === 'pending' ? matchingRequests : matchingHistory).length === 0 &&
            <p className="mail-empty">{tab === 'pending' && pending.length === 0 ? '수동 확인이 필요한 요청이 없습니다.' : '검색 결과가 없습니다.'}</p>}
        </section>

        <section className="mail-detail" aria-labelledby="review-title">
          <header className="mail-detail-title">
            <h2 id="review-title" ref={detailTitle} tabIndex={-1}>{tab === 'pending' ? '메일 검토' : '발송 상세'}</h2>
            {(request || email) && <span>{request?.id ?? email?.id}</span>}
          </header>
          {request && preview ? <>
            <dl className="mail-summary">
              <div><dt>처리 결과</dt><dd><span className={'badge ' + (request.result === processingFailed ? 'amber' : 'green')}>{request.result}</span></dd></div>
              <div><dt>발송 상태</dt><dd><span className="badge blue">수동 확인 필요</span></dd></div>
              <div><dt>요청일</dt><dd>{formatTime(request.requestedAt)}</dd></div>
            </dl>
            <div className="mail-alert"><MdInfoOutline size={21} aria-hidden="true" />{request.prompt}</div>
            {editing ? (
              <form className="mail-edit-form" id="mail-edit-form" onSubmit={saveEdit} autoComplete="off">
                <p className="mail-edit-hint">공개 시안에는 가상 이메일과 문구를 사용해 주세요.</p>
                <label><span>수신자 이름</span><input name="recipientName" required maxLength={100}
                  value={editing.recipientName} onChange={event => setEditing({ ...editing, recipientName: event.target.value })} /></label>
                <label><span>수신자 이메일</span><input type="email" name="recipient" required maxLength={254} autoFocus spellCheck={false}
                  value={editing.recipient} onChange={event => setEditing({ ...editing, recipient: event.target.value })} /></label>
                <label><span>메일 제목</span><input name="subject" required maxLength={180}
                  value={editing.subject} onChange={event => setEditing({ ...editing, subject: event.target.value })} /></label>
                <label><span id="mail-body-label">메일 본문</span><textarea name="body" aria-labelledby="mail-body-label" required maxLength={5000} rows={6}
                  value={editing.body} onChange={event => setEditing({ ...editing, body: event.target.value })} /></label>
                {editError && <p className="mail-edit-error" role="alert">{editError}</p>}
              </form>
            ) : (
              <dl className="mail-preview">
                <div><dt>수신자 이름</dt><dd>{preview.recipientName}</dd></div>
                <div><dt>수신자 이메일</dt><dd>{preview.recipient}</dd></div>
                <div><dt>메일 제목</dt><dd>{preview.subject}</dd></div>
                <div><dt>메일 본문</dt><dd className="mail-body">{preview.body}</dd></div>
              </dl>
            )}
            <footer className="mail-actions">
              {!editing && <label><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />{request.check}</label>}
              <div className="mail-action-buttons">
                {editing ? <>
                  <button type="button" onClick={closeEditor}>취소</button>
                  <button type="submit" form="mail-edit-form">수정 저장</button>
                </> : <button type="button" onClick={startEdit}>수정</button>}
                <button type="button" className="primary" disabled={!checked || !!editing} onClick={send}>확인 후 발송</button>
              </div>
            </footer>
          </> : email ? (
            <dl className="mail-preview mail-history-detail">
              <div><dt>발송 상태</dt><dd><span className="badge green">발송 완료</span></dd></div>
              <div><dt>메일 유형</dt><dd>{email.result === processingFailed ? '실패 안내' : email.result}</dd></div>
              <div><dt>발송 방식</dt><dd>{email.method}</dd></div>
              <div><dt>요청일</dt><dd>{formatTime(email.requestedAt)}</dd></div>
              <div><dt>발송 시각</dt><dd>{formatTime(email.sentAt)}</dd></div>
              <div><dt>수신자 정보 파기 예정</dt><dd>{email.recipientPurged ? '파기 완료' : formatTime(purgeAt(email))}</dd></div>
              <div><dt>수신자 이름</dt><dd>{email.content.recipientName || '-'}</dd></div>
              <div><dt>수신자 이메일</dt><dd>{email.content.recipient || '-'}</dd></div>
              <div><dt>메일 제목</dt><dd>{email.content.subject}</dd></div>
              <div><dt>메일 본문</dt><dd className="mail-body">{email.content.body}</dd></div>
            </dl>
          ) : <p className="mail-empty">{tab === 'pending' ? '왼쪽 목록에서 검토할 요청을 선택해 주세요.' : '왼쪽 목록에서 발송 건을 선택해 주세요.'}</p>}
        </section>
      </div>
    </main>
  </div>;
}
