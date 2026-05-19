import { useState, useEffect, useRef } from "react";

/* ─── Google Fonts ─────────────────────────────────────────────── */
const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Jost:wght@300;400;500;600&display=swap";
document.head.appendChild(fontLink);

/* ─── Constants ─────────────────────────────────────────────────── */
const DISPLAY = "Cormorant Garamond, Georgia, serif";
const BODY    = "Jost, system-ui, sans-serif";

const STATUSES = [
  { key:"new",          label:"New",               hex:"#94A3B8", bg:"#F1F5F9", desc:"Case logged, pending acknowledgement" },
  { key:"acknowledged", label:"Acknowledged",       hex:"#60A5FA", bg:"#EFF6FF", desc:"Received & assigned to HR officer" },
  { key:"pipeline",     label:"In Pipeline",        hex:"#38BDF8", bg:"#E0F2FE", desc:"Under active review" },
  { key:"investigating",label:"Investigating",      hex:"#818CF8", bg:"#EEF2FF", desc:"Formal investigation ongoing" },
  { key:"hearing",      label:"Hearing Scheduled",  hex:"#F59E0B", bg:"#FFFBEB", desc:"Hearing date set" },
  { key:"resolved",     label:"Resolved",           hex:"#22C55E", bg:"#F0FDF4", desc:"Case closed with outcome" },
  { key:"escalated",    label:"Escalated",          hex:"#EF4444", bg:"#FEF2F2", desc:"Escalated to senior management" },
];

const OUTCOMES = [
  "Pending","Warning Issued","Written Warning","Final Warning",
  "Counselling","Mediation Successful","No Case to Answer",
  "Dismissed","Resigned During Process","Referred to Legal","Resolved Amicably"
];

const CATEGORIES = [
  "Workplace Conflict","Harassment / SGBV","Discrimination",
  "Unfair Treatment","Misconduct by Supervisor","Salary & Benefits Dispute",
  "Working Conditions","Policy Violation","Insubordination",
  "Attendance / Absenteeism","Performance Related","Other"
];

const PRIORITIES = [
  { key:"low",    label:"Low",    hex:"#22C55E" },
  { key:"medium", label:"Medium", hex:"#F59E0B" },
  { key:"high",   label:"High",   hex:"#EF4444" },
  { key:"critical",label:"Critical",hex:"#7C3AED"},
];

const STORAGE_KEY = "erms_v2";

