import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiCalendar, FiCheck, FiChevronDown, FiChevronLeft, FiChevronRight, FiGrid, FiLayers, FiLink, FiPlus, FiSearch, FiUsers, FiX } from "react-icons/fi";

const storageKey = "connect-wbs-local-v1";
const exampleStart = "2026-12-14";
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const peopleSeed = [
  { id: "plan", name: "기획 담당", role: "기획" },
  { id: "dev", name: "개발 담당", role: "개발" },
  { id: "qa", name: "QA 담당", role: "QA" },
];

function toDate(key) { return new Date(key + "T00:00:00Z"); }
function keyOf(date) { return date.toISOString().slice(0, 10); }
function addDays(key, count) {
  const date = toDate(key);
  date.setUTCDate(date.getUTCDate() + count);
  return keyOf(date);
}
function monday(key) { return addDays(key, -((toDate(key).getUTCDay() + 6) % 7)); }
function workdays(start, count) {
  const result = [];
  for (let day = start; result.length < count; day = addDays(day, 1)) {
    const weekday = toDate(day).getUTCDay();
    if (weekday > 0 && weekday < 6) result.push(day);
  }
  return result;
}
function shortDate(key) {
  if (!key) return "—";
  const date = toDate(key);
  return (date.getUTCMonth() + 1) + "/" + date.getUTCDate();
}
function todayKey() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
}

const seed = {
  people: peopleSeed,
  epics: [
    { id: "privacy", name: "예약 화면 개선", due: "2026-12-22", jira: "" },
    { id: "payment", name: "결제 사용성 개선", due: "2026-12-23", jira: "" },
  ],
  stories: [
    ["s1", "privacy", "plan", "예약 흐름 검토", "2026-12-17", "2026-12-14", 3],
    ["s2", "privacy", "dev", "예약 화면 수정", "2026-12-21", "2026-12-15", 5],
    ["s3", "privacy", "qa", "예약 완료 화면 검증", "2026-12-22", "2026-12-18", 3],
    ["s4", "payment", "plan", "결제 화면 검토", "2026-12-21", "2026-12-18", 2],
    ["s5", "payment", "dev", "결제 화면 구현", "2026-12-23", "2026-12-21", 3],
    ["s6", "payment", "qa", "결제 흐름 검증", "2026-12-23", "2026-12-23", 1],
  ].map(([id, epicId, personId, name, due, start, count]) => ({
    id, epicId, personId, name, due, jira: "", days: workdays(start, count),
  })),
};
function loadPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.people) && Array.isArray(saved.epics) && Array.isArray(saved.stories)) return saved;
  } catch {}
  return seed;
}

function Editor({ editor, plan, onClose, onSave }) {
  const dialogRef = useRef(null);
  const [appError, setAppError] = useState("");
  const { kind, item = {}, epicId, personId } = editor;
  const names = { epic: "에픽", story: "스토리", person: "사람" };
  const title = names[kind] + (item.id ? " 수정" : " 추가");
  useEffect(() => { dialogRef.current.showModal(); }, []);
  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const name = fields.name.trim();
    if (!name) { setAppError("이름을 입력해 주세요."); return; }
    const jira = fields.jira?.trim() ?? "";
    if (jira) {
      try {
        const url = new URL(jira);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        setAppError("Jira 링크는 http:// 또는 https:// 주소로 입력해 주세요.");
        return;
      }
    }
    onSave(kind, { ...fields, name, jira, id: item.id ?? crypto.randomUUID() });
  }
  return (
    <dialog className="editor" ref={dialogRef} aria-labelledby="editor-title" onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={submit}>
        <header className="editor-heading">
          <h2 id="editor-title">{title}</h2>
          <button className="icon-button plain" type="button" onClick={onClose} aria-label="닫기"><FiX /></button>
        </header>
        <label>{kind === "person" ? "이름" : "제목"}
          <input name="name" autoFocus required maxLength={120} defaultValue={item.name ?? ""} />
        </label>
        {kind === "person" && <label>역할 <input name="role" maxLength={40} defaultValue={item.role ?? ""} /></label>}
        {kind === "story" && <>
          <label>상위 에픽
            <select name="epicId" required defaultValue={item.epicId ?? epicId ?? ""}>
              <option value="" disabled>에픽 선택</option>
              {plan.epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.name}</option>)}
            </select>
          </label>
          <label>담당자
            <select name="personId" defaultValue={item.personId ?? personId ?? ""}>
              <option value="">미배정</option>
              {plan.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
        </>}
        {kind !== "person" && <>
          <label>기한 <input name="due" type="date" defaultValue={item.due ?? ""} /></label>
          <label>Jira 링크 <input name="jira" type="url" placeholder="https://…" defaultValue={item.jira ?? ""} /></label>
        </>}
        {appError && <p className="form-error" role="alert">{appError}</p>}
        <footer className="editor-actions">
          <button className="button" type="button" onClick={onClose}>취소</button>
          <button className="button primary" type="submit">{item.id ? "저장" : "추가"}</button>
        </footer>
      </form>
    </dialog>
  );
}

