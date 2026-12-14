import React, { useEffect, useRef, useState } from 'react';
import { MdInfoOutline, MdMenu, MdSearch, MdBrightness6 } from 'react-icons/md';
import Sidebar from '../uber-privacy-requests/Sidebar';

type Result = '완료 · 병원 동의 유지' | '완료 · 남은 병원 동의 없음' | '처리 보류·실패';
type Tab = 'pending' | 'history';
type Request = {
  id: string;
  result: Result;
  reason: string;
  prompt: string;
  check: string;
  recipient: string;
};
type MailContent = { recipient: string; subject: string; body: string };
type Email = {
  id: string;
  result: Result;
  method: '자동' | '수동';
  sentAt: string;
  content?: MailContent;
};

const completeWithConsent: Result = '완료 · 병원 동의 유지';
const completeWithoutConsent: Result = '완료 · 남은 병원 동의 없음';
const onHold: Result = '처리 보류·실패';
const requests: Request[] = [
  {
    id: 'MAIL-021', result: completeWithoutConsent, reason: '수신자 확인 필요',
    prompt: '원요청의 회신 주소와 수신자를 대조해 주세요.', check: '수신자 확인 완료',
    recipient: 'review-a@example.com',
  },
  {
    id: 'MAIL-022', result: completeWithConsent, reason: '동의 내역 확인 필요',
    prompt: '수신자와 병원 동의 내역을 대조해 주세요.', check: '수신자·동의 내역 확인 완료',
    recipient: 'review-b@example.com',
  },
  {
    id: 'MAIL-023', result: onHold, reason: '진행 중 진료',
    prompt: '수신자와 보류 사유를 확인해 주세요. 이 메일은 현재 상태를 안내합니다.',
    check: '수신자·보류 사유 확인 완료', recipient: 'review-c@example.com',
  },
];

const initialHistory: Email[] = [
  { id: 'MAIL-018', result: completeWithConsent, method: '자동', sentAt: '2026-12-15T10:21:00+09:00' },
  { id: 'MAIL-017', result: completeWithoutConsent, method: '자동', sentAt: '2026-12-15T10:14:00+09:00' },
  { id: 'MAIL-016', result: onHold, method: '수동', sentAt: '2026-12-15T10:03:00+09:00' },
];

const tabLabels: Record<Tab, string> = { pending: '수동 확인 필요', history: '발송 내역' };
const storageKey = 'platform-demo-email-history-v1';

function restoreHistory(): Email[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(stored)) return [];
    return requests.flatMap(request => {
      const event = stored.find(item => item?.id === request.id && Number.isFinite(Date.parse(item.sentAt)));
      return event ? [{ id: request.id, result: request.result, method: '수동' as const, sentAt: event.sentAt }] : [];
    });
  } catch {
    return [];
  }
}

