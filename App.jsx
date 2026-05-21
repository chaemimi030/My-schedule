// ─────────────────────────────────────────────────────────────
// Apple ID & 앱 전용 암호 설정 (https://appleid.apple.com)
// ─────────────────────────────────────────────────────────────
const ICLOUD_USER   = "cofla710@icloud.com";.
const APP_PASSWORD  = "clsb-vtny-iksx-zmcc";
const CORS_PROXY   = "https://cors-anywhere.herokuapp.com/";

import { useState, useEffect, useRef, useCallback } from "react";

// ─────────────────────────────────────────────────────────────
// 날짜 유틸
// ─────────────────────────────────────────────────────────────
function getMonthGrid(base) {
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
  const pad = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < pad; i++)
    cells.push({ date: new Date(y, m, 1 - pad + i), cur: false });
  for (let i = 1; i <= last.getDate(); i++)
    cells.push({ date: new Date(y, m, i), cur: true });
  while (cells.length < 42)
    cells.push({ date: new Date(y, m + 1, cells.length - pad - last.getDate() + 1), cur: false });
  return cells;
}
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate();
}
const WD = ["월","화","수","목","금","토","일"];
const MN = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];

// ─────────────────────────────────────────────────────────────
// 분면 설정 — 접두사는 내부 연동용, UI에 노출 안 함
// ─────────────────────────────────────────────────────────────
const Q = {
  1: { accent:"#FF3B30", bg:"rgba(255,59,48,0.07)",  border:"rgba(255,59,48,0.18)",  chip:"rgba(255,59,48,0.10)",  chipTxt:"#C0392B", prefix:"!!! " },
  2: { accent:"#FF9500", bg:"rgba(255,149,0,0.07)",  border:"rgba(255,149,0,0.18)",  chip:"rgba(255,149,0,0.10)",  chipTxt:"#A05000", prefix:"!! "  },
  3: { accent:"#007AFF", bg:"rgba(0,122,255,0.07)",  border:"rgba(0,122,255,0.18)",  chip:"rgba(0,122,255,0.10)",  chipTxt:"#0056B3", prefix:"! "   },
  4: { accent:"#8E8E93", bg:"rgba(142,142,147,0.06)",border:"rgba(142,142,147,0.16)",chip:"rgba(142,142,147,0.10)",chipTxt:"#48484A", prefix:""      },
};
const DEFAULT_LABELS = {
  1: { title:"긴급하고 중요함",         sub:"지금 바로 처리" },
  2: { title:"중요하지만 긴급하지 않음", sub:"일정을 잡고 계획" },
  3: { title:"긴급하지만 중요하지 않음", sub:"다른 사람에게 위임" },
  4: { title:"긴급하지도 중요하지도 않음",sub:"나중에 하거나 제거" },
};

function stripPfx(t)     { return t.replace(/^!{1,3} /, ""); }
function addPfx(t, q)    { return Q[q].prefix + stripPfx(t); }
function detectQ(t)      {
  if (t.startsWith("!!! ")) return 1;
  if (t.startsWith("!! "))  return 2;
  if (t.startsWith("! "))   return 3;
  return 4;
}