export default function ConnectWbsPage() {
  const [plan, setPlan] = useState(loadPlan);
  const [view, setView] = useState("epic");
  const [start, setStart] = useState(exampleStart);
  const [editor, setEditor] = useState(null);
  const [assignee, setAssignee] = useState(null);
  const [collapsed, setCollapsed] = useState(new Set());
  const [dragPreview, setDragPreview] = useState(null);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState(false);
  const viewport = useRef(null);
  const grid = useRef(null);
  const drag = useRef(null);
  const visibleDays = workdays(start, 20);
  const dateWidth = "var(--day)";
  const byPerson = view === "person";

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(plan)); }
    catch { setSaveError(true); }
  }, [plan]);
  useLayoutEffect(() => { viewport.current.scrollLeft = 0; }, [start]);

  function save(kind, item) {
    const key = { epic: "epics", story: "stories", person: "people" }[kind];
    setPlan((current) => {
      const previous = current[key].find((entry) => entry.id === item.id);
      const updated = { ...(kind === "story" ? { days: [] } : {}), ...previous, ...item };
      return { ...current, [key]: previous ? current[key].map((entry) => entry.id === item.id ? updated : entry) : [...current[key], updated] };
    });
    setCollapsed((current) => {
      const next = new Set(current);
      next.delete("epic:" + item.epicId);
      next.delete("person:" + (item.personId || "unassigned"));
      return next;
    });
    setEditor(null);
    setNotice(item.name + " 저장 완료");
  }

  function toggleGroup(id) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function assignStory(storyId, personId) {
    setPlan((current) => ({
      ...current,
      stories: current.stories.map((story) => story.id === storyId ? { ...story, personId } : story),
    }));
    setCollapsed((current) => {
      const id = "person:" + (personId || "unassigned");
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    setNotice((plan.people.find((person) => person.id === personId)?.name ?? "미배정") + "으로 담당자 변경");
  }

  function paint(id, days, activate) {
    setPlan((current) => ({
      ...current,
      stories: current.stories.map((story) => {
        if (story.id !== id) return story;
        const next = new Set(story.days);
        for (const day of days) activate ? next.add(day) : next.delete(day);
        return { ...story, days: [...next].sort() };
      }),
    }));
  }

  function previewRange(from, to) {
    return visibleDays.slice(Math.min(from, to), Math.max(from, to) + 1);
  }
  function startPaint(event, story, index) {
    if (event.button !== 0 || !event.isPrimary) return;
    if (event.pointerType === "touch") return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const active = { id: story.id, from: index, to: index, activate: !story.days.includes(visibleDays[index]), pointerId: event.pointerId };
    drag.current = active;
    grid.current.setPointerCapture(event.pointerId);
    setDragPreview(active);
  }
  function movePaint(event) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-day-index]");
    if (cell?.dataset.story !== active.id) return;
    const to = Number(cell.dataset.dayIndex);
    if (to === active.to) return;
    drag.current = { ...active, to };
    setDragPreview(drag.current);
  }
  function endPaint(event, commit) {
    const active = drag.current;
    if (!active || (event.pointerId != null && active.pointerId !== event.pointerId)) return;
    drag.current = null;
    setDragPreview(null);
    if (grid.current.hasPointerCapture(active.pointerId)) grid.current.releasePointerCapture(active.pointerId);
    if (!commit) return;
    const range = previewRange(active.from, active.to);
    paint(active.id, range, active.activate);
    setNotice(shortDate(range[0]) + (range.length > 1 ? "–" + shortDate(range.at(-1)) : "") + " 일정 " + (active.activate ? "설정" : "해제"));
  }

  function moveMonth(amount) {
    const current = toDate(start);
    const target = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + amount, 1));
    setStart(monday(keyOf(target)));
  }

  function addStory(epicId, personId) {
    if (!plan.epics.length) {
      setEditor({ kind: "epic" });
      return;
    }
    setEditor({ kind: "story", epicId, personId });
  }

  const groups = byPerson
    ? [...plan.people, ...(plan.stories.some((story) => !story.personId) ? [{ id: "", name: "미배정", role: "" }] : [])]
      .map((person) => ({ id: "person:" + (person.id || "unassigned"), title: person.name, badge: person.role,
        item: person, stories: plan.stories.filter((story) => story.personId === person.id) }))
    : plan.epics.map((epic) => ({ id: "epic:" + epic.id, title: epic.name, item: epic,
      stories: plan.stories.filter((story) => story.epicId === epic.id) }));
  const currentMonth = toDate(addDays(start, 3));
  const weekGroups = Array.from({ length: visibleDays.length / 5 }, (_, index) => visibleDays[index * 5]);
  const selection = dragPreview ? previewRange(dragPreview.from, dragPreview.to) : [];

  return (
    <main className="wbs-app">
      <header className="brand-bar">
        <span className="app-icon" aria-hidden="true"><FiGrid /></span>
        <h1>커넥트 WBS</h1>
        <span className="workspace-label">예시 데이터 · 이 브라우저에 저장</span>
        <a className="sandbox-home" href="../">샌드박스 홈</a>
      </header>
      <div className="toolbar">
        <div className="period-controls">
          <button className="icon-button" onClick={() => setStart(addDays(start, -7))} aria-label="이전 주"><FiChevronLeft /></button>
          <button className="month" onClick={() => setEditor({ kind: "date" })} aria-label="기준일 선택">
            {currentMonth.getUTCFullYear()}년 {currentMonth.getUTCMonth() + 1}월 <FiCalendar />
          </button>
          <button className="icon-button" onClick={() => setStart(addDays(start, 7))} aria-label="다음 주"><FiChevronRight /></button>
          <button className="button today" onClick={() => setStart(monday(todayKey()))}>오늘</button>
        </div>
        <div className="toolbar-end">
          <div className="view-switch" aria-label="보기 방식">
            <button onClick={() => setView("epic")} aria-pressed={!byPerson}><FiLayers />에픽별</button>
            <button onClick={() => setView("person")} aria-pressed={byPerson}><FiUsers />사람별</button>
          </div>
          <button className="button" onClick={() => setEditor({ kind: "person" })}><FiPlus />사람 추가</button>
        </div>
      </div>

      <div className="timeline-viewport" ref={viewport} tabIndex={0} aria-label="업무 일정, 평일">
        <div className="grid" ref={grid} onPointerMove={movePaint}
          onPointerUp={(event) => endPaint(event, true)} onPointerCancel={(event) => endPaint(event, false)}
          onLostPointerCapture={(event) => endPaint(event, false)}
          onKeyDown={(event) => { if (event.key === "Escape" && drag.current) endPaint(event, false); }}
          style={{ "--date-columns": `repeat(${visibleDays.length}, ${dateWidth})` }}>
          <div className="grid-row grid-head">
            <div className="fixed head-labels">
              <span>담당자</span>
              <div className="work-heading">
                <span>업무</span>
                <button className="button primary add-epic" onClick={() => setEditor({ kind: "epic" })}><FiPlus />에픽 추가</button>
              </div>
              <span>기한</span>
            </div>
            <div className="date-headers">
              <div className="week-labels">
                {weekGroups.map((week) => <div key={week}>{shortDate(week)} 주</div>)}
              </div>
              <div className="dates">
                {visibleDays.map((date) => <div key={date} className={date === todayKey() ? "is-today" : ""}>{shortDate(date)} <span>{weekdays[toDate(date).getUTCDay()]}</span></div>)}
              </div>
            </div>
          </div>

          {groups.map((group) => {
            const isClosed = collapsed.has(group.id);
            const epic = byPerson ? null : group.item;
            return (
              <React.Fragment key={group.id}>
                <div className="grid-row group-row">
                  <div className="fixed group-label">
                    <button className="icon-button plain toggle" onClick={() => toggleGroup(group.id)} aria-expanded={!isClosed} aria-label={group.title + (isClosed ? " 펼치기" : " 접기")}>
                      {isClosed ? <FiChevronRight /> : <FiChevronDown />}
                    </button>
                    <span className="group-icon" aria-hidden="true">{byPerson ? <FiUsers /> : <FiLayers />}</span>
                    <button className="text-button group-name" onClick={() => setEditor({ kind: byPerson ? "person" : "epic", item: group.item })}
                      disabled={byPerson && !group.item.id}>{group.title}</button>
                    {group.badge && <span className="group-role">{group.badge}</span>}
                    {epic?.jira && <a className="jira" href={epic.jira} target="_blank" rel="noreferrer" aria-label={epic.name + " Jira"}><FiLink /></a>}
                    {!byPerson && <button className="text-button group-add" onClick={() => addStory(epic.id)}><FiPlus />스토리 추가</button>}
                    <span className="group-due">{epic?.due ? shortDate(epic.due) : ""}</span>
                  </div>
                  <div className="group-track">
                    {epic?.due && visibleDays.includes(epic.due) && <span className="epic-milestone" style={{ gridColumn: visibleDays.indexOf(epic.due) + 1 }} title="에픽 기한"><i /></span>}
                  </div>
                </div>

                {!isClosed && group.stories.map((story) => {
                  const person = plan.people.find((item) => item.id === story.personId);
                  const parent = plan.epics.find((item) => item.id === story.epicId);
                  return (
                    <div className="grid-row story-row" key={story.id}>
                      <div className="fixed story-label">
                        <button className="owner owner-button"
                          aria-label={story.name + " 담당자 변경 · " + (person?.name ?? "미배정")}
                          aria-haspopup="listbox" aria-expanded={assignee?.storyId === story.id}
                          onClick={(event) => setAssignee({ storyId: story.id, anchor: event.currentTarget })}>
                          <span>{person?.name ?? "미배정"}</span><FiChevronDown aria-hidden="true" />
                        </button>
                        <span className="story-main">
                          {story.jira && <a className="jira" href={story.jira} target="_blank" rel="noreferrer" aria-label={story.name + " Jira"}><FiLink /></a>}
                          <button className="text-button story-title" title={story.name} onClick={() => setEditor({ kind: "story", item: story })}>{story.name}</button>
                          {byPerson && <small title={parent?.name}>{parent?.name}</small>}
                        </span>
                        <span className="due">{shortDate(story.due)}</span>
                      </div>
                      <div className="cells">
                        {visibleDays.map((date, index) => {
                          const planned = story.days.includes(date);
                          const isPreview = dragPreview?.id === story.id && selection.includes(date);
                          return <button key={date} className="day-cell" data-day-index={index} data-story={story.id} data-date={date}
                            data-preview={isPreview ? dragPreview.activate ? "add" : "remove" : undefined}
                            aria-pressed={planned} aria-label={story.name + " " + shortDate(date) + " 일정" + (story.due === date ? " · 기한" : "")}
                            onPointerDown={(event) => startPaint(event, story, index)}
                            onClick={(event) => { if (event.detail === 0 || event.nativeEvent.pointerType === "touch") paint(story.id, [date], !planned); }}>
                            {story.due === date && <i className="milestone" aria-hidden="true" />}
                            {isPreview && index === Math.max(dragPreview.from, dragPreview.to) && selection.length > 1 &&
                              <span className="range-label" aria-hidden="true">{shortDate(selection[0])}–{shortDate(selection.at(-1))} · {selection.length}일</span>}
                          </button>;
                        })}
                      </div>
                    </div>
                  );
                })}
                {byPerson && !isClosed && <div className="grid-row add-row">
                  <div className="fixed add-label">
                    <button className="text-button add-action" onClick={() => addStory(undefined, group.item.id)}>
                      <FiPlus />업무 추가
                    </button>
                  </div><div />
                </div>}
              </React.Fragment>
            );
          })}
          {!groups.length && <div className="grid-row add-row"><div className="fixed add-label empty">등록된 {byPerson ? "사람이" : "에픽이"} 없습니다.</div><div /></div>}
        </div>
      </div>

      <footer className="screen-footer">
        <span><span className="legend-cell" /> 클릭해서 켜기·끄기</span>
        <span>드래그해서 여러 날 선택</span>
        <span><i className="milestone" aria-hidden="true" /> 기한</span>
        <span className="status" role="status">{saveError ? "브라우저 저장을 사용할 수 없습니다." : notice}</span>
      </footer>

      {editor?.kind === "date" && <DateEditor start={start} onClose={() => setEditor(null)} onPick={(date) => {
        setStart(monday(date)); setEditor(null);
      }} moveMonth={moveMonth} />}
      {editor && editor.kind !== "date" && <Editor editor={editor} plan={plan} onClose={() => setEditor(null)} onSave={save} />}
      {assignee && <AssigneePicker key={assignee.storyId}
        anchor={assignee.anchor} people={plan.people}
        selectedId={plan.stories.find((story) => story.id === assignee.storyId)?.personId}
        onClose={() => setAssignee(null)}
        onPick={(id) => { assignStory(assignee.storyId, id); setAssignee(null); }} />}
    </main>
  );
}

