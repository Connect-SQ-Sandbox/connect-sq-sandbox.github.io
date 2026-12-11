import { useEffect, useRef, useState } from "react";

const emptyPlan = { epics: [], stories: [], subtasks: [], people: [] };
const shared = typeof window !== "undefined" && typeof window.google?.script?.run !== "undefined";

function request(method, ...args) {
  return new Promise((resolve, reject) => {
    window.google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[method](...args);
  });
}

export function useWbsPlan(loadLocal, storageKey) {
  const [plan, setPlan] = useState(() => shared ? emptyPlan : loadLocal());
  const [revision, setRevision] = useState(null);
  const [sheetUrl, setSheetUrl] = useState("");
  const [status, setStatus] = useState(shared ? "loading" : "");
  const [message, setMessage] = useState("");
  const saved = useRef(null);
  const inFlight = useRef(false);

  async function reload() {
    if (inFlight.current) return;
    if (revision && plan !== saved.current && !window.confirm("시트에서 다시 불러오면 화면에만 남은 변경을 버립니다. 계속할까요?")) return;
    inFlight.current = true;
    setStatus("loading");
    try {
      const snapshot = await request("readWbs");
      saved.current = snapshot.plan;
      setRevision(snapshot.revision);
      setSheetUrl(snapshot.sheetUrl);
      setPlan(snapshot.plan);
      setMessage("");
      setStatus("saved");
    } catch (error) {
      setMessage(error?.message || "시트를 불러오지 못했습니다.");
      setStatus("read-error");
    } finally {
      inFlight.current = false;
    }
  }

  useEffect(() => {
    if (shared) void reload();
  }, []);

  useEffect(() => {
    if (!shared || !revision || plan === saved.current) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [plan, revision, status]);

  useEffect(() => {
    if (!shared) {
      try { localStorage.setItem(storageKey, JSON.stringify(plan)); }
      catch { setMessage("브라우저 저장을 사용할 수 없습니다."); }
      return;
    }
    if (status !== "saved" || !revision || plan === saved.current || inFlight.current) return;
    const timer = window.setTimeout(async () => {
      inFlight.current = true;
      setStatus("saving");
      try {
        const result = await request("writeWbs", revision, plan);
        if (result.conflict) {
          setMessage("다른 변경이 먼저 저장됐습니다. 시트에서 최신 내용을 불러온 뒤 다시 적용해 주세요.");
          setStatus("conflict");
          return;
        }
        saved.current = plan;
        setRevision(result.revision);
        setStatus("saved");
      } catch (error) {
        setMessage(error?.message || "시트에 저장하지 못했습니다.");
        setStatus("write-error");
      } finally {
        inFlight.current = false;
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [plan, revision, status]);

  function retry() {
    if (status !== "write-error") return reload();
    setMessage("");
    setStatus("saved");
  }

  const visibleStatus = shared && status === "saved" && plan !== saved.current ? "saving" : status;
  return { plan, setPlan, shared, sheetUrl, status: visibleStatus, message, retry, reload, ready: !shared || Boolean(revision) };
}
