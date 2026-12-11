const TYPES = { epic: "에픽", story: "스토리", subtask: "하위 작업" };
const LISTS = { epic: "epics", story: "stories", subtask: "subtasks" };
const DAY = 86400000;
const SEP = " · ";

function doGet() {
  workbook_();
  const response = UrlFetchApp.fetch(WBS_HTML_URL, { muteHttpExceptions: true });
  const checksum = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, response.getContent()));
  if (response.getResponseCode() !== 200 || checksum !== WBS_HTML_SHA256) throw new Error("굿WBS 배포 파일을 검증하지 못했습니다.");
  return HtmlService.createHtmlOutput(response.getContentText("UTF-8")).setTitle("굿WBS").addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function workbook_() {
  if (!Session.getActiveUser().getEmail().toLowerCase().endsWith("@" + WORKSPACE_DOMAIN)) {
    throw new Error("회사 Google 계정으로 로그인해 주세요.");
  }
  return SpreadsheetApp.openById(WBS_SPREADSHEET_ID);
}

function readWbs() {
  const book = workbook_();
  const snapshot = snapshot_(book);
  return { plan: snapshot.plan, revision: snapshot.revision, sheetUrl: book.getUrl() };
}

function writeWbs(revision, plan) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const book = workbook_();
    const home = snapshot_(book);
    if (revision !== home.revision) return { conflict: true };
    validate_(plan);
    const names = new Map(plan.people.map(person => [person.id, person.name]));
    const parentLabels = new Map([...plan.epics, ...plan.stories].map(item => [item.id, item.name]));
    const people = plan.people.map(person => [person.name, person.role || "", person.email || "", person.id]);
    const works = Object.keys(LISTS).flatMap(kind => plan[LISTS[kind]].map(item => [
      item.name, TYPES[kind], label_(parentLabels, item.epicId || item.storyId), label_(names, item.personId),
      item.due ? (Date.parse(item.due + "T00:00:00Z") / DAY + 25569) : "",
      [...new Set(item.days || [])].sort().join(", "), item.jira || "", item.id,
    ]));
    // Keep worksheet row order for ordinary edits. Reorder only when sibling order changes.
    const positions = new Map(home.works.map((row, index) => [row[7], index]));
    const order = items => items.map(item => item.id).filter(id => positions.has(id)).join(",");
    if (Object.values(LISTS).every(list => order(home.plan[list]) === order(plan[list]))) {
      works.sort((a, b) => (positions.get(a[7]) ?? Infinity) - (positions.get(b[7]) ?? Infinity));
    }
    const requests = [
      ...valueWrites_(home.workTab, home.works, works, 8),
      ...valueWrites_(home.peopleTab, home.people, people, 4),
    ];
    if (requests.length) {
      Sheets.Spreadsheets.batchUpdate({ requests }, WBS_SPREADSHEET_ID);
    }
    return { revision: revision_(works, people) };
  } finally {
    lock.releaseLock();
  }
}