// ─────────────────────────────────────────────────────────────
// Apple CalDAV / Reminders push
// ─────────────────────────────────────────────────────────────
function makeICS({ uid, title, start, isTask, desc="" }) {
  const f = d => d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  if (isTask) return [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//EisenhowerDash//KR",
    "BEGIN:VTODO",`UID:${uid}`,`DTSTAMP:${f(new Date())}`,
    `SUMMARY:${title}`,`DESCRIPTION:${desc}`,"STATUS:NEEDS-ACTION",
    "END:VTODO","END:VCALENDAR",
  ].join("\r\n");
  return [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//EisenhowerDash//KR",
    "BEGIN:VEVENT",`UID:${uid}`,`DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(start)}`,`DTEND:${f(new Date(start.getTime()+3600000))}`,
    `SUMMARY:${title}`,`DESCRIPTION:${desc}`,
    "END:VEVENT","END:VCALENDAR",
  ].join("\r\n");
}
async function pushApple(task) {
  if (ICLOUD_USER.includes("내아이디")) return false;
  const isTask = task.syncType === "reminder";
  const start  = task.date ? new Date(task.date) : new Date();
  const ics    = makeICS({ uid:task.id, title:task.title, start, isTask });
  const path   = isTask
    ? `https://caldav.icloud.com/${encodeURIComponent(ICLOUD_USER)}/lists/reminders/${task.id}.ics`
    : `https://caldav.icloud.com/${encodeURIComponent(ICLOUD_USER)}/calendars/home/${task.id}.ics`;
  try {
    const r = await fetch(CORS_PROXY + path, {
      method:"PUT",
      headers:{ "Content-Type":"text/calendar;charset=utf-8",
                "Authorization":"Basic "+btoa(`${ICLOUD_USER}:${APP_PASSWORD}`),
                "If-None-Match":"*" },
      body: ics,
    });
    return r.ok || r.status===201 || r.status===204;
  } catch { return false; }
}

// ─────────────────────────────────────────────────────────────
// CSS — iOS-style, no emoji, no junk
// ─────────────────────────────────────────────────────────────
const CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#F2F2F7;
  --surface:rgba(255,255,255,0.80);
  --surface2:rgba(255,255,255,0.60);
  --border:rgba(0,0,0,0.08);
  --divider:rgba(0,0,0,0.06);
  --t1:#1C1C1E;
  --t2:#48484A;
  --t3:#8E8E93;
  --t4:#C7C7CC;
  --blue:#007AFF;
  --r-xl:20px;--r-lg:16px;--r-md:12px;--r-sm:8px;
  --sh1:0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05);
  --sh2:0 2px 8px rgba(0,0,0,0.08),0 8px 24px rgba(0,0,0,0.07);
  --font:-apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif;
}
body{font-family:var(--font);background:var(--bg);color:var(--t1);height:100vh;overflow:hidden}

/* app shell */
.app{display:flex;flex-direction:column;height:100vh;overflow:hidden}

