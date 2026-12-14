import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuGripVertical, LuPanelLeftClose, LuPanelLeftOpen } from "react-icons/lu";
import { addDays, calendarRange, dateIndex, daySize, firstOfMonth, isWeekday, monday, todayKey, toDate, weekLabel } from "./calendar.mjs";
import { itemList, moveItem, resolveDrop, siblingDrop, workDepth, workRemovalIds } from "./hierarchy.mjs";
import { useWbsPlan } from "./shared-sheet.mjs";
import { FiBookmark, FiCalendar, FiCheck, FiChevronDown, FiChevronLeft, FiChevronRight, FiCopy, FiLayers, FiLink, FiPlus, FiSearch, FiUsers, FiX, FiZap } from "react-icons/fi";

const storageKey = "connect-wbs-local-v1";
const campaignIcon = require("../../../assets/wbs/campaign.svg");
const workIcons = { epic: FiZap, story: FiBookmark, subtask: FiCopy, person: FiUsers };
const koreanNames = new Intl.Collator("ko");
const weekBuffer = 10;
const rowDropSelector = "[data-drop-id]";
const rowDragThreshold = 4;
const rowScrollZone = 48;
const rowKey = (kind, id) => kind + ":" + id;
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const peopleSeed = [
  { id: "plan", name: "기획 담당", role: "기획" },
  { id: "dev", name: "개발 담당", role: "개발" },
  { id: "qa", name: "QA 담당", role: "QA" },
];

function workdays(start, count) {
  const result = [];
  for (let day = start; result.length < count; day = addDays(day, 1)) {
    if (isWeekday(day)) result.push(day);
  }
  return result;
}
function shortDate(key) {
  if (!key) return "—";
  const date = toDate(key);
  return (date.getUTCMonth() + 1) + "/" + date.getUTCDate();
}
const seed = {
  people: peopleSeed,
  epics: [
    { id: "privacy", name: "예약 화면 개선", due: "2026-12-22", jira: "", days: [] },
    { id: "payment", name: "결제 사용성 개선", due: "2026-12-23", jira: "", days: [] },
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
  subtasks: [
    { id: "t1", storyId: "s2", personId: "dev", name: "입력 폼 문구 적용", due: "2026-12-18", jira: "", days: ["2026-12-17", "2026-12-18"] },
    { id: "t2", storyId: "s2", personId: "qa", name: "예약 화면 확인", due: "2026-12-21", jira: "", days: ["2026-12-21"] },
  ],
};
function loadPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.people) && Array.isArray(saved.epics) && Array.isArray(saved.stories)) {
      return { ...saved, subtasks: Array.isArray(saved.subtasks) ? saved.subtasks : [] };
    }
  } catch {}
  return seed;
}