function onEdit(event) {
  const range = event.range;
  const tab = range.getSheet();
  const idColumn = { "업무": 8, "인원": 4 }[tab.getName()];
  if (!idColumn || range.getColumn() > idColumn) return;
  const first = Math.max(2, range.getRow());
  if (range.getLastRow() < first) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const count = range.getLastRow() - first + 1;
    const names = tab.getRange(first, 1, count, 1).getValues();
    const ids = tab.getRange(first, idColumn, count, 1);
    const existing = ids.getValues();
    const updated = existing.map(([id], index) => [text_(names[index][0]) ? id || Utilities.getUuid().slice(0, 8) : ""]);
    if (JSON.stringify(existing) !== JSON.stringify(updated)) ids.setValues(updated);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function snapshot_(book) {
  const workTab = book.getSheetByName("업무");
  const peopleTab = book.getSheetByName("인원");
  const rows = (tab, width) => tab.getLastRow() > 1 ? tab.getRange(2, 1, tab.getLastRow() - 1, width).getValues() : [];
  const works = rows(workTab, 8).map(row => row.map((value, index) => {
    if (index === 4 && value instanceof Date) {
      return Date.parse(Utilities.formatDate(value, book.getSpreadsheetTimeZone(), "yyyy-MM-dd") + "T00:00:00Z") / DAY + 25569;
    }
    return index === 4 && typeof value === "number" ? Math.floor(value) : text_(value);
  }));
  const people = rows(peopleTab, 4).map(row => row.map(text_));
  const plan = { epics: [], stories: [], subtasks: [], people: [] };
  for (const [name, role, email, id] of people) {
    if (name) plan.people.push({ id, name, role, email });
  }
  const peopleIds = new Set(plan.people.map(person => person.id));
  for (const [name, type, parent, assignee, due, dates, jira, id] of works) {
    if (!name) continue;
    const kind = Object.keys(TYPES).find(key => TYPES[key] === type);
    if (!kind) throw new Error("업무 탭에서 ‘" + name + "’의 유형을 골라 주세요.");
    const personId = ref_(assignee);
    const item = { id, name, personId: peopleIds.has(personId) ? personId : "", jira,
      due: typeof due === "number" ? new Date((due - 25569) * DAY).toISOString().slice(0, 10) : due,
      days: dates ? [...new Set(dates.split(/[,\n]/).map(text_).filter(Boolean))].sort() : [] };
    if (kind === "story") item.epicId = ref_(parent);
    if (kind === "subtask") item.storyId = ref_(parent);
    plan[LISTS[kind]].push(item);
  }
  validate_(plan);
  return { workTab, peopleTab, works, people, plan, revision: revision_(works, people) };
}

function valueWrites_(tab, before, after, width) {
  const length = Math.max(before.length, after.length);
  const requests = [];
  if (after.length + 1 > tab.getMaxRows()) {
    requests.push({ appendDimension: { sheetId: tab.getSheetId(), dimension: "ROWS", length: after.length + 1 - tab.getMaxRows() } });
  }
  const blank = Array(width).fill("");
  for (let index = 0; index < length;) {
    if (JSON.stringify(before[index] || blank) === JSON.stringify(after[index] || blank)) { index++; continue; }
    const start = index;
    const rows = [];
    do {
      rows.push({ values: (after[index] || blank).map(value => value === "" ? {} : {
        userEnteredValue: typeof value === "number" ? { numberValue: value } : { stringValue: value },
      }) });
      index++;
    } while (index < length && JSON.stringify(before[index] || blank) !== JSON.stringify(after[index] || blank));
    requests.push({ updateCells: { start: { sheetId: tab.getSheetId(), rowIndex: start + 1, columnIndex: 0 }, rows, fields: "userEnteredValue" } });
  }
  return requests;
}

function validate_(plan) {
  const collections = ["people", ...Object.values(LISTS)];
  if (!plan || !collections.every(key => Array.isArray(plan[key]))) throw new Error("일정 데이터 형식이 올바르지 않습니다.");
  const epics = new Set(plan.epics.map(item => item.id));
  const stories = new Set(plan.stories.map(item => item.id));
  const people = new Set(plan.people.map(person => person.id));
  const ids = new Set();
  for (const key of collections) {
    for (const item of plan[key]) {
      if (typeof item?.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || ids.has(item.id) || !text_(item.name)) {
        throw new Error("업무 또는 인원 ID가 비어 있거나 중복됩니다. 시트에서 원래 행의 ID를 확인해 주세요.");
      }
      ids.add(item.id);
      if (key === "people") continue;
      if ((key === "stories" && !epics.has(item.epicId)) || (key === "subtasks" && !stories.has(item.storyId))) {
        throw new Error("‘" + item.name + "’의 상위 업무를 다시 선택해 주세요.");
      }
      if (item.personId && !people.has(item.personId)) throw new Error("담당자가 인원 탭에 없습니다.");
      if ((item.due && !date_(item.due)) || !Array.isArray(item.days) || item.days.some(day => !date_(day))) {
        throw new Error("‘" + item.name + "’의 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.");
      }
      if (item.jira && !/^https?:\/\//i.test(item.jira)) throw new Error("Jira 링크는 http 또는 https 주소를 입력해 주세요.");
    }
  }
}

function date_(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function text_(value) { return String(value ?? "").trim(); }
function label_(names, id) { return names.has(id) ? names.get(id) + SEP + id : ""; }
function ref_(label) { return label.split(SEP).pop(); }
function revision_(works, people) {
  function trim(rows) {
    let length = rows.length;
    while (length && rows[length - 1].every(value => value === "")) length--;
    return rows.slice(0, length);
  }
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([trim(works), trim(people)])));
}