const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const searchKey = (value) => value.normalize("NFC").replace(/\s/g, "").toLocaleLowerCase("ko-KR");
function initialSearchKey(value) {
  return Array.from(searchKey(value), (character) => {
    const code = character.charCodeAt(0) - 0xac00;
    return code >= 0 && code <= 11171 ? initials[Math.floor(code / 588)] : character;
  }).join("");
}

function AssigneePicker({ anchor, people, selectedId, onClose, onPick }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(() => selectedId ? Math.max(0, people.findIndex((person) => person.id === selectedId)) : people.length);
  const [position, setPosition] = useState({});
  const panel = useRef(null);
  const input = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const listId = React.useId();
  const needle = searchKey(query);
  const candidates = [...people, { id: "", name: "미배정" }].filter((person) =>
    searchKey(person.name).includes(needle) || initialSearchKey(person.name).includes(needle));

  useLayoutEffect(() => {
    function placePanel() {
      if (!anchor.isConnected) { closeRef.current(); return; }
      const rect = anchor.getBoundingClientRect();
      const viewport = anchor.closest(".timeline-viewport")?.getBoundingClientRect();
      if (viewport && (rect.bottom < viewport.top || rect.top > viewport.bottom)) {
        closeRef.current();
        return;
      }
      const width = Math.min(268, window.innerWidth - 16);
      const above = rect.top - 12;
      const below = window.innerHeight - rect.bottom - 12;
      const openAbove = below < 260 && above > below;
      setPosition({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        width,
        maxHeight: Math.min(300, openAbove ? above : below),
        ...(openAbove ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      });
    }
    function dismissOutside(event) {
      if (!panel.current?.contains(event.target)) closeRef.current();
    }
    placePanel();
    input.current?.focus({ preventScroll: true });
    window.addEventListener("resize", placePanel);
    window.addEventListener("scroll", placePanel, true);
    document.addEventListener("pointerdown", dismissOutside);
    return () => {
      window.removeEventListener("resize", placePanel);
      window.removeEventListener("scroll", placePanel, true);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [anchor]);

  function choose(person) {
    anchor.focus({ preventScroll: true });
    onPick(person.id);
  }

  function keyDown(event) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      anchor.focus({ preventScroll: true });
      onClose();
    } else if (event.key === "Tab") {
      anchor.focus({ preventScroll: true });
      onClose();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && candidates.length) {
      event.preventDefault();
      const next = (active + (event.key === "ArrowDown" ? 1 : -1) + candidates.length) % candidates.length;
      setActive(next);
      document.getElementById(listId + "-" + next)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && candidates[active]) {
      event.preventDefault();
      choose(candidates[active]);
    }
  }

  return createPortal(
    <div className="assignee-picker" ref={panel} style={position} onKeyDown={keyDown}
      onBlur={(event) => { if (event.relatedTarget && !panel.current?.contains(event.relatedTarget)) onClose(); }}>
      <label className="assignee-search"><FiSearch aria-hidden="true" />
        <input ref={input} role="combobox" aria-label="담당자 이름 검색" aria-expanded="true"
          aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={candidates[active] ? listId + "-" + active : undefined}
          placeholder="이름 검색" autoComplete="off" value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }} />
      </label>
      <div className="assignee-options" id={listId} role="listbox" aria-label="담당자 후보">
        {candidates.map((person, index) =>
          <button key={person.id} id={listId + "-" + index} role="option" type="button" tabIndex={-1}
            aria-selected={person.id === (selectedId ?? "")} data-active={index === active}
            onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(person)}>
            <span>{person.name}</span>{person.role && <small>{person.role}</small>}
            {person.id === (selectedId ?? "") && <FiCheck aria-hidden="true" />}
          </button>)}
      </div>
      {!candidates.length && <p className="assignee-empty" role="status">검색 결과가 없습니다.</p>}
    </div>,
    document.body,
  );
}

function DateEditor({ start, onClose, onPick, moveMonth }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog className="editor" ref={ref} aria-labelledby="date-title" onCancel={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      const day = new FormData(event.currentTarget).get("day");
      if (day) onPick(day);
    }}>
      <header className="editor-heading"><h2 id="date-title">기준일 선택</h2><button className="icon-button plain" type="button" aria-label="닫기" onClick={onClose}><FiX /></button></header>
      <label>날짜 <input autoFocus type="date" name="day" required key={start} defaultValue={start} /></label>
      <footer className="editor-actions date-actions">
        <button className="button" type="button" onClick={() => moveMonth(-1)}><FiChevronLeft />이전 달</button>
        <button className="button" type="button" onClick={() => moveMonth(1)}>다음 달<FiChevronRight /></button>
        <button className="button primary" type="submit">이동</button>
      </footer>
    </form>
  </dialog>;
}