/* top bar */
.bar{
  height:52px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;
  padding:0 22px;
  background:rgba(255,255,255,0.88);
  backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);
  border-bottom:0.5px solid var(--border);z-index:200;
}
.bar-title{font-size:15px;font-weight:600;letter-spacing:-0.3px;color:var(--t1)}
.bar-pill{
  font-size:11px;font-weight:500;padding:3px 10px;border-radius:20px;
  background:rgba(0,0,0,0.05);color:var(--t3);
}
.bar-pill.on{background:rgba(52,199,89,0.12);color:#1A7D3A}

/* split */
.split{display:flex;flex:1;overflow:hidden;min-height:0}

/* ── left: calendar ── */
.cal{
  width:340px;flex-shrink:0;display:flex;flex-direction:column;
  background:var(--surface2);
  backdrop-filter:saturate(160%) blur(18px);-webkit-backdrop-filter:saturate(160%) blur(18px);
  border-right:0.5px solid var(--border);overflow:hidden;
}

.cal-head{padding:16px 16px 10px;flex-shrink:0}
.cal-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.cal-nav-btn{
  width:28px;height:28px;border-radius:50%;border:none;
  background:transparent;cursor:pointer;color:var(--blue);
  font-size:18px;line-height:1;display:flex;align-items:center;justify-content:center;
  transition:opacity .15s;
}
.cal-nav-btn:hover{opacity:.6}
.cal-nav-label{font-size:16px;font-weight:600;letter-spacing:-.3px;color:var(--t1)}

/* sync row */
.sync-row{display:flex;gap:6px;margin-bottom:12px}
.sync-btn{
  flex:1;height:28px;border-radius:var(--r-sm);border:0.5px solid var(--border);
  background:rgba(255,255,255,0.6);cursor:pointer;
  font-size:11px;font-weight:500;font-family:var(--font);color:var(--t3);
  transition:all .15s;
}
.sync-btn:hover{background:rgba(255,255,255,.9);color:var(--t2)}
.sync-btn.on{background:var(--blue);color:#fff;border-color:var(--blue)}

/* weekday header */
.wd-row{display:grid;grid-template-columns:repeat(7,1fr)}
.wd{text-align:center;font-size:10px;font-weight:600;color:var(--t4);padding:2px 0;letter-spacing:.4px}

/* month grid */
.mgrid-wrap{padding:4px 8px 0}
.mgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:1px}
.mc{
  min-height:52px;border-radius:7px;padding:3px;
  cursor:pointer;position:relative;transition:background .12s;
}
.mc:hover{background:rgba(0,0,0,.04)}
.mc.dover{background:rgba(0,122,255,.08);outline:1.5px dashed rgba(0,122,255,.35);outline-offset:-1px}
.mc.sel{background:rgba(0,122,255,.07)}
.dnum{
  width:22px;height:22px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;
  font-size:12px;font-weight:500;color:var(--t1);margin-bottom:1px;
}
.mc.other .dnum{color:var(--t4)}
.mc.today .dnum{background:var(--blue);color:#fff;font-weight:600}
.evt-line{
  height:4px;border-radius:2px;margin-bottom:2px;width:100%;
  opacity:.8;
}
.evt-count{font-size:9px;color:var(--t3);padding-left:2px}

/* day detail */
.day-list{flex:1;overflow-y:auto;padding:12px 14px 20px}
.day-list-head{
  font-size:11px;font-weight:600;color:var(--t3);letter-spacing:.5px;
  text-transform:uppercase;margin-bottom:8px;
}
.day-evt{
  display:flex;align-items:center;gap:10px;
  padding:9px 12px;border-radius:var(--r-md);
  background:var(--surface);border:0.5px solid var(--border);
  margin-bottom:5px;box-shadow:var(--sh1);
  cursor:grab;transition:box-shadow .15s;
  user-select:none;
}
.day-evt:hover{box-shadow:var(--sh2)}
.day-evt-bar{width:3px;height:32px;border-radius:2px;flex-shrink:0}
.day-evt-body{flex:1;min-width:0}
.day-evt-title{font-size:13px;font-weight:500;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.day-evt-meta{font-size:11px;color:var(--t3);margin-top:2px}
.day-empty{font-size:12px;color:var(--t4);text-align:center;padding:24px 0;line-height:1.7}

/* ── right: matrix ── */
.mat{flex:1;display:flex;flex-direction:column;padding:14px;gap:10px;overflow:hidden;min-width:0;min-height:0}

/* input row */
.in-row{display:flex;gap:8px;flex-shrink:0;align-items:center}
.in-wrap{
  flex:1;display:flex;align-items:center;gap:0;
  background:var(--surface);border:0.5px solid var(--border);
  border-radius:var(--r-lg);padding:0 14px;
  box-shadow:var(--sh1);transition:border-color .2s,box-shadow .2s;
}
.in-wrap:focus-within{
  border-color:rgba(0,122,255,.35);
  box-shadow:0 0 0 3px rgba(0,122,255,.08),var(--sh1);
}
.in-field{
  flex:1;border:none;background:transparent;outline:none;
  font-size:14px;font-family:var(--font);color:var(--t1);padding:11px 0;
}
.in-field::placeholder{color:var(--t4)}
.in-add{
  height:40px;padding:0 16px;border-radius:var(--r-lg);border:none;
  background:var(--blue);color:#fff;font-size:14px;font-weight:600;
  font-family:var(--font);cursor:pointer;flex-shrink:0;
  box-shadow:0 2px 8px rgba(0,122,255,.30);transition:all .15s;
}
.in-add:hover{background:#0063CC}
.in-add:active{transform:scale(.97)}

/* sync type row inside input */
.stype{
  display:flex;background:rgba(0,0,0,.05);
  border-radius:7px;padding:2px;gap:2px;flex-shrink:0;margin-left:8px;
}
.stype-btn{
  padding:3px 9px;border-radius:5px;border:none;background:transparent;
  font-size:11px;font-weight:500;font-family:var(--font);
  color:var(--t3);cursor:pointer;transition:all .12s;white-space:nowrap;
}
.stype-btn.on{background:#fff;color:var(--t1);box-shadow:0 1px 3px rgba(0,0,0,.1)}

/* quadrant grid */
.qgrid{
  flex:1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;
  gap:10px;min-height:0;overflow:hidden;
}

/* single quadrant */
.quad{
  border-radius:var(--r-xl);border:0.5px solid;
  display:flex;flex-direction:column;overflow:hidden;
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  transition:border-color .2s;
  /* NO transform on the quadrant itself — prevents layout glitch */
}
.quad.dover{border-width:1.5px}

.qhead{
  padding:11px 13px 9px;
  border-bottom:0.5px solid rgba(0,0,0,.06);
  display:flex;align-items:flex-start;justify-content:space-between;flex-shrink:0;
}
.qhead-left{flex:1;min-width:0}
.qtitle-in{
  display:block;width:100%;border:none;background:transparent;outline:none;
  font-size:12px;font-weight:600;letter-spacing:-.15px;
  font-family:var(--font);padding:0;line-height:1.3;
}
.qsub-in{
  display:block;width:100%;border:none;background:transparent;outline:none;
  font-size:11px;font-weight:400;color:var(--t3);
  font-family:var(--font);padding:0;margin-top:2px;line-height:1.3;
}
.qcount{
  font-size:10px;font-weight:600;padding:2px 7px;border-radius:20px;
  flex-shrink:0;margin-left:8px;margin-top:2px;
}

.qbody{
  flex:1;overflow-y:auto;padding:6px 8px 8px;
  display:flex;flex-direction:column;gap:4px;
}
.qbody::-webkit-scrollbar{width:3px}
.qbody::-webkit-scrollbar-thumb{background:rgba(0,0,0,.10);border-radius:2px}

/* task card */
.card{
  background:rgba(255,255,255,.90);border:0.5px solid rgba(0,0,0,.07);
  border-radius:var(--r-md);padding:8px 10px;
  display:flex;align-items:center;gap:9px;
  cursor:grab;
  box-shadow:0 1px 3px rgba(0,0,0,.04);
  /* transition only on opacity/shadow, NO transform — avoids pop-in glitch */
  transition:box-shadow .15s,opacity .15s;
  user-select:none;
}
.card:hover{box-shadow:var(--sh1)}
.card.dragging{opacity:.35}
.card.done .ctitle{text-decoration:line-through;color:var(--t4)}
.card.done{opacity:.5}

/* circular checkbox */
.ccb{
  width:17px;height:17px;border-radius:50%;border:1.5px solid;
  flex-shrink:0;cursor:pointer;
  display:flex;align-items:center;justify-content:center;
  transition:background .13s,border-color .13s;background:transparent;
}
.ccb.ck{background:currentColor;border-color:currentColor}
.ccb.ck::after{
  content:'';width:4px;height:7px;
  border:1.5px solid #fff;border-top:none;border-left:none;
  transform:rotate(45deg) translate(-.5px,-.5px);display:block;
}

.cbody{flex:1;min-width:0}
.ctitle{font-size:12px;font-weight:500;color:var(--t1);line-height:1.4;word-break:break-word}
.cmeta{font-size:10px;color:var(--t3);margin-top:2px}

.cdel{
  width:18px;height:18px;border-radius:50%;border:none;background:transparent;
  color:var(--t4);font-size:15px;cursor:pointer;opacity:0;
  display:flex;align-items:center;justify-content:center;
  transition:opacity .13s,color .13s,background .13s;flex-shrink:0;line-height:1;
}
.card:hover .cdel{opacity:1}
.cdel:hover{color:#FF3B30;background:rgba(255,59,48,.10)}

.qempty{
  flex:1;display:flex;align-items:center;justify-content:center;
  flex-direction:column;gap:3px;color:var(--t4);font-size:11px;text-align:center;
  padding:8px;user-select:none;
}

/* drag ghost — floats under cursor */
.ghost{
  position:fixed;pointer-events:none;z-index:9999;
  background:#fff;border-radius:var(--r-md);
  padding:7px 12px;font-size:12px;font-weight:500;font-family:var(--font);
  color:var(--t1);box-shadow:0 8px 28px rgba(0,0,0,.16);
  max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  opacity:0;transition:opacity .08s;border:0.5px solid var(--border);
  /* subtle rotate baked in here, not on the source card */
  transform:rotate(1.5deg);
}
.ghost.vis{opacity:.95}

/* toast */
.toasts{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:9998;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}
.toast{
  background:rgba(28,28,30,.92);backdrop-filter:blur(14px);
  color:#fff;font-size:12px;font-weight:500;font-family:var(--font);
  padding:8px 16px;border-radius:20px;white-space:nowrap;
  animation:tIn .2s cubic-bezier(.34,1.56,.64,1);
}
@keyframes tIn{from{opacity:0;transform:translateY(6px) scale(.95)}to{opacity:1;transform:none}}
`;

// ─────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────
export default function App() {
  const today = new Date();

  const [tasks, setTasks] = useState([
    { id:"t1", title:"!!! 프로젝트 최종 마감",      quadrant:1, done:false, date:null, syncType:"reminder" },
    { id:"t2", title:"!! 분기 전략 보고서 작성",   quadrant:2, done:false, date:null, syncType:"reminder" },
    { id:"t3", title:"! 팀원 미팅 일정 조율",      quadrant:3, done:false, date:null, syncType:"calendar" },
    { id:"t4", title:"블로그 포스팅 초안",          quadrant:4, done:false, date:null, syncType:"reminder" },
  ]);

  const [labels, setLabels] = useState(DEFAULT_LABELS);
  const [inputVal, setInputVal]     = useState("");
  const [syncType, setSyncType]     = useState("reminder");
  const [base, setBase]             = useState(new Date());
  const [selDay, setSelDay]         = useState(today);
  const [syncSt, setSyncSt]         = useState("idle");
  const [toasts, setToasts]         = useState([]);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverQ, setDragOverQ]   = useState(null);
  const [dragOverDay, setDragOverDay] = useState(null);

  const dragRef  = useRef(null);
  const ghostRef = useRef(null);

  // toast
  const addToast = useCallback(msg => {
    const id = Date.now() + Math.random();
    setToasts(p => [...p, { id, msg }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 2400);
  }, []);

  // sync
  const sync = useCallback(async task => {
    if (ICLOUD_USER.includes("내아이디")) return;
    setSyncSt("busy");
    const ok = await pushApple(task);
    setSyncSt("idle");
    addToast(ok ? "Apple에 동기화 완료" : "동기화 실패 — 설정을 확인하세요");
  }, [addToast]);

  // ghost follow
  useEffect(() => {
    const mv = e => {
      const g = ghostRef.current;
      if (!g || !draggingId) return;
      g.style.left = (e.clientX + 14) + "px";
      g.style.top  = (e.clientY - 12) + "px";
    };
    window.addEventListener("mousemove", mv);
    return () => window.removeEventListener("mousemove", mv);
  }, [draggingId]);

  // add task
  const addTask = () => {
    const v = inputVal.trim();
    if (!v) return;
    const q = detectQ(v);
    // prefix 자동 부여 (접두사 없이 입력하면 Q4, 접두사 있으면 해당 Q)
    const title = Q[q].prefix + stripPfx(v);
    const nt = { id:`t${Date.now()}`, title, quadrant:q, done:false, date:null, syncType };
    setTasks(p => [...p, nt]);
    setInputVal("");
    addToast("할 일이 추가되었습니다");
    sync(nt);
  };

  const toggleDone = id => setTasks(p => p.map(t => t.id===id ? {...t,done:!t.done} : t));
  const delTask    = id => { setTasks(p => p.filter(t => t.id!==id)); addToast("삭제되었습니다"); };

  // drag
  const startDrag = task => {
    dragRef.current = task;
    setDraggingId(task.id);
    const g = ghostRef.current;
    if (g) { g.textContent = stripPfx(task.title); g.classList.add("vis"); }
  };
  const endDrag = () => {
    dragRef.current = null;
    setDraggingId(null);
    setDragOverQ(null);
    setDragOverDay(null);
    ghostRef.current?.classList.remove("vis");
  };

  // drop on quadrant
  const dropQ = tq => {
    const task = dragRef.current;
    if (!task) return;
    const newTitle = addPfx(task.title, tq);
    const updated  = { ...task, title:newTitle, quadrant:tq };
    setTasks(p => p.map(t => t.id===task.id ? updated : t));
    addToast("이동되었습니다");
    sync(updated);
    endDrag();
  };

  // drop on day
  const dropDay = date => {
    const task = dragRef.current;
    if (!task) return;
    const d = new Date(date); d.setHours(9,0,0,0);
    const updated = { ...task, date:d.toISOString(), syncType:"calendar" };
    setTasks(p => p.map(t => t.id===task.id ? updated : t));
    addToast(`${date.getMonth()+1}/${date.getDate()} 9:00에 등록됨`);
    sync(updated);
    endDrag();
  };

  const dayTasks   = d => tasks.filter(t => t.date && sameDay(new Date(t.date), d));
  const cells      = getMonthGrid(base);
  const selTasks   = dayTasks(selDay);
  const navPrev    = () => { const d=new Date(base); d.setMonth(d.getMonth()-1); setBase(d); };
  const navNext    = () => { const d=new Date(base); d.setMonth(d.getMonth()+1); setBase(d); };
  const setLabel   = (q,k,v) => setLabels(p => ({...p,[q]:{...p[q],[k]:v}}));

  const isAppleSet = !ICLOUD_USER.includes("내아이디");

  return (
    <>
      <style>{CSS}</style>
      <div ref={ghostRef} className="ghost" />
      <div className="toasts">
        {toasts.map(t => <div key={t.id} className="toast">{t.msg}</div>)}
      </div>

      <div className="app">

        {/* ── 상단 바 ── */}
        <div className="bar">
          <div className="bar-title">아이젠하워 매트릭스</div>
          <div className={`bar-pill${isAppleSet?" on":""}`}>
            {isAppleSet ? "Apple 연결됨" : "Apple ID 미설정"}
          </div>
        </div>

        <div className="split">

          {/* ══ 캘린더 (좌) ══ */}
          <div className="cal">
            <div className="cal-head">

              {/* 월 네비게이션 */}
              <div className="cal-nav">
                <button className="cal-nav-btn" onClick={navPrev}>‹</button>
                <span className="cal-nav-label">{base.getFullYear()}년 {MN[base.getMonth()]}</span>
                <button className="cal-nav-btn" onClick={navNext}>›</button>
              </div>

              {/* 연동 선택 */}
              <div className="sync-row">
                <button className={`sync-btn${syncType==="reminder"?" on":""}`} onClick={()=>setSyncType("reminder")}>미리알림</button>
                <button className={`sync-btn${syncType==="calendar"?" on":""}`} onClick={()=>setSyncType("calendar")}>캘린더</button>
              </div>

              {/* 요일 헤더 */}
              <div className="wd-row">
                {WD.map(w=><div key={w} className="wd">{w}</div>)}
              </div>
            </div>

            {/* 월 그리드 */}
            <div className="mgrid-wrap">
              <div className="mgrid">
                {cells.map(({date,cur},i)=>{
                  const dt      = dayTasks(date);
                  const isTod   = sameDay(date,today);
                  const isSel   = sameDay(date,selDay);
                  const isOver  = dragOverDay && sameDay(dragOverDay,date);
                  return (
                    <div
                      key={i}
                      className={`mc${!cur?" other":""}${isTod?" today":""}${isSel&&!isTod?" sel":""}${isOver?" dover":""}`}
                      onClick={()=>setSelDay(date)}
                      onDragOver={e=>{e.preventDefault();setDragOverDay(date)}}
                      onDragLeave={()=>setDragOverDay(null)}
                      onDrop={()=>dropDay(date)}
                    >
                      <div className="dnum">{date.getDate()}</div>
                      {dt.slice(0,3).map(t=>(
                        <div key={t.id} className="evt-line" style={{background:Q[t.quadrant].accent}} />
                      ))}
                      {dt.length>3&&<div className="evt-count">+{dt.length-3}</div>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 선택 날 일정 */}
            <div className="day-list">
              <div className="day-list-head">
                {selDay.getMonth()+1}월 {selDay.getDate()}일
              </div>
              {selTasks.length===0 ? (
                <div className="day-empty">일정 없음<br/><span style={{fontSize:10}}>매트릭스 카드를 날짜에 드래그하세요</span></div>
              ) : selTasks.map(t=>{
                const c = Q[t.quadrant];
                return (
                  <div
                    key={t.id}
                    className="day-evt"
                    draggable
                    onDragStart={()=>startDrag(t)}
                    onDragEnd={endDrag}
                  >
                    <div className="day-evt-bar" style={{background:c.accent}} />
                    <div className="day-evt-body">
                      <div className="day-evt-title">{stripPfx(t.title)}</div>
                      <div className="day-evt-meta">
                        {new Date(t.date).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"})}
                        {" · "}{t.syncType==="calendar"?"캘린더":"미리알림"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ══ 매트릭스 (우) ══ */}
          <div className="mat">

            {/* 입력 */}
            <div className="in-row">
              <div className="in-wrap">
                <input
                  className="in-field"
                  placeholder="할 일 입력 후 Enter"
                  value={inputVal}
                  onChange={e=>setInputVal(e.target.value)}
                  onKeyDown={e=>e.key==="Enter"&&addTask()}
                />
                <div className="stype">
                  <button className={`stype-btn${syncType==="reminder"?" on":""}`} onClick={()=>setSyncType("reminder")}>미리알림</button>
                  <button className={`stype-btn${syncType==="calendar"?" on":""}`} onClick={()=>setSyncType("calendar")}>캘린더</button>
                </div>
              </div>
              <button className="in-add" onClick={addTask}>추가</button>
            </div>

            {/* 분면 그리드 */}
            <div className="qgrid">
              {[1,2,3,4].map(q=>{
                const c      = Q[q];
                const qTasks = tasks.filter(t=>t.quadrant===q);
                const isOver = dragOverQ===q;
                return (
                  <div
                    key={q}
                    className={`quad${isOver?" dover":""}`}
                    style={{background:c.bg, borderColor:isOver?c.accent:c.border}}
                    onDragOver={e=>{e.preventDefault();setDragOverQ(q)}}
                    onDragLeave={()=>setDragOverQ(null)}
                    onDrop={()=>dropQ(q)}
                  >
                    {/* 헤더 — 인라인 편집 가능 */}
                    <div className="qhead">
                      <div className="qhead-left">
                        <input
                          className="qtitle-in"
                          style={{color:c.accent}}
                          value={labels[q].title}
                          onChange={e=>setLabel(q,"title",e.target.value)}
                          onFocus={e=>e.target.select()}
                        />
                        <input
                          className="qsub-in"
                          value={labels[q].sub}
                          onChange={e=>setLabel(q,"sub",e.target.value)}
                          onFocus={e=>e.target.select()}
                        />
                      </div>
                      <div className="qcount" style={{background:c.chip,color:c.chipTxt}}>{qTasks.length}</div>
                    </div>

                    {/* 카드 목록 */}
                    <div className="qbody">
                      {qTasks.length===0 ? (
                        <div className="qempty">비어 있음</div>
                      ) : qTasks.map(task=>(
                        <div
                          key={task.id}
                          className={`card${task.done?" done":""}${draggingId===task.id?" dragging":""}`}
                          draggable
                          onDragStart={()=>startDrag(task)}
                          onDragEnd={endDrag}
                        >
                          <div
                            className={`ccb${task.done?" ck":""}`}
                            style={{borderColor:c.accent,color:c.accent}}
                            onClick={()=>toggleDone(task.id)}
                          />
                          <div className="cbody">
                            <div className="ctitle">{stripPfx(task.title)}</div>
                            {task.date&&(
                              <div className="cmeta">
                                {new Date(task.date).toLocaleDateString("ko-KR",{month:"short",day:"numeric"})} 9:00
                              </div>
                            )}
                          </div>
                          <button className="cdel" onClick={()=>delTask(task.id)}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      </div>
    </>
  );
}