function getMessage(result: Result) {
  if (result === onHold) {
    return {
      subject: '[플랫폼] 개인정보 파기 요청 진행 상황 안내',
      body: '현재 진행 중인 진료가 있어 요청하신 개인정보 파기 처리가 보류되었습니다.\n진료 종료 후 처리 가능 여부를 확인하고 결과를 안내해 드리겠습니다.',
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

const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export default function EmailManagement() {
  const [sent, setSent] = useState(restoreHistory);
  const [tab, setTab] = useState<Tab>('pending');
  const [selection, setSelection] = useState(requests.find(request => !sent.some(email => email.id === request.id))?.id || '');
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
    try { sessionStorage.setItem(storageKey, JSON.stringify(sent.map(({ id, sentAt }) => ({ id, sentAt })))); }
    catch { /* The demo still works when browser storage is unavailable. */ }
  }, [sent]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : ''; }, [dark]);
  useEffect(() => {
    if (tab === 'history' && focusSentDetail.current) {
      focusSentDetail.current = false;
      detailTitle.current?.focus();
    }
  }, [tab, historyId]);

  const pending = requests.filter(request => !sent.some(email => email.id === request.id));
  const history = [...sent, ...initialHistory];
  const query = search.trim().toUpperCase();
  const matchingRequests = pending.filter(request => request.id.includes(query) && (!filter || request.reason === filter));
  const matchingHistory = history.filter(email => email.id.includes(query) && (!filter || email.method === filter));
  const request = tab === 'pending' ? matchingRequests.find(row => row.id === selection) : undefined;
  const email = tab === 'history' ? matchingHistory.find(row => row.id === historyId) : undefined;
  const preview = request ? drafts[request.id] ?? { recipient: request.recipient, ...getMessage(request.result) } : null;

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
      recipient: editing.recipient.trim(),
      subject: editing.subject.trim(),
      body: editing.body.trim(),
    };
    if (!content.subject || !content.body) {
      setEditError('메일 제목과 본문을 입력해 주세요.');
      return;
    }
    setDrafts(previous => ({ ...previous, [request.id]: content }));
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
      id: request.id, result: request.result, method: '수동', sentAt: new Date().toISOString(), content: preview,
    };
    setSent(previous => previous.some(item => item.id === receipt.id) ? previous : [receipt, ...previous]);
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
            <label className="mail-search"><MdSearch size={20} aria-hidden="true" /><input aria-label="요청 ID 검색" value={search}
              placeholder="요청 ID 검색" onChange={event => { setSearch(event.target.value); closeEditor(); }} /></label>
            <select aria-label={tab === 'pending' ? '확인 사유' : '발송 방식'} value={filter}
              onChange={event => { setFilter(event.target.value); closeEditor(); }}>
              <option value="">{tab === 'pending' ? '전체 사유' : '전체 방식'}</option>
              {(tab === 'pending' ? requests.map(row => row.reason) : ['자동', '수동']).map(label => <option key={label}>{label}</option>)}
            </select>
          </div>
          <table className="mail-table" aria-label={tabLabels[tab] + ' 목록'}>
            <thead><tr><th scope="col">요청 ID</th><th scope="col">{tab === 'pending' ? '처리 결과' : '발송 방식'}</th>
              <th scope="col">{tab === 'pending' ? '확인 사유' : '발송 상태'}</th></tr></thead>
            <tbody>{tab === 'pending' ? matchingRequests.map(row => (
              <tr key={row.id} className={request?.id === row.id ? 'selected' : ''} onClick={() => { if (row.id !== selection) { setSelection(row.id); closeEditor(); setMessage(''); } }}>
                <td><button type="button" className="mail-id" aria-pressed={request?.id === row.id}>{row.id}</button></td>
                <td><span className={'badge ' + (row.result === onHold ? 'amber' : 'green')}>{row.result === onHold ? '처리 보류' : '처리 완료'}</span></td>
                <td>{row.reason}</td>
              </tr>
            )) : matchingHistory.map(row => (
              <tr key={row.id} className={email?.id === row.id ? 'selected' : ''} onClick={() => setHistoryId(row.id)}>
                <td><button type="button" className="mail-id" aria-pressed={email?.id === row.id}>{row.id}</button></td>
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
              <div><dt>처리 결과</dt><dd><span className={'badge ' + (request.result === onHold ? 'amber' : 'green')}>{request.result}</span></dd></div>
              <div><dt>발송 상태</dt><dd><span className="badge blue">수동 확인 필요</span></dd></div>
            </dl>
            <div className="mail-alert"><MdInfoOutline size={21} aria-hidden="true" />{request.prompt}</div>
            {editing ? (
              <form className="mail-edit-form" id="mail-edit-form" onSubmit={saveEdit} autoComplete="off">
                <p className="mail-edit-hint">공개 시안에는 가상 이메일과 문구를 사용해 주세요.</p>
                <label><span>수신자</span><input type="email" name="recipient" required maxLength={254} autoFocus spellCheck={false}
                  value={editing.recipient} onChange={event => setEditing({ ...editing, recipient: event.target.value })} /></label>
                <label><span>메일 제목</span><input name="subject" required maxLength={180}
                  value={editing.subject} onChange={event => setEditing({ ...editing, subject: event.target.value })} /></label>
                <label><span>메일 본문</span><textarea name="body" required maxLength={5000} rows={6}
                  value={editing.body} onChange={event => setEditing({ ...editing, body: event.target.value })} /></label>
                {editError && <p className="mail-edit-error" role="alert">{editError}</p>}
              </form>
            ) : (
              <dl className="mail-preview">
                <div><dt>수신자</dt><dd>{preview.recipient}</dd></div>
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
              <div><dt>메일 유형</dt><dd>{email.result === onHold ? '보류 안내' : email.result}</dd></div>
              <div><dt>발송 방식</dt><dd>{email.method}</dd></div>
              <div><dt>발송 시각</dt><dd>{timeFormatter.format(new Date(email.sentAt))} KST</dd></div>
              {email.content && <>
                <div><dt>수신자</dt><dd>{email.content.recipient}</dd></div>
                <div><dt>메일 제목</dt><dd>{email.content.subject}</dd></div>
                <div><dt>메일 본문</dt><dd className="mail-body">{email.content.body}</dd></div>
              </>}
            </dl>
          ) : <p className="mail-empty">{tab === 'pending' ? '왼쪽 목록에서 검토할 요청을 선택해 주세요.' : '왼쪽 목록에서 발송 건을 선택해 주세요.'}</p>}
        </section>
      </div>
    </main>
  </div>;
}