function Editor({ editor, plan, onClose, onSave, onRemovePerson, onRemoveWork }) {
  const dialogRef = useRef(null);
  const cancelRemoval = useRef(null);
  const workTitle = useRef(null);
  const [appError, setAppError] = useState("");
  const [workMode, setWorkMode] = useState("details");
  const [person, setPerson] = useState(null);
  const [personToRemove, setPersonToRemove] = useState(null);
  const [peopleQuery, setPeopleQuery] = useState("");
  const managesPeople = editor.kind === "people";
  const showPeople = managesPeople && !person && !personToRemove;
  const peopleNeedle = searchKey(peopleQuery);
  const visiblePeople = showPeople
    ? plan.people.filter((entry) => matchesRosterSearch(entry, peopleNeedle))
      .sort((a, b) => koreanNames.compare(a.name, b.name))
    : [];
  const kind = person ? "person" : editor.kind;
  const { item: selectedItem, epicId, storyId, personId } = editor;
  const item = selectedItem
    ? plan[itemList[kind]].find((entry) => entry.id === selectedItem.id) ?? selectedItem
    : person ?? {};
  const existingWork = Boolean(selectedItem?.id) && kind !== "person";
  const showDetails = existingWork && workMode === "details";
  const removingWork = existingWork && workMode === "remove";
  const removal = removingWork ? item : personToRemove;
  const workIds = removingWork ? workRemovalIds(plan, kind, item.id) : null;
  const extraStories = workIds ? workIds.stories.size - Number(kind === "story") : 0;
  const extraTasks = workIds ? workIds.subtasks.size - Number(kind === "subtask") : 0;
  const included = [
    extraStories > 0 && "스토리 " + extraStories + "개",
    extraTasks > 0 && "하위 작업 " + extraTasks + "개",
  ].filter(Boolean).join(", ");
  const names = { epic: "에픽", story: "스토리", subtask: "하위 작업", person: "인원" };
  const modeLabel = removal ? " 삭제" : showDetails ? " 상세" : item.id ? " 수정" : " 추가";
  const title = showPeople ? "인원 관리" : (personToRemove ? names.person : names[kind]) + modeLabel;
  useEffect(() => { dialogRef.current.showModal(); }, []);
  useLayoutEffect(() => { cancelRemoval.current?.focus(); }, [removal]);
  useLayoutEffect(() => { workTitle.current?.focus(); }, [showDetails]);

  function returnToPeople() {
    setAppError("");
    setPerson(null);
    setPersonToRemove(null);
  }

  function cancelEdit() {
    if (person || personToRemove) returnToPeople();
    else if (existingWork && !showDetails) returnToDetails();
    else onClose();
  }

  function returnToDetails() {
    setAppError("");
    setWorkMode("details");
  }

  function confirmRemoval() {
    if (removingWork) {
      onRemoveWork(kind, item);
    } else {
      onRemovePerson(personToRemove);
      returnToPeople();
    }
  }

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
    const id = item.id ?? crypto.randomUUID();
    if (kind === "person") {
      const updated = { id, name, role: fields.role.trim(), email: fields.email.trim() };
      onSave(kind, updated);
      if (managesPeople && !matchesRosterSearch(updated, peopleNeedle)) setPeopleQuery("");
    } else onSave(kind, { ...fields, id, name, jira });
    if (managesPeople) returnToPeople();
    if (existingWork) returnToDetails();
  }
  return (
    <dialog className={showPeople ? "editor people-dialog" : "editor"} ref={dialogRef} aria-labelledby="editor-title"
      aria-describedby={removal ? "delete-description" : undefined}
      onCancel={(event) => { event.preventDefault(); cancelEdit(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="editor-content">
        <header className="editor-heading">
          <h2 id="editor-title">{title}</h2>
          <button className="icon-button plain" type="button" onClick={onClose} aria-label="닫기"><FiX /></button>
        </header>
        {removal ? <>
          <div className="delete-description" id="delete-description">
            <p><strong>{removal.name}</strong>{removingWork ? " 업무를 삭제할까요?" : " 님을 삭제할까요?"}</p>
            {removingWork ? <>
              {included && <p>{included}도 함께 삭제됩니다.</p>}
              <p>삭제한 업무는 복구할 수 없습니다.</p>
            </> : <p>기존 업무는 유지되며 담당자는 미배정으로 바뀝니다.</p>}
          </div>
          <footer className="editor-actions">
            <button className="button" type="button" ref={cancelRemoval} onClick={cancelEdit}>취소</button>
            <button className="button primary danger" type="button" onClick={confirmRemoval}>삭제</button>
          </footer>
        </> : showPeople ? <>
          {visiblePeople.length > 0 ? <ul className="people-list" aria-label="등록된 인원">
            {visiblePeople.map((entry) => <li key={entry.id}>
              <div className="person-details">
                <strong>{entry.name}</strong>
                <span>{entry.role || "역할 미지정"}</span>
                {entry.email && <span className="person-email">{entry.email}</span>}
              </div>
              <div className="person-actions">
                <button className="button" type="button" aria-label={entry.name + " 수정"}
                  onClick={() => setPerson(entry)}>수정</button>
                <button className="button danger" type="button" aria-label={entry.name + " 삭제"}
                  onClick={() => setPersonToRemove(entry)}>삭제</button>
              </div>
            </li>)}
          </ul> : <p className="people-empty" role="status">
            {plan.people.length ? "검색 결과가 없습니다." : "등록된 인원이 없습니다."}
          </p>}
          <footer className="editor-actions people-toolbar">
            <input type="search" aria-label="인원 검색" placeholder="인원 검색" autoComplete="off"
              value={peopleQuery} onChange={(event) => setPeopleQuery(event.target.value)} />
            <button className="button primary" type="button" autoFocus
              onClick={() => setPerson({})}><FiPlus aria-hidden="true" />인원 추가</button>
          </footer>
        </> : showDetails ? <>
          <h3 className="work-detail-title" tabIndex={-1} ref={workTitle}>{item.name}</h3>
          <dl className="work-detail-fields">
            {kind === "story" && <>
              <dt>상위 에픽</dt><dd>{plan.epics.find((epic) => epic.id === item.epicId)?.name ?? "—"}</dd>
            </>}
            {kind === "subtask" && <>
              <dt>상위 스토리</dt><dd>{plan.stories.find((story) => story.id === item.storyId)?.name ?? "—"}</dd>
            </>}
            <dt>담당자</dt><dd>{plan.people.find((owner) => owner.id === item.personId)?.name ?? "미배정"}</dd>
            {kind === "epic" && <><dt>시작일</dt><dd>{item.days?.[0] ?? "—"}</dd></>}
            <dt>기한</dt><dd>{item.due || "—"}</dd>
            <dt>Jira 링크</dt><dd>{item.jira ? <a href={item.jira} target="_blank" rel="noreferrer">Jira 열기</a> : "—"}</dd>
          </dl>
          <footer className="editor-actions">
            <button className="button danger" type="button" onClick={() => setWorkMode("remove")}>삭제</button>
            <button className="button primary" type="button" onClick={() => setWorkMode("edit")}>수정</button>
          </footer>
        </> : <form className="editor-fields" onSubmit={submit}>
          <label>{kind === "person" ? "이름" : "제목"}
            <input name="name" autoFocus required maxLength={120} defaultValue={item.name ?? ""} />
          </label>
          {kind === "person" && <>
            <label>역할 <input name="role" maxLength={40} defaultValue={item.role ?? ""} /></label>
            <label>이메일 (선택)
              <input name="email" type="email" maxLength={254} autoComplete="off"
                defaultValue={item.email ?? ""} />
            </label>
          </>}
          {kind === "story" &&
            <label>상위 에픽
              <select name="epicId" required defaultValue={item.epicId ?? epicId ?? ""}>
                <option value="" disabled>에픽 선택</option>
                {plan.epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.name}</option>)}
              </select>
            </label>}
          {kind === "subtask" &&
            <label>상위 스토리
              <select name="storyId" required defaultValue={item.storyId ?? storyId ?? ""}>
                {plan.epics.map((epic) => <optgroup key={epic.id} label={epic.name}>
                  {plan.stories.filter((story) => story.epicId === epic.id).map((story) =>
                    <option key={story.id} value={story.id}>{story.name}</option>)}
                </optgroup>)}
              </select>
            </label>}
          {kind !== "person" &&
            <label>담당자
              <select name="personId" defaultValue={item.personId ?? personId ?? ""}>
                <option value="">미배정</option>
                {plan.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>}
          {kind !== "person" && <>
            <label>기한 <input name="due" type="date" defaultValue={item.due ?? ""} /></label>
            <label>Jira 링크 <input name="jira" type="url" placeholder="https://…" defaultValue={item.jira ?? ""} /></label>
          </>}
          {appError && <p className="form-error" role="alert">{appError}</p>}
          <footer className="editor-actions">
            <button className="button" type="button" onClick={cancelEdit}>취소</button>
            <button className="button primary" type="submit">{item.id ? "저장" : "추가"}</button>
          </footer>
        </form>}
      </div>
    </dialog>
  );
}

function DayTooltip({ anchor, name }) {
  const tooltip = useRef(null);
  useLayoutEffect(() => {
    function place() {
      const node = tooltip.current;
      const cell = anchor.getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      const center = cell.left + (cell.width - bounds.width) / 2;
      const left = Math.max(8, Math.min(center, window.innerWidth - bounds.width - 8));
      const below = cell.bottom + 4;
      const top = below + bounds.height <= window.innerHeight - 8
        ? below : Math.max(8, cell.top - bounds.height - 4);
      node.style.left = left + "px";
      node.style.top = top + "px";
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor, name]);
  return createPortal(<div className="day-tooltip" role="tooltip" ref={tooltip}>{name}</div>, document.body);
}

export default function ConnectWbsPage() {
  const storage = useWbsPlan(loadPlan, storageKey);
  if (!storage.ready) return <main className="wbs-app">
    <header className="brand-bar"><h1>Campaign</h1></header>
    <div className="shared-status" role="status">
      {storage.message || "Google 시트에서 공용 일정을 불러오는 중입니다."}
      {storage.status === "read-error" && <button className="button" onClick={storage.reload}>다시 시도</button>}
    </div>
  </main>;
  return <ConnectWbsBoard storage={storage} />;
}

function ConnectWbsBoard({ storage }) {
  const { plan, setPlan, shared, sheetUrl, status, message, retry, reload } = storage;
  const [view, setView] = useState("epic");
  const [panelOpen, setPanelOpen] = useState(true);
  const [today, setToday] = useState(todayKey);
  const [windowDays, setWindowDays] = useState({ first: 0, count: 20, atEnd: false });
  const [editor, setEditor] = useState(null);
  const [assignee, setAssignee] = useState(null);
  const [dayTooltip, setDayTooltip] = useState(null);
  const [collapsed, setCollapsed] = useState(new Set());
  const [dragPreview, setDragPreview] = useState(null);
  const [notice, setNotice] = useState("");
  const viewport = useRef(null);
  const footer = useRef(null);
  const grid = useRef(null);
  const headings = useRef(null);
  const gridHeader = useRef(null);
  const drag = useRef(null);
  const rowDrag = useRef(null);
  const rowPreview = useRef(null);
  const previousDays = useRef(null);
  const month = firstOfMonth(today);
  const { min, max, days } = useMemo(() => calendarRange(month), [month]);
  const firstDay = days[Math.min(windowDays.first, days.length - 1)];
  const currentMonth = toDate(firstDay);
  const renderStart = Math.max(0, Math.min(windowDays.first, days.length - 1) - weekBuffer);
  const visibleDays = days.slice(renderStart, windowDays.first + windowDays.count + weekBuffer);
  const weeks = [];
  visibleDays.forEach((date, index) => {
    const start = monday(date);
    if (weeks.at(-1)?.start === start) weeks.at(-1).span++;
    else weeks.push({ start, index, span: 1 });
  });
  const byPerson = view === "person";

  useEffect(() => {
    let timer;
    function syncDate() {
      window.clearTimeout(timer);
      const now = new Date();
      const current = todayKey(now);
      setToday(current);
      const nextMidnight = new Date(addDays(current, 1) + "T00:00:00+09:00");
      timer = window.setTimeout(syncDate, Math.max(1, nextMidnight - now));
    }
    syncDate();
    window.addEventListener("focus", syncDate);
    document.addEventListener("visibilitychange", syncDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", syncDate);
      document.removeEventListener("visibilitychange", syncDate);
    };
  }, []);

  function measureTimeline() {
    const element = viewport.current;
    const fixedWidth = headings.current.offsetWidth;
    const first = Math.floor(element.scrollLeft / daySize);
    const count = Math.max(1, Math.ceil((element.clientWidth - fixedWidth) / daySize) + 1);
    const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1;
    setWindowDays((previous) => previous.first === first && previous.count === count && previous.atEnd === atEnd
      ? previous : { first, count, atEnd });
  }

  useLayoutEffect(() => {
    const offset = viewport.current.scrollLeft;
    const previousDay = previousDays.current?.[Math.floor(offset / daySize)];
    const target = previousDay ?? today;
    viewport.current.scrollLeft = dateIndex(days, target) * daySize + offset % daySize;
    previousDays.current = days;
    measureTimeline();
  }, [days]);

  useLayoutEffect(() => {
    const timeline = viewport.current;
    const statusBar = footer.current;
    function reserveStatusBarSpace() {
      timeline.style.marginBlockEnd = statusBar.getBoundingClientRect().height + "px";
    }
    reserveStatusBarSpace();
    const observer = new ResizeObserver((entries) => {
      if (entries.some(({ target }) => target === statusBar)) reserveStatusBarSpace();
      measureTimeline();
    });
    observer.observe(timeline);
    observer.observe(headings.current);
    observer.observe(statusBar, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const cancel = () => endRowDrag({}, false);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      cancelAnimationFrame(rowDrag.current?.frame);
    };
  }, []);

  function jumpTo(date) {
    viewport.current.scrollLeft = dateIndex(days, date) * daySize;
    measureTimeline();
  }

  function save(kind, item) {
    const key = itemList[kind];
    setPlan((current) => {
      const previous = current[key].find((entry) => entry.id === item.id);
      const updated = { ...(kind !== "person" ? { days: [] } : {}), ...previous, ...item };
      return { ...current, [key]: previous ? current[key].map((entry) => entry.id === item.id ? updated : entry) : [...current[key], updated] };
    });
    setCollapsed((current) => {
      const next = new Set(current);
      next.delete("epic:" + (item.epicId ?? plan.stories.find((story) => story.id === item.storyId)?.epicId));
      next.delete("story:" + item.storyId);
      next.delete("person:" + (item.personId || "unassigned"));
      return next;
    });
    if (editor?.kind !== "people" && (kind === "person" || !editor?.item?.id)) setEditor(null);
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

  function removePerson(person) {
    function unassign(item) {
      return item.personId === person.id ? { ...item, personId: "" } : item;
    }
    setPlan((current) => ({
      ...current,
      people: current.people.filter((entry) => entry.id !== person.id),
      epics: current.epics.map(unassign),
      stories: current.stories.map(unassign),
      subtasks: current.subtasks.map(unassign),
    }));
    setCollapsed((current) => {
      const next = new Set(current);
      next.delete("person:" + person.id);
      next.delete("person:unassigned");
      return next;
    });
    setNotice(person.name + " 삭제 완료");
  }

  function removeWork(kind, item) {
    setPlan((current) => {
      const ids = workRemovalIds(current, kind, item.id);
      return {
        ...current,
        epics: current.epics.filter((epic) => !ids.epics.has(epic.id)),
        stories: current.stories.filter((story) => !ids.stories.has(story.id)),
        subtasks: current.subtasks.filter((task) => !ids.subtasks.has(task.id)),
      };
    });
    setEditor(null);
    setNotice(item.name + " 삭제 완료");
  }

  function assignWork(kind, id, personId) {
    setPlan((current) => ({
      ...current,
      [itemList[kind]]: current[itemList[kind]].map((item) => item.id === id ? { ...item, personId } : item),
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

  function paint(kind, id, days, activate) {
    setPlan((current) => ({
      ...current,
      [itemList[kind]]: current[itemList[kind]].map((item) => {
        if (item.id !== id) return item;
        const next = new Set(item.days ?? []);
        for (const day of days) activate ? next.add(day) : next.delete(day);
        return { ...item, days: [...next].sort() };
      }),
    }));
  }

  function previewRange(from, to) {
    const first = from < to ? from : to;
    const last = from < to ? to : from;
    return days.filter((day) => day >= first && day <= last);
  }
  function startPaint(event, kind, id, date, planned) {
    if (event.button !== 0 || !event.isPrimary) return;
    if (event.pointerType === "touch") return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const active = { id, kind, from: date, to: date, activate: !planned, pointerId: event.pointerId };
    drag.current = active;
    grid.current.setPointerCapture(event.pointerId);
    setDragPreview(active);
  }
  function movePaint(event) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-date][data-work-id]");
    if (cell?.dataset.workId !== active.id || cell.dataset.workKind !== active.kind) return;
    const to = cell.dataset.date;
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
    if (!range.length) return;
    paint(active.kind, active.id, range, active.activate);
    setNotice(shortDate(range[0]) + (range.length > 1 ? "–" + shortDate(range.at(-1)) : "") + " 일정 " + (active.activate ? "설정" : "해제"));
  }

  function applyRowMove(source, drop) {
    if (!drop) return;
    setPlan((current) => moveItem(current, source, drop));
    if (drop.parentId) {
      setCollapsed((current) => {
        const next = new Set(current);
        if (source.kind === "story") next.delete("epic:" + drop.parentId);
        if (source.kind === "subtask") {
          next.delete("story:" + drop.parentId);
          next.delete("epic:" + plan.stories.find((story) => story.id === drop.parentId)?.epicId);
        }
        return next;
      });
    }
    setNotice("업무 위치를 변경했습니다.");
  }

  function startRowDrag(event, source, name) {
    if (!event.isPrimary || event.button !== 0 || drag.current || rowDrag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    rowDrag.current = {
      source, name, pointerId: event.pointerId, pointerType: event.pointerType,
      sourceRow: event.currentTarget.closest(rowDropSelector),
      startX: event.clientX, startY: event.clientY,
      frame: null, drop: null, indicator: null,
    };
    grid.current.setPointerCapture(event.pointerId);
  }

  function moveRowDrag(event) {
    const active = rowDrag.current;
    if (!active || event.pointerId !== active.pointerId) return;
    const { clientX: x, clientY: y } = event;
    if (!active.started) {
      if (Math.hypot(x - active.startX, y - active.startY) < rowDragThreshold) return;
      active.started = true;
      active.rows = new Map(Array.from(grid.current.querySelectorAll(rowDropSelector), (row) =>
        [rowKey(row.dataset.dropKind, row.dataset.dropId), row]));
      active.sourceRow.dataset.rowDragging = "";
      grid.current.dataset.rowDragActive = "";
      rowPreview.current.textContent = active.name;
      rowPreview.current.hidden = false;
      active.previewWidth = rowPreview.current.offsetWidth;
      active.previewHeight = rowPreview.current.offsetHeight;
      setDayTooltip(null);
      setAssignee(null);
    }
    active.x = x;
    active.y = y;
    requestRowFrame(active);
  }

  function requestRowFrame(active) {
    if (active.frame !== null) return;
    active.frame = requestAnimationFrame((now) => {
      active.frame = null;
      const { x, y } = active;
      const element = viewport.current;
      const bounds = element.getBoundingClientRect();
      const rowTop = gridHeader.current.getBoundingClientRect().bottom;
      const bottom = bounds.top + element.clientTop + element.clientHeight;
      const inWidth = x >= bounds.left && x < bounds.left + element.clientWidth;
      const zone = Math.min(rowScrollZone, (bottom - rowTop) / 2);
      let scrolling = false;
      if (inWidth && zone > 0 && y >= bounds.top && y < bottom) {
        const edgeDistance = Math.max(rowTop + zone - y, y - (bottom - zone), 0);
        if (edgeDistance > 0) {
          const before = element.scrollTop;
          const elapsed = Math.min(now - (active.lastScrollFrame ?? now - 16.7), 32);
          const direction = y < rowTop + zone ? -1 : 1;
          const speed = direction * (2 + 15 * Math.min(1, edgeDistance / zone) ** 2);
          element.scrollTop += speed * elapsed / 16.7;
          scrolling = before !== element.scrollTop;
        }
      }
      active.lastScrollFrame = scrolling ? now : undefined;
      updateRowDrop(active, x, y);

      const offsetY = active.pointerType === "touch" ? -active.previewHeight - 12 : 12;
      const left = Math.max(4, Math.min(window.innerWidth - active.previewWidth - 4, x + 12));
      const top = Math.max(4, Math.min(window.innerHeight - active.previewHeight - 4, y + offsetY));
      rowPreview.current.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      if (scrolling) requestRowFrame(active);
    });
  }

  function updateRowDrop(active, x, y) {
    const row = document.elementFromPoint(x, y)?.closest(rowDropSelector);
    let drop = null;
    if (row && grid.current.contains(row)) {
      const rect = row.getBoundingClientRect();
      const target = { kind: row.dataset.dropKind, id: row.dataset.dropId };
      drop = resolveDrop(plan, active.source, target, (y - rect.top) / rect.height, active.drop);
    }
    const previous = active.drop;
    if (previous?.position === drop?.position && previous?.target.kind === drop?.target.kind &&
      previous?.target.id === drop?.target.id) return;

    active.indicator?.removeAttribute("data-drop-state");
    active.drop = drop;
    active.indicator = null;
    if (!drop) return;
    const { target, position } = drop;
    let indicator = active.rows.get(rowKey(target.kind, target.id));
    // Show the insertion line after the entire visible group.
    if (position === "after") {
      while (workDepth[indicator.nextElementSibling?.dataset.dropKind] > workDepth[target.kind]) {
        indicator = indicator.nextElementSibling;
      }
    }
    indicator.dataset.dropState = position;
    active.indicator = indicator;
  }

  function endRowDrag(event, commit) {
    const active = rowDrag.current;
    if (!active || (event.pointerId != null && active.pointerId !== event.pointerId)) return;
    if (commit && active.started) updateRowDrop(active, event.clientX, event.clientY);
    rowDrag.current = null;
    cancelAnimationFrame(active.frame);
    active.indicator?.removeAttribute("data-drop-state");
    active.sourceRow.removeAttribute("data-row-dragging");
    grid.current.removeAttribute("data-row-drag-active");
    rowPreview.current.hidden = true;
    if (grid.current.hasPointerCapture(active.pointerId)) grid.current.releasePointerCapture(active.pointerId);
    if (commit && active.started) applyRowMove(active.source, active.drop);
  }

  function dropArea(kind, id) {
    return byPerson ? {} : {
      "data-drop-kind": kind, "data-drop-id": id,
    };
  }

  function grip(kind, item) {
    const source = { kind, id: item.id };
    return <button className="row-grip" type="button" aria-label={item.name + " 위치 이동"}
      title="드래그하여 이동 · 방향키로 순서 변경"
      onPointerDown={(event) => startRowDrag(event, source, item.name)}
      onKeyDown={(event) => {
        if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        if (rowDrag.current) return;
        applyRowMove(source, siblingDrop(plan, source, event.key === "ArrowUp" ? -1 : 1));
      }}><LuGripVertical aria-hidden="true" /></button>;
  }

  function addStory(epicId, personId) {
    if (!plan.epics.length) {
      setEditor({ kind: "epic" });
      return;
    }
    setEditor({ kind: "story", epicId, personId });
  }

  const workForPeople = plan.epics.flatMap((epic) =>
    plan.stories.filter((story) => story.epicId === epic.id).flatMap((story) => [
      { kind: "story", item: story },
      ...plan.subtasks.filter((task) => task.storyId === story.id).map((item) => ({ kind: "subtask", item })),
    ]));
  const groups = byPerson
    ? [...plan.people, ...(workForPeople.some(({ item }) => !item.personId) ? [{ id: "", name: "미배정", role: "" }] : [])]
      .map((person) => ({ id: "person:" + (person.id || "unassigned"), badge: person.role,
        item: person, work: workForPeople.filter(({ item }) => item.personId === person.id) }))
    : plan.epics.map((epic) => ({ id: "epic:" + epic.id, item: epic,
      work: plan.stories.filter((story) => story.epicId === epic.id).map((item) => ({ kind: "story", item })) }));
  const selection = dragPreview ? previewRange(dragPreview.from, dragPreview.to) : [];

  function renderAssignee(kind, item) {
    const name = plan.people.find((person) => person.id === item.personId)?.name ?? "미배정";
    return <button className="owner owner-button" type="button"
      aria-label={item.name + " 담당자 변경 · " + name}
      aria-haspopup="listbox" aria-expanded={assignee?.kind === kind && assignee.id === item.id}
      onClick={(event) => setAssignee({ kind, id: item.id, anchor: event.currentTarget })}>
      <span>{name}</span><FiChevronDown aria-hidden="true" />
    </button>;
  }

  function renderWorkName(kind, item, { isClosed, onToggle, context } = {}) {
    const WorkIcon = workIcons[kind];
    const toggleLabel = kind === "story" ? " 하위 작업" : "";
    return <span className="work-main">
      {onToggle ? <button className="row-toggle" type="button" onClick={onToggle}
        aria-expanded={!isClosed} aria-label={item.name + toggleLabel + (isClosed ? " 펼치기" : " 접기")}>
        {isClosed ? <FiChevronRight /> : <FiChevronDown />}
      </button> : <span className="row-toggle" aria-hidden="true" />}
      <span className="group-icon" data-kind={kind} aria-hidden="true"><WorkIcon /></span>
      <button className="text-button work-name" type="button" title={item.name}
        onClick={() => setEditor({ kind, item })} disabled={kind === "person" && !item.id}>{item.name}</button>
      {item.jira && <a className="jira" href={item.jira} target="_blank" rel="noreferrer"
        aria-label={item.name + " Jira"}><FiLink /></a>}
      {context && <small className="work-context" title={context}>{context}</small>}
    </span>;
  }

  function renderDays(kind, item) {
    return <div className="cells">
      {visibleDays.map((date) => {
        const planned = item.days?.includes(date) ?? false;
        const isPreview = dragPreview?.id === item.id && dragPreview.kind === kind && selection.includes(date);
        return <button key={date} className="day-cell" type="button"
          data-week-end={toDate(date).getUTCDay() === 5 || undefined}
          data-work-id={item.id} data-work-kind={kind} data-date={date}
          data-preview={isPreview ? dragPreview.activate ? "add" : "remove" : undefined}
          aria-pressed={planned} aria-label={item.name + " " + shortDate(date) + " 일정" + (item.due === date ? " · 기한" : "")}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && !drag.current && !rowDrag.current) {
              setDayTooltip({ anchor: event.currentTarget, name: item.name });
            }
          }}
          onPointerLeave={() => setDayTooltip(null)}
          onPointerDown={(event) => { setDayTooltip(null); startPaint(event, kind, item.id, date, planned); }}
          onClick={(event) => { if (event.detail === 0 || event.nativeEvent.pointerType === "touch") paint(kind, item.id, [date], !planned); }}>
          {item.due === date && <i className="milestone" aria-hidden="true" />}
          {isPreview && date === selection.at(-1) && selection.length > 1 &&
            <span className="range-label" aria-hidden="true">{shortDate(selection[0])}–{shortDate(selection.at(-1))} · {selection.length}일</span>}
        </button>;
      })}
    </div>;
  }

  function renderWork(kind, item) {
    const parent = kind === "story" ? plan.epics.find((epic) => epic.id === item.epicId)
      : plan.stories.find((story) => story.id === item.storyId);
    const childTasks = kind === "story" && !byPerson ? plan.subtasks.filter((task) => task.storyId === item.id) : [];
    const isClosed = collapsed.has("story:" + item.id);
    return (
      <React.Fragment key={item.id}>
        <div className={"grid-row story-row " + (kind === "subtask" ? "subtask-row" : "")} {...dropArea(kind, item.id)}>
          <div className="fixed story-label">
            {!byPerson && grip(kind, item)}
            {renderWorkName(kind, item, {
              isClosed,
              onToggle: childTasks.length ? () => toggleGroup("story:" + item.id) : undefined,
              context: byPerson ? parent?.name : undefined,
            })}
            {renderAssignee(kind, item)}
            <span className="due">{shortDate(item.due)}</span>
            {!byPerson && kind === "story" && <button className="row-add text-button" type="button"
              aria-label={item.name + " 하위 작업 추가"} title="하위 작업 추가"
              onClick={() => setEditor({ kind: "subtask", storyId: item.id })}><FiPlus /><span>하위 작업</span></button>}
          </div>
          {renderDays(kind, item)}
        </div>
        {!isClosed && childTasks.map((task) => renderWork("subtask", task))}
      </React.Fragment>
    );
  }

  return (
    <main className="wbs-app wbs-board">
      {createPortal(<link rel="icon" type="image/svg+xml" href={campaignIcon} />, document.head)}
      {createPortal(<div ref={rowPreview} className="row-drag-preview" aria-hidden="true" hidden />, document.body)}
      <header className="brand-bar">
        <img className="app-icon" src={campaignIcon} alt="" width="28" height="28" />
        <h1>Campaign</h1>
        {shared && <div className="shared-actions">
          <a href={sheetUrl} target="_blank" rel="noreferrer">공용 시트</a>
          <button type="button" className="button" onClick={reload}
            disabled={status === "loading" || status === "saving"}>새로고침</button>
        </div>}
      </header>
      {shared && message && <div className="shared-status" role="alert">
        {message}
        {status === "write-error" && <button type="button" className="button" onClick={retry}>다시 저장</button>}
      </div>}
      <div className="toolbar">
        <div className="period-controls">
          <button className="icon-button panel-toggle" type="button" aria-expanded={panelOpen}
            aria-label={panelOpen ? "업무 패널 접기" : "업무 패널 펼치기"}
            title={panelOpen ? "업무 패널 접기" : "업무 패널 펼치기"}
            onClick={() => { setAssignee(null); setPanelOpen(!panelOpen); }}>
            {panelOpen ? <LuPanelLeftClose aria-hidden="true" /> : <LuPanelLeftOpen aria-hidden="true" />}
          </button>
          <div className="month-nav">
            <button className="icon-button" disabled={windowDays.first === 0} onClick={() => jumpTo(addDays(firstDay, -7))} aria-label="이전 주"><FiChevronLeft /></button>
            <button className="month" onClick={() => setEditor({ kind: "date" })} aria-label="기준일 선택">
              {currentMonth.getUTCFullYear()}년 {currentMonth.getUTCMonth() + 1}월 <FiCalendar />
            </button>
            <button className="icon-button" disabled={windowDays.atEnd} onClick={() => jumpTo(addDays(firstDay, 7))} aria-label="다음 주"><FiChevronRight /></button>
            <button className="button today" onClick={() => jumpTo(today)}>오늘</button>
          </div>
        </div>
        <div className="toolbar-end">
          <div className="view-switch" aria-label="보기 방식">
            <button onClick={() => setView("epic")} aria-pressed={!byPerson}><FiLayers />에픽별</button>
            <button onClick={() => setView("person")} aria-pressed={byPerson}><FiUsers />인원별</button>
          </div>
          <div className="toolbar-actions">
            <button className="button" onClick={() => setEditor({ kind: "people" })}><FiUsers />인원 관리</button>
            <button className="button primary" type="button"
              onClick={() => setEditor({ kind: "epic" })}><FiPlus />에픽 추가</button>
          </div>
        </div>
      </div>

      <div className="timeline-viewport" ref={viewport}
        onScroll={() => {
          const active = rowDrag.current;
          if (active?.started) requestRowFrame(active);
          else setDayTooltip(null);
          measureTimeline();
        }} tabIndex={0} aria-label="업무 일정, 평일">
        <div className="grid" ref={grid} data-panel-collapsed={!panelOpen || undefined}
          onPointerMove={(event) => { movePaint(event); moveRowDrag(event); }}
          onPointerUp={(event) => { endPaint(event, true); endRowDrag(event, true); }}
          onPointerCancel={(event) => { endPaint(event, false); endRowDrag(event, false); }}
          onLostPointerCapture={(event) => { endPaint(event, false); endRowDrag(event, false); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { endPaint(event, false); endRowDrag(event, false); }
          }}
          style={{
            "--day": daySize + "px",
            "--timeline-width": days.length * daySize + "px",
            "--date-offset": renderStart * daySize + "px",
            "--date-columns": `repeat(${visibleDays.length}, var(--day))`,
          }}>
          <div className="grid-row grid-head" ref={gridHeader}>
            <div className="fixed head-labels" ref={headings}>
              <span className="work-heading">업무</span>
              <span className="assignee-heading">담당자</span>
              <span className="due">기한</span>
            </div>
            <div className="date-headers">
              <div className="week-labels">
                {weeks.map(({ start, index, span }) => {
                  const label = weekLabel(start);
                  const [monthWeek, yearWeek] = label.split(" · ");
                  return <div key={start} title={label} style={{ gridColumn: (index + 1) + " / span " + span }}>
                    <span className="week-caption">
                      <span>{monthWeek}</span><span className="week-separator"> · </span><span>{yearWeek}</span>
                    </span>
                  </div>;
                })}
              </div>
              <div className="dates">
                {visibleDays.map((date) => <div key={date} data-date={date} data-week-end={toDate(date).getUTCDay() === 5 || undefined} className={date === today ? "is-today" : ""}>{shortDate(date)} <span>{weekdays[toDate(date).getUTCDay()]}</span></div>)}
              </div>
            </div>
          </div>

          {groups.map((group) => {
            const isClosed = collapsed.has(group.id);
            const epic = byPerson ? null : group.item;
            return (
              <React.Fragment key={group.id}>
                <div className={"grid-row group-row" + (epic ? " epic-row" : "")} {...(epic ? dropArea("epic", epic.id) : {})}>
                  <div className="fixed group-label">
                    {epic && grip("epic", epic)}
                    {renderWorkName(epic ? "epic" : "person", group.item, {
                      isClosed,
                      onToggle: () => toggleGroup(group.id),
                      context: group.badge,
                    })}
                    {epic && renderAssignee("epic", epic)}
                    <span className="due">{epic?.due ? shortDate(epic.due) : ""}</span>
                    {epic && <button className="text-button row-add" type="button" aria-label="스토리 추가" title="스토리 추가"
                      onClick={() => addStory(epic.id)}><FiPlus /><span>스토리</span></button>}
                  </div>
                  {epic ? renderDays("epic", epic) : <div className="group-track" />}
                </div>

                {!isClosed && group.work.map(({ kind, item }) => renderWork(kind, item))}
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
          {!groups.length && <div className="empty-schedule">등록된 {byPerson ? "사람이" : "에픽이"} 없습니다.</div>}
        </div>
      </div>

      {dayTooltip && <DayTooltip {...dayTooltip} />}
      <footer className="screen-footer" ref={footer}>
        <span><span className="legend-cell" /> 클릭해서 켜기·끄기</span>
        <span className="schedule-range-legend">날짜 칸을 드래그해 여러 날 선택</span>
        {!byPerson && <span>맨 왼쪽 손잡이를 끌어 순서·소속 변경</span>}
        <span><i className="milestone" aria-hidden="true" /> 기한</span>
        <span className="status" role="status">{message || (shared
          ? ({ saving: "시트에 저장 중", loading: "시트에서 불러오는 중", saved: "시트 연결됨" }[status] || "")
          : notice)}</span>
      </footer>

      {editor?.kind === "date" && <DateEditor start={firstDay} min={min} max={max} onClose={() => setEditor(null)}
        onPick={(date) => { jumpTo(date); setEditor(null); }} />}
      {editor && editor.kind !== "date" && <Editor editor={editor} plan={plan}
        onClose={() => setEditor(null)} onSave={save} onRemovePerson={removePerson} onRemoveWork={removeWork} />}
      {assignee && <AssigneePicker key={assignee.id}
        anchor={assignee.anchor} people={plan.people}
        selectedId={plan[itemList[assignee.kind]].find((item) => item.id === assignee.id)?.personId}
        onClose={() => setAssignee(null)}
        onPick={(id) => { assignWork(assignee.kind, assignee.id, id); setAssignee(null); }} />}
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

function matchesPersonName(name, needle) {
  return searchKey(name).includes(needle) || initialSearchKey(name).includes(needle);
}

function matchesRosterSearch(person, needle) {
  return matchesPersonName(person.name, needle) || searchKey(person.email ?? "").includes(needle);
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
    matchesPersonName(person.name, needle));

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

function DateEditor({ start, min, max, onClose, onPick }) {
  const [selected, setSelected] = useState(start);
  const month = firstOfMonth(selected || start);
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog className="editor" ref={ref} aria-labelledby="date-title" onCancel={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      const day = new FormData(event.currentTarget).get("day");
      if (day) onPick(day);
    }}>
      <header className="editor-heading"><h2 id="date-title">기준일 선택</h2><button className="icon-button plain" type="button" aria-label="닫기" onClick={onClose}><FiX /></button></header>
      <label>날짜 <input autoFocus type="date" name="day" required min={min} max={max}
        value={selected} onChange={(event) => setSelected(event.target.value)} /></label>
      <footer className="editor-actions date-actions">
        <button className="button" type="button" disabled={month <= min} onClick={() => setSelected(firstOfMonth(month, -1))}><FiChevronLeft />이전 달</button>
        <button className="button" type="button" disabled={firstOfMonth(month, 1) > max} onClick={() => setSelected(firstOfMonth(month, 1))}>다음 달<FiChevronRight /></button>
        <button className="button primary" type="submit">이동</button>
      </footer>
    </form>
  </dialog>;
}