/* ─── Helpers ───────────────────────────────────────────────────── */
function genId() { return "ER-" + Date.now().toString(36).toUpperCase().slice(-6); }
function today()  { return new Date().toISOString().split("T")[0]; }
function nowISO() { return new Date().toISOString(); }
function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-KE",{ day:"2-digit", month:"short", year:"numeric" });
}
function fmtDateTime(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-KE",{ day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit" });
}
function hoursElapsed(iso) {
  return (Date.now() - new Date(iso).getTime()) / 3600000;
}
function deadlineStatus(createdAt, status) {
  if (["resolved","escalated"].includes(status)) return "done";
  const h = hoursElapsed(createdAt);
  if (h > 48) return "overdue";
  if (h > 36) return "warning";
  return "ok";
}
function hoursLeft(createdAt) {
  const h = 48 - hoursElapsed(createdAt);
  if (h <= 0) return null;
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${hh}h ${mm}m`;
}

/* ─── Colour for 48h clock ──────────────────────────────────────── */
function clockColor(ds) {
  if (ds === "done")    return { hex:"#22C55E", label:"Resolved" };
  if (ds === "overdue") return { hex:"#EF4444", label:"Overdue" };
  if (ds === "warning") return { hex:"#F59E0B", label:"Expiring Soon" };
  return { hex:"#38BDF8", label:"In Time" };
}

/* ─── StatusPill ────────────────────────────────────────────────── */
function Pill({ statusKey, small }) {
  const s = STATUSES.find(x => x.key === statusKey) || STATUSES[0];
  return (
    <span style={{
      background: s.bg, color: s.hex,
      border: `1px solid ${s.hex}44`,
      padding: small ? "2px 9px" : "4px 12px",
      borderRadius: 999, fontSize: small ? 10 : 11,
      fontFamily: BODY, fontWeight: 600, letterSpacing: "0.04em",
      textTransform: "uppercase", whiteSpace: "nowrap"
    }}>{s.label}</span>
  );
}

/* ─── 48h Countdown Badge ───────────────────────────────────────── */
function DeadlineBadge({ createdAt, status }) {
  const ds = deadlineStatus(createdAt, status);
  const { hex, label } = clockColor(ds);
  const left = hoursLeft(createdAt);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
      <span style={{
        width:8, height:8, borderRadius:"50%", background:hex,
        boxShadow: ds !== "done" ? `0 0 0 3px ${hex}33` : "none",
        display:"inline-block", flexShrink:0
      }}/>
      <span style={{ fontSize:11, fontFamily:BODY, color:hex, fontWeight:600 }}>
        {ds === "done" ? label : ds === "overdue" ? "⚠ " + label : left ? `${left} left` : label}
      </span>
    </div>
  );
}

/* ─── Outcome Tag ────────────────────────────────────────────────── */
function OutcomeTag({ outcome }) {
  if (!outcome || outcome === "Pending") return null;
  const green = ["Resolved Amicably","No Case to Answer","Mediation Successful","Counselling"];
  const red   = ["Dismissed","Final Warning","Referred to Legal","Escalated"];
  const amber = ["Warning Issued","Written Warning"];
  const hex = green.includes(outcome) ? "#22C55E" : red.includes(outcome) ? "#EF4444" : amber.includes(outcome) ? "#F59E0B" : "#818CF8";
  return (
    <span style={{
      background: hex + "18", color: hex,
      border: `1px solid ${hex}44`,
      padding: "3px 10px", borderRadius: 999,
      fontSize: 11, fontFamily: BODY, fontWeight: 600
    }}>⊹ {outcome}</span>
  );
}

/* ─── Avatar ────────────────────────────────────────────────────── */
function Avatar({ name, size=32 }) {
  const initials = name.split(" ").map(w=>w[0]).slice(0,2).join("").toUpperCase();
  const hue = name.split("").reduce((a,c)=>a+c.charCodeAt(0),0) % 360;
  return (
    <div style={{
      width:size, height:size, borderRadius:"50%",
      background:`hsl(${hue},40%,88%)`, color:`hsl(${hue},40%,32%)`,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontFamily:BODY, fontWeight:600, fontSize:size*0.36, flexShrink:0
    }}>{initials}</div>
  );
}

/* ─── Main App ───────────────────────────────────────────────────── */
const EMPTY = {
  employeeName:"", employeeId:"", department:"", jobTitle:"",
  category:"", priority:"medium", description:"", outcome:"Pending",
  respondBy:"", assignedTo:"", status:"new", dateReported: today(),
};

export default function ERMS() {
  const [cases,    setCases]   = useState([]);
  const [view,     setView]    = useState("dashboard");
  const [form,     setForm]    = useState(EMPTY);
  const [editId,   setEditId]  = useState(null);
  const [activeId, setActiveId]= useState(null);
  const [filterS,  setFilterS] = useState("all");
  const [search,   setSearch]  = useState("");
  const [toast,    setToast]   = useState(null);
  const [comment,  setComment] = useState("");
  const [loaded,   setLoaded]  = useState(false);
  const toastTimer = useRef();

  /* persist */
  useEffect(() => {
    window.storage.get(STORAGE_KEY).then(r => {
      if (r?.value) setCases(JSON.parse(r.value));
    }).catch(()=>{}).finally(()=>setLoaded(true));
  }, []);
  useEffect(() => {
    if (!loaded) return;
    window.storage.set(STORAGE_KEY, JSON.stringify(cases)).catch(()=>{});
  }, [cases, loaded]);

  function flash(msg, type="ok") {
    setToast({ msg, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(()=>setToast(null), 3200);
  }

  /* ── Save case ── */
  function saveCase() {
    if (!form.employeeName || !form.category || !form.description) {
      flash("Please complete required fields.", "err"); return;
    }
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + 48);

    if (editId) {
      setCases(cs => cs.map(c => c.id===editId ? {...c,...form, updatedAt:nowISO()} : c));
      flash("Case updated.");
    } else {
      const nc = {
        ...form, id:genId(),
        createdAt: nowISO(), updatedAt: nowISO(),
        deadline48: deadline.toISOString(),
        comments: []
      };
      setCases(cs => [nc,...cs]);
      flash(`Case ${nc.id} logged.`);
    }
    setForm(EMPTY); setEditId(null); setView("list");
  }

  /* ── Status update ── */
  function setStatus(id, status) {
    setCases(cs => cs.map(c => {
      if (c.id!==id) return c;
      const log = {
        type:"status", date:nowISO(), author:"HR",
        text:`Status changed to "${STATUSES.find(s=>s.key===status)?.label}"`
      };
      return {...c, status, updatedAt:nowISO(), comments:[...(c.comments||[]), log]};
    }));
    flash("Status updated.");
  }

  /* ── Outcome update ── */
  function setOutcome(id, outcome) {
    setCases(cs => cs.map(c => {
      if (c.id!==id) return c;
      const log = {
        type:"outcome", date:nowISO(), author:"HR",
        text:`Outcome recorded: "${outcome}"`
      };
      const newStatus = ["Resolved Amicably","No Case to Answer","Mediation Successful","Counselling","Dismissed","Final Warning"].includes(outcome) ? "resolved" : c.status;
      return {...c, outcome, status:newStatus, updatedAt:nowISO(), comments:[...(c.comments||[]), log]};
    }));
    flash("Outcome recorded.");
  }

  /* ── Add comment ── */
  function addComment(id) {
    if (!comment.trim()) return;
    setCases(cs => cs.map(c => {
      if (c.id!==id) return c;
      const log = { type:"comment", date:nowISO(), author:"HR Officer", text:comment.trim() };
      return {...c, updatedAt:nowISO(), comments:[...(c.comments||[]), log]};
    }));
    setComment(""); flash("Comment added.");
  }

  function deleteCase(id) {
    if (!confirm("Permanently delete this case?")) return;
    setCases(cs => cs.filter(c=>c.id!==id));
    setView("list"); flash("Case deleted.", "err");
  }

  const activeCase = cases.find(c=>c.id===activeId);
  const filtered = cases.filter(c => {
    if (filterS !== "all" && c.status !== filterS) return false;
    const q = search.toLowerCase();
    return !q || [c.employeeName,c.id,c.department,c.category].some(f=>f?.toLowerCase().includes(q));
  });

  /* ─── Stats ── */
  const total    = cases.length;
  const open     = cases.filter(c=>!["resolved","escalated"].includes(c.status)).length;
  const overdue  = cases.filter(c=>deadlineStatus(c.createdAt,c.status)==="overdue").length;
  const resolved = cases.filter(c=>c.status==="resolved").length;

  /* ═══════════════════════════════════════════════════════════════
     RENDER
  ═══════════════════════════════════════════════════════════════ */
  return (
    <div style={{ fontFamily:BODY, background:"#0F172A", minHeight:"100vh", color:"#E2E8F0" }}>

      {/* ── TOAST ── */}
      {toast && (
        <div style={{
          position:"fixed", top:20, right:20, zIndex:9999,
          background: toast.type==="err" ? "#450A0A" : "#052E16",
          color: toast.type==="err" ? "#FCA5A5" : "#86EFAC",
          border:`1px solid ${toast.type==="err"?"#7F1D1D":"#14532D"}`,
          borderRadius:10, padding:"11px 20px", fontSize:13,
          fontFamily:BODY, fontWeight:500,
          boxShadow:"0 8px 32px rgba(0,0,0,0.4)"
        }}>{toast.msg}</div>
      )}

      {/* ── SIDEBAR ── */}
      <div style={{ display:"flex", minHeight:"100vh" }}>
        <aside style={{
          width:220, background:"#080F1E",
          borderRight:"1px solid #1E293B",
          display:"flex", flexDirection:"column",
          position:"sticky", top:0, height:"100vh", flexShrink:0
        }}>
          {/* Logo */}
          <div style={{ padding:"28px 20px 24px" }}>
            <div style={{ fontFamily:DISPLAY, fontSize:22, fontWeight:700, color:"#F8FAFC", lineHeight:1.2 }}>
              ERMS
            </div>
            <div style={{ fontSize:10, color:"#475569", fontWeight:500, letterSpacing:"0.12em", marginTop:3 }}>
              EMPLOYEE RELATIONS
            </div>
          </div>

          {/* Nav */}
          {[
            { id:"dashboard", label:"Dashboard",  icon:"⬡" },
            { id:"list",      label:"All Cases",  icon:"≡" },
            { id:"form",      label:"New Case",   icon:"+" },
          ].map(n => (
            <button key={n.id} onClick={()=>{ if(n.id==="form"){setForm(EMPTY);setEditId(null);} setView(n.id); }}
              style={{
                display:"flex", alignItems:"center", gap:10,
                padding:"11px 20px", background:view===n.id?"#1E293B":"transparent",
                border:"none", borderLeft:`2px solid ${view===n.id?"#38BDF8":"transparent"}`,
                color:view===n.id?"#F0F9FF":"#64748B",
                fontFamily:BODY, fontSize:13, fontWeight:500,
                cursor:"pointer", textAlign:"left", transition:"all 0.15s"
              }}>
              <span style={{ fontSize:16 }}>{n.icon}</span>{n.label}
            </button>
          ))}

          {/* Status filters */}
          <div style={{ padding:"20px 20px 8px", fontSize:10, color:"#334155", fontWeight:600, letterSpacing:"0.1em" }}>
            STATUS FILTER
          </div>
          {["all",...STATUSES.map(s=>s.key)].map(sk => {
            const s = STATUSES.find(x=>x.key===sk);
            const cnt = sk==="all" ? cases.length : cases.filter(c=>c.status===sk).length;
            return (
              <button key={sk} onClick={()=>{ setFilterS(sk); setView("list"); }}
                style={{
                  display:"flex", alignItems:"center", justifyContent:"space-between",
                  padding:"7px 20px", background:filterS===sk&&view==="list"?"#1E293B":"transparent",
                  border:"none", color:filterS===sk&&view==="list"?"#F0F9FF":"#475569",
                  fontFamily:BODY, fontSize:12, cursor:"pointer", transition:"all 0.15s"
                }}>
                <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                  {s && <span style={{ width:7, height:7, borderRadius:"50%", background:s.hex, display:"inline-block" }}/>}
                  {sk==="all" ? "All" : s?.label}
                </div>
                <span style={{ fontSize:10, background:"#1E293B", color:"#64748B", borderRadius:999, padding:"1px 7px" }}>{cnt}</span>
              </button>
            );
          })}

          <div style={{ flex:1 }}/>
          <div style={{ padding:"16px 20px", fontSize:10, color:"#1E293B" }}>
            ERMS v2 · Antony Thuranira
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main style={{ flex:1, overflowY:"auto", padding:"2rem 2rem 4rem" }}>

          {/* ════════ DASHBOARD ════════ */}
          {view==="dashboard" && (
            <div style={{ maxWidth:860 }}>
              <h1 style={{ fontFamily:DISPLAY, fontSize:36, fontWeight:700, color:"#F8FAFC", marginBottom:4, letterSpacing:"-0.5px" }}>
                Employee Relations Management
              </h1>
              <p style={{ color:"#64748B", fontSize:13, marginBottom:28 }}>
                {new Date().toLocaleDateString("en-KE",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
              </p>

              {/* KPI row */}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:24 }}>
                {[
                  { label:"Total Cases",  value:total,    hex:"#38BDF8", bg:"#0C1A2E" },
                  { label:"Open Cases",   value:open,     hex:"#818CF8", bg:"#0F0E2A" },
                  { label:"Overdue",      value:overdue,  hex:"#EF4444", bg:"#1F0707" },
                  { label:"Resolved",     value:resolved, hex:"#22C55E", bg:"#071A0E" },
                ].map(k => (
                  <div key={k.label} style={{
                    background:k.bg, borderRadius:12, padding:"20px 18px",
                    border:`1px solid ${k.hex}22`
                  }}>
                    <div style={{ fontSize:38, fontWeight:700, fontFamily:DISPLAY, color:k.hex, lineHeight:1 }}>{k.value}</div>
                    <div style={{ fontSize:11, color:"#475569", marginTop:6, fontWeight:500 }}>{k.label}</div>
                  </div>
                ))}
              </div>

              {/* Status grid */}
              <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"20px", marginBottom:20 }}>
                <div style={{ fontFamily:DISPLAY, fontSize:18, color:"#CBD5E1", marginBottom:16, fontWeight:600 }}>Pipeline Overview</div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:10 }}>
                  {STATUSES.map(s => {
                    const cnt = cases.filter(c=>c.status===s.key).length;
                    return (
                      <div key={s.key} onClick={()=>{ setFilterS(s.key); setView("list"); }}
                        style={{
                          flex:"1 1 130px", background:`${s.hex}0F`,
                          border:`1px solid ${s.hex}33`, borderRadius:10,
                          padding:"14px 16px", cursor:"pointer",
                          transition:"transform 0.15s"
                        }}
                        onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"}
                        onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
                        <div style={{ fontSize:30, fontFamily:DISPLAY, fontWeight:700, color:s.hex }}>{cnt}</div>
                        <div style={{ fontSize:11, color:s.hex, fontWeight:600, marginTop:4 }}>{s.label}</div>
                        <div style={{ fontSize:10, color:"#334155", marginTop:2 }}>{s.desc}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent */}
              <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"20px" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                  <span style={{ fontFamily:DISPLAY, fontSize:18, color:"#CBD5E1", fontWeight:600 }}>Recent Cases</span>
                  <button onClick={()=>setView("list")} style={{ fontSize:12, color:"#38BDF8", background:"none", border:"none", cursor:"pointer", fontFamily:BODY }}>View all →</button>
                </div>
                {cases.length===0 && (
                  <div style={{ color:"#334155", fontSize:13, textAlign:"center", padding:"2rem 0" }}>
                    No cases yet. Click <strong style={{color:"#38BDF8"}}>New Case</strong> to begin.
                  </div>
                )}
                {cases.slice(0,6).map(c => {
                  const ds = deadlineStatus(c.createdAt, c.status);
                  const { hex } = clockColor(ds);
                  return (
                    <div key={c.id} onClick={()=>{ setActiveId(c.id); setView("detail"); }}
                      style={{
                        display:"flex", alignItems:"center", gap:12,
                        padding:"12px 0", borderBottom:"1px solid #0F172A",
                        cursor:"pointer"
                      }}>
                      <Avatar name={c.employeeName} />
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13, fontWeight:600, color:"#E2E8F0" }}>{c.employeeName}
                          <span style={{ color:"#334155", fontWeight:400, fontSize:11, marginLeft:8, fontFamily:"monospace" }}>{c.id}</span>
                        </div>
                        <div style={{ fontSize:11, color:"#475569", marginTop:2 }}>{c.category} · {c.department||"—"}</div>
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                        <Pill statusKey={c.status} small />
                        <DeadlineBadge createdAt={c.createdAt} status={c.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ════════ CASE LIST ════════ */}
          {view==="list" && (
            <div style={{ maxWidth:860 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                <h1 style={{ fontFamily:DISPLAY, fontSize:30, color:"#F8FAFC", fontWeight:700 }}>
                  {filterS==="all" ? "All Cases" : STATUSES.find(s=>s.key===filterS)?.label}
                </h1>
                <span style={{ fontSize:12, color:"#475569" }}>{filtered.length} case{filtered.length!==1?"s":""}</span>
              </div>

              <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Search by name, ID, department, category…"
                style={{
                  width:"100%", padding:"10px 16px", borderRadius:10,
                  border:"1px solid #1E293B", background:"#080F1E",
                  color:"#E2E8F0", fontSize:13, fontFamily:BODY,
                  outline:"none", marginBottom:16, boxSizing:"border-box"
                }}/>

              {filtered.length===0 && (
                <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"3rem", textAlign:"center", color:"#334155", fontSize:13 }}>
                  {cases.length===0 ? "No cases logged yet." : "No matches found."}
                </div>
              )}

              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {filtered.map(c => {
                  const ds = deadlineStatus(c.createdAt, c.status);
                  const { hex } = clockColor(ds);
                  const pri = PRIORITIES.find(p=>p.key===c.priority);
                  return (
                    <div key={c.id} onClick={()=>{ setActiveId(c.id); setView("detail"); }}
                      style={{
                        background:"#080F1E", borderRadius:12,
                        border:`1px solid ${ds==="overdue"?"#7F1D1D":"#1E293B"}`,
                        borderLeft:`3px solid ${hex}`,
                        padding:"14px 18px", cursor:"pointer",
                        transition:"background 0.15s"
                      }}
                      onMouseEnter={e=>e.currentTarget.style.background="#0C1A2E"}
                      onMouseLeave={e=>e.currentTarget.style.background="#080F1E"}>
                      <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                        <Avatar name={c.employeeName} size={38} />
                        <div style={{ flex:1 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                            <span style={{ fontSize:14, fontWeight:600, color:"#F1F5F9" }}>{c.employeeName}</span>
                            <span style={{ fontSize:10, color:"#334155", fontFamily:"monospace" }}>{c.id}</span>
                            {ds==="overdue" && <span style={{ fontSize:10, background:"#450A0A", color:"#FCA5A5", borderRadius:999, padding:"1px 8px", fontWeight:700 }}>● OVERDUE</span>}
                          </div>
                          <div style={{ fontSize:11, color:"#475569", marginTop:3 }}>
                            {c.category} · {c.department||"—"} · {c.jobTitle||"—"} · Reported {fmtDate(c.dateReported)}
                          </div>
                        </div>
                        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:5 }}>
                          <div style={{ display:"flex", gap:6, flexWrap:"wrap", justifyContent:"flex-end" }}>
                            <span style={{ fontSize:10, color:pri?.hex, fontWeight:700, background:pri?.hex+"18", borderRadius:999, padding:"2px 8px" }}>
                              {pri?.label}
                            </span>
                            <Pill statusKey={c.status} small />
                          </div>
                          <DeadlineBadge createdAt={c.createdAt} status={c.status} />
                          {c.outcome && c.outcome!=="Pending" && <OutcomeTag outcome={c.outcome} />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ════════ NEW / EDIT FORM ════════ */}
          {view==="form" && (
            <div style={{ maxWidth:720 }}>
              <h1 style={{ fontFamily:DISPLAY, fontSize:30, color:"#F8FAFC", fontWeight:700, marginBottom:24 }}>
                {editId ? "Edit Case" : "Log New ER Case"}
              </h1>
              <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"28px" }}>

                {/* Section: Employee */}
                <div style={{ fontSize:10, color:"#38BDF8", fontWeight:600, letterSpacing:"0.1em", marginBottom:14 }}>EMPLOYEE DETAILS</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:22 }}>
                  {[
                    { label:"Full Name *",    key:"employeeName",  ph:"John Kamau" },
                    { label:"Employee ID",    key:"employeeId",    ph:"EMP-001" },
                    { label:"Department",     key:"department",    ph:"Operations" },
                    { label:"Job Title",      key:"jobTitle",      ph:"Field Officer" },
                    { label:"Reported By",    key:"reportedBy",    ph:"Self / Manager" },
                    { label:"Assigned To",    key:"assignedTo",    ph:"HR Officer name" },
                    { label:"Date Reported",  key:"dateReported",  type:"date" },
                    { label:"Custom Due Date",key:"respondBy",     type:"date" },
                  ].map(f => (
                    <div key={f.key}>
                      <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:5 }}>{f.label}</label>
                      <input type={f.type||"text"} value={form[f.key]||""} placeholder={f.ph||""}
                        onChange={e=>setForm(d=>({...d,[f.key]:e.target.value}))}
                        style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid #1E293B",
                          background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY,
                          outline:"none", boxSizing:"border-box" }}/>
                    </div>
                  ))}
                </div>

                {/* Category */}
                <div style={{ fontSize:10, color:"#38BDF8", fontWeight:600, letterSpacing:"0.1em", marginBottom:14 }}>CASE DETAILS</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:16 }}>
                  <div>
                    <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:5 }}>Category *</label>
                    <select value={form.category} onChange={e=>setForm(d=>({...d,category:e.target.value}))}
                      style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid #1E293B",
                        background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY, outline:"none" }}>
                      <option value="">Select category</option>
                      {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:5 }}>Status</label>
                    <select value={form.status} onChange={e=>setForm(d=>({...d,status:e.target.value}))}
                      style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid #1E293B",
                        background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY, outline:"none" }}>
                      {STATUSES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </div>
                </div>

                {/* Priority */}
                <div style={{ marginBottom:16 }}>
                  <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:8 }}>Priority</label>
                  <div style={{ display:"flex", gap:8 }}>
                    {PRIORITIES.map(p=>(
                      <button key={p.key} onClick={()=>setForm(d=>({...d,priority:p.key}))}
                        style={{ flex:1, padding:"8px 0", borderRadius:8,
                          border:`1.5px solid ${form.priority===p.key?p.hex:"#1E293B"}`,
                          background:form.priority===p.key?p.hex+"22":"transparent",
                          color:form.priority===p.key?p.hex:"#475569",
                          fontWeight:600, fontSize:12, cursor:"pointer", fontFamily:BODY }}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Outcome */}
                <div style={{ marginBottom:16 }}>
                  <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:5 }}>Outcome</label>
                  <select value={form.outcome||"Pending"} onChange={e=>setForm(d=>({...d,outcome:e.target.value}))}
                    style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid #1E293B",
                      background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY, outline:"none" }}>
                    {OUTCOMES.map(o=><option key={o} value={o}>{o}</option>)}
                  </select>
                </div>

                {/* Description */}
                <div style={{ marginBottom:22 }}>
                  <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:5 }}>Description of Case *</label>
                  <textarea value={form.description} onChange={e=>setForm(d=>({...d,description:e.target.value}))}
                    rows={5} placeholder="Describe the employee relations matter in full detail…"
                    style={{ width:"100%", padding:"10px 12px", borderRadius:8, border:"1px solid #1E293B",
                      background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY,
                      outline:"none", resize:"vertical", boxSizing:"border-box" }}/>
                </div>

                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={saveCase}
                    style={{ background:"#0EA5E9", color:"#fff", border:"none", borderRadius:9,
                      padding:"11px 28px", fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:BODY }}>
                    {editId ? "Save Changes" : "Log Case"}
                  </button>
                  <button onClick={()=>setView(editId?"detail":"list")}
                    style={{ background:"#1E293B", color:"#94A3B8", border:"none", borderRadius:9,
                      padding:"11px 20px", fontSize:13, cursor:"pointer", fontFamily:BODY }}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ════════ CASE DETAIL ════════ */}
          {view==="detail" && activeCase && (()=>{
            const c = cases.find(x=>x.id===activeCase.id) || activeCase;
            const ds = deadlineStatus(c.createdAt, c.status);
            const { hex: clockHex } = clockColor(ds);
            const pri = PRIORITIES.find(p=>p.key===c.priority);

            /* progress steps */
            const steps = ["new","acknowledged","pipeline","investigating","hearing","resolved"];
            const stepIdx = steps.indexOf(c.status);

            return (
              <div style={{ maxWidth:860 }}>
                <button onClick={()=>setView("list")}
                  style={{ background:"none", border:"none", color:"#38BDF8", fontSize:13, cursor:"pointer", marginBottom:16, fontFamily:BODY }}>
                  ← Back
                </button>

                {/* Header card */}
                <div style={{
                  background:"#080F1E", borderRadius:14,
                  border:`1px solid ${ds==="overdue"?"#7F1D1D":"#1E293B"}`,
                  padding:"24px 28px", marginBottom:12
                }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:14 }}>
                    <div style={{ display:"flex", gap:14, alignItems:"center" }}>
                      <Avatar name={c.employeeName} size={52} />
                      <div>
                        <div style={{ fontFamily:DISPLAY, fontSize:26, fontWeight:700, color:"#F8FAFC", lineHeight:1.2 }}>{c.employeeName}</div>
                        <div style={{ fontSize:11, color:"#334155", fontFamily:"monospace", marginTop:3 }}>{c.id} · {c.jobTitle||"—"} · {c.department||"—"}</div>
                        <div style={{ display:"flex", gap:8, marginTop:8, flexWrap:"wrap", alignItems:"center" }}>
                          <Pill statusKey={c.status} />
                          <span style={{ fontSize:11, color:pri?.hex, fontWeight:700, background:pri?.hex+"18", borderRadius:999, padding:"3px 10px" }}>{pri?.label} Priority</span>
                          <OutcomeTag outcome={c.outcome} />
                        </div>
                      </div>
                    </div>
                    <div style={{ display:"flex", gap:8 }}>
                      <button onClick={()=>{ setForm({...c}); setEditId(c.id); setView("form"); }}
                        style={{ background:"#1E293B", color:"#94A3B8", border:"none", borderRadius:8, padding:"8px 16px", fontSize:12, cursor:"pointer", fontFamily:BODY }}>Edit</button>
                      <button onClick={()=>deleteCase(c.id)}
                        style={{ background:"#450A0A", color:"#FCA5A5", border:"none", borderRadius:8, padding:"8px 16px", fontSize:12, cursor:"pointer", fontFamily:BODY }}>Delete</button>
                    </div>
                  </div>

                  {/* 48h Deadline bar */}
                  <div style={{
                    marginTop:20, padding:"14px 16px", borderRadius:10,
                    background: ds==="overdue"?"#450A0A" : ds==="warning"?"#431407" : ds==="done"?"#052E16" : "#0C1A2E",
                    border:`1px solid ${clockHex}33`,
                    display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:10
                  }}>
                    <div>
                      <div style={{ fontSize:11, color:"#475569", fontWeight:600, marginBottom:3 }}>48-HOUR RESPONSE DEADLINE</div>
                      <div style={{ fontSize:13, color:clockHex, fontWeight:600 }}>
                        {ds==="done" ? "✓ Case closed — deadline no longer active"
                          : ds==="overdue" ? "⚠ Response deadline passed — case requires immediate attention"
                          : ds==="warning" ? `⏱ Expiring soon — ${hoursLeft(c.createdAt)} remaining`
                          : `⏱ ${hoursLeft(c.createdAt)} remaining`}
                      </div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontSize:10, color:"#334155" }}>Logged</div>
                      <div style={{ fontSize:12, color:"#94A3B8" }}>{fmtDateTime(c.createdAt)}</div>
                    </div>
                  </div>

                  {/* Details grid */}
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginTop:20 }}>
                    {[
                      ["Category",     c.category],
                      ["Reported By",  c.reportedBy||"—"],
                      ["Assigned To",  c.assignedTo||"Unassigned"],
                      ["Date Reported",fmtDate(c.dateReported)],
                      ["Custom Due",   c.respondBy ? fmtDate(c.respondBy) : "—"],
                      ["Last Updated", fmtDateTime(c.updatedAt)],
                    ].map(([k,v])=>(
                      <div key={k}>
                        <div style={{ fontSize:10, color:"#334155", fontWeight:600, marginBottom:3 }}>{k.toUpperCase()}</div>
                        <div style={{ fontSize:13, color:"#CBD5E1", fontWeight:500 }}>{v}</div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop:18, paddingTop:16, borderTop:"1px solid #0F172A" }}>
                    <div style={{ fontSize:10, color:"#334155", fontWeight:600, marginBottom:6 }}>DESCRIPTION</div>
                    <div style={{ fontSize:13, color:"#94A3B8", lineHeight:1.8 }}>{c.description}</div>
                  </div>
                </div>

                {/* ── Progress Pipeline ── */}
                <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"22px 28px", marginBottom:12 }}>
                  <div style={{ fontFamily:DISPLAY, fontSize:18, color:"#CBD5E1", fontWeight:600, marginBottom:18 }}>Case Pipeline</div>
                  <div style={{ display:"flex", gap:0, alignItems:"center", overflowX:"auto", paddingBottom:4 }}>
                    {steps.map((sk, i) => {
                      const s = STATUSES.find(x=>x.key===sk);
                      const done  = i < stepIdx;
                      const active= i === stepIdx;
                      const pct   = active ? s?.hex : done ? "#22C55E" : "#1E293B";
                      const tc    = active ? s?.hex : done ? "#22C55E" : "#334155";
                      return (
                        <div key={sk} style={{ display:"flex", alignItems:"center", flex: i<steps.length-1 ? 1 : "none" }}>
                          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6 }}>
                            <button onClick={()=>setStatus(c.id,sk)}
                              style={{
                                width:34, height:34, borderRadius:"50%",
                                background:active?`${s?.hex}22`:done?"#052E16":"#0F172A",
                                border:`2px solid ${pct}`,
                                color:tc, fontWeight:700, fontSize:12,
                                cursor:"pointer", fontFamily:BODY
                              }}>{done?"✓":i+1}</button>
                            <div style={{ fontSize:9, color:tc, fontWeight:600, whiteSpace:"nowrap", maxWidth:70, textAlign:"center" }}>
                              {s?.label}
                            </div>
                          </div>
                          {i<steps.length-1 && (
                            <div style={{ flex:1, height:2, background: done?"#22C55E22":"#1E293B", margin:"0 4px", marginBottom:18 }}/>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ fontSize:11, color:"#334155", marginTop:12 }}>Click a stage to move the case to that status.</div>
                </div>

                {/* ── Status & Outcome Controls ── */}
                <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"22px 28px", marginBottom:12 }}>
                  <div style={{ fontFamily:DISPLAY, fontSize:18, color:"#CBD5E1", fontWeight:600, marginBottom:14 }}>Status & Outcome</div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:18 }}>
                    {STATUSES.map(s=>(
                      <button key={s.key} onClick={()=>setStatus(c.id,s.key)}
                        style={{
                          padding:"7px 14px", borderRadius:8,
                          border:`1.5px solid ${c.status===s.key?s.hex:"#1E293B"}`,
                          background:c.status===s.key?`${s.hex}18`:"transparent",
                          color:c.status===s.key?s.hex:"#475569",
                          fontWeight:c.status===s.key?700:400,
                          fontSize:12, cursor:"pointer", fontFamily:BODY
                        }}>{s.label}</button>
                    ))}
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:"#475569", fontWeight:600, display:"block", marginBottom:8 }}>CASE OUTCOME</label>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                      {OUTCOMES.map(o=>{
                        const sel = c.outcome===o;
                        return (
                          <button key={o} onClick={()=>setOutcome(c.id,o)}
                            style={{
                              padding:"6px 12px", borderRadius:8,
                              border:`1px solid ${sel?"#38BDF8":"#1E293B"}`,
                              background:sel?"#0EA5E920":"transparent",
                              color:sel?"#38BDF8":"#475569",
                              fontSize:11, cursor:"pointer", fontFamily:BODY, fontWeight:sel?600:400
                            }}>{o}</button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* ── Comments & Activity Log ── */}
                <div style={{ background:"#080F1E", borderRadius:14, border:"1px solid #1E293B", padding:"22px 28px" }}>
                  <div style={{ fontFamily:DISPLAY, fontSize:18, color:"#CBD5E1", fontWeight:600, marginBottom:16 }}>Progress Comments & Activity Log</div>

                  {/* Add comment */}
                  <div style={{ display:"flex", gap:8, marginBottom:22 }}>
                    <textarea value={comment} onChange={e=>setComment(e.target.value)}
                      placeholder="Add a progress note, investigation update, hearing outcome, or any case development…"
                      rows={3}
                      onKeyDown={e=>{ if(e.key==="Enter"&&e.ctrlKey) addComment(c.id); }}
                      style={{ flex:1, padding:"10px 14px", borderRadius:10, border:"1px solid #1E293B",
                        background:"#0F172A", color:"#E2E8F0", fontSize:13, fontFamily:BODY,
                        outline:"none", resize:"vertical" }}/>
                    <button onClick={()=>addComment(c.id)}
                      style={{ background:"#0EA5E9", color:"#fff", border:"none", borderRadius:10,
                        padding:"0 20px", fontSize:13, fontWeight:600, cursor:"pointer",
                        fontFamily:BODY, alignSelf:"flex-start", marginTop:0, height:42 }}>
                      Post
                    </button>
                  </div>

                  {/* Log entries */}
                  {(!c.comments||c.comments.length===0) && (
                    <div style={{ color:"#1E293B", fontSize:13, textAlign:"center", padding:"1.5rem" }}>No activity yet.</div>
                  )}
                  <div style={{ display:"flex", flexDirection:"column", gap:0 }}>
                    {(c.comments||[]).slice().reverse().map((entry, i) => {
                      const isComment = entry.type==="comment";
                      const isOutcome = entry.type==="outcome";
                      const dotColor  = isOutcome?"#22C55E":isComment?"#38BDF8":"#818CF8";
                      return (
                        <div key={i} style={{
                          display:"flex", gap:14, paddingBottom:16,
                          borderLeft:`1px solid #1E293B`, marginLeft:14, paddingLeft:18,
                          position:"relative"
                        }}>
                          <div style={{
                            position:"absolute", left:-5, top:4,
                            width:9, height:9, borderRadius:"50%",
                            background:dotColor, border:`2px solid #080F1E`
                          }}/>
                          <div style={{ flex:1 }}>
                            <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:4, flexWrap:"wrap" }}>
                              <span style={{ fontSize:12, fontWeight:600, color:"#CBD5E1" }}>{entry.author||"HR"}</span>
                              <span style={{
                                fontSize:10, borderRadius:999, padding:"1px 8px", fontWeight:600,
                                background:isOutcome?"#052E16":isComment?"#0C1A2E":"#0F0E2A",
                                color:dotColor
                              }}>
                                {isOutcome?"Outcome":isComment?"Comment":"System"}
                              </span>
                              <span style={{ fontSize:10, color:"#334155" }}>{fmtDateTime(entry.date)}</span>
                            </div>
                            <div style={{
                              fontSize:13, color: isComment?"#CBD5E1":"#64748B",
                              lineHeight:1.7,
                              background: isComment?"#0F172A":"transparent",
                              borderRadius: isComment?8:0,
                              padding: isComment?"10px 14px":"0"
                            }}>{entry.text}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

        </main>
      </div>
    </div>
  );
}
