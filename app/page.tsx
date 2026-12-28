"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity, AlertCircle, Bell, Check, ChevronDown, CircleHelp, Clock3, Pause, Play,
  Globe2, LayoutDashboard, Menu, MoreHorizontal, Plus, Search, Settings2,
  ShieldCheck, SlidersHorizontal, X, Zap
} from "lucide-react";

type Monitor = {
  id: string; name: string; url: string; kind: "Website" | "API"; status: "Pending" | "Healthy" | "Changed" | "Paused" | "Down";
  uptime: string; response: string; changes: number; initial: string; intervalSeconds: number;
};

const initialMonitors: Monitor[] = [];

const navGroups = [
  { label: "WORKSPACE", items: [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Monitors", icon: Globe2 },
    { name: "Change history", icon: Activity },
    { name: "Incidents", icon: AlertCircle },
  ]},
  { label: "PREFERENCES", items: [
    { name: "Notifications", icon: Bell },
    { name: "Settings", icon: Settings2 },
  ]},
];

function Brand() {
  return <div className="brand"><div className="brand-mark"><Activity size={17} strokeWidth={2.3}/></div><div><div className="brand-name">driftradar</div><div className="brand-tag">Website intelligence</div></div></div>;
}

function Status({ value }: { value: Monitor["status"] }) {
  return <span className={`status ${value.toLowerCase()}`}>{value}</span>;
}

export default function Home() {
  const [monitors, setMonitors] = useState<Monitor[]>(initialMonitors);
  const [loadingMonitors, setLoadingMonitors] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeNav, setActiveNav] = useState("Overview");
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newName, setNewName] = useState("");

  useEffect(() => {
    let active = true;
    async function loadMonitors() {
      try {
        const response = await fetch("/api/monitors", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load monitors.");
        if (active) {
          setMonitors(data.monitors.map((item: any) => {
            const parsed = new URL(item.url);
            return { id: item.id, name: item.name, url: parsed.host + parsed.pathname, kind: item.kind,
              status: item.status, uptime: "—",
              response: item.lastResponseMs == null ? "Pending" : `${item.lastResponseMs} ms`,
              changes: item.changes, initial: item.name.charAt(0).toUpperCase(), intervalSeconds: item.intervalSeconds ?? 300 } satisfies Monitor;
          }));
          setLoadError("");
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Could not load monitors.");
      } finally {
        if (active) setLoadingMonitors(false);
      }
    }
    loadMonitors();
    return () => { active = false; };
  }, []);

  const visibleMonitors = useMemo(() => monitors.filter(m => {
    const matchesFilter = filter === "All" || (filter === "Websites" ? m.kind === "Website" : m.kind === "API");
    const matchesQuery = (m.name + " " + m.url).toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [monitors, filter, query]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function addMonitor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newUrl.trim()) return;
    try {
      const response = await fetch("/api/monitors", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: newUrl.trim(), name: newName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create monitor.");
      const parsed = new URL(data.monitor.url);
      const item: Monitor = { id: data.monitor.id, name: data.monitor.name, url: parsed.host + parsed.pathname,
        kind: data.monitor.kind, status: data.monitor.status, uptime: "—", response: "Pending",
        changes: 0, initial: data.monitor.name.charAt(0).toUpperCase(), intervalSeconds: data.monitor.intervalSeconds ?? 300 };
      setMonitors(current => [item, ...current]);
      setNewUrl(""); setNewName(""); setModalOpen(false);
      notify("Monitor saved to MongoDB.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create monitor.");
    }
  }

  async function updateMonitor(id: string, update: { status?: "Pending" | "Paused"; intervalSeconds?: number }) {
    try {
      const response = await fetch(`/api/monitors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update monitor.");
      setMonitors(current => current.map(m => m.id === id ? {
        ...m, status: data.monitor.status, intervalSeconds: data.monitor.intervalSeconds,
      } : m));
      notify(update.status ? (update.status === "Paused" ? "Monitor paused." : "Monitor resumed.") : "Check interval updated.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update monitor.");
    }
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <Brand/>
      {navGroups.map(group => <div key={group.label} style={{marginBottom: 29}}>
        <div className="nav-label">{group.label}</div>
        <div className="nav-list">{group.items.map(item => {
          const Icon = item.icon;
          return <button key={item.name} className={`nav-item ${activeNav === item.name ? "active" : ""}`} onClick={() => {setActiveNav(item.name); setMobileNav(false);}}>
            <Icon size={16} strokeWidth={1.8}/><span>{item.name}</span>
          </button>;
        })}</div>
      </div>)}
      <div className="sidebar-bottom">
        <div className="plan-card">
          <div className="plan-top"><span>Local workspace</span><span style={{color:"#829087",fontWeight:500}}>{monitors.length} / 5</span></div>
          <div className="plan-track"><div className="plan-fill" style={{width: `${Math.min(monitors.length / 5 * 100, 100)}%`}}/></div>
          <div className="plan-note">Monitor capacity preview · prototype</div>
        </div>
        <div className="profile"><div className="avatar">GT</div><div><div className="profile-name">Gaurav Thakur</div><div className="profile-email">Personal workspace</div></div><MoreHorizontal size={17} color="#89948b" style={{marginLeft:"auto"}}/></div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={()=>setMobileNav(!mobileNav)}><Menu size={17}/></button>
          <div className="breadcrumb">Workspace <span style={{padding:"0 7px",color:"#c2c9c2"}}>/</span> <strong>{activeNav}</strong></div>
        </div>
        <div className="top-actions">
          <button className="icon-button" aria-label="Help" onClick={()=>notify("Help centre is coming soon.")}><CircleHelp size={16}/></button>
          <button className="icon-button" aria-label="Notifications" onClick={()=>{setActiveNav("Notifications");notify("You’re all caught up.");}}><Bell size={16}/><i className="notification-dot"/></button>
          <div className="avatar" style={{width:29,height:29}}>GT</div>
        </div>
      </header>

      <div className="workspace">
        <div className="page-heading">
          <div><div className="eyebrow">SIGNAL / WORKSPACE OVERVIEW</div><h1>{activeNav === "Overview" ? "Your digital perimeter." : activeNav}</h1><p className="heading-sub">{activeNav === "Overview" ? "A live-ready command centre for the websites and APIs that matter." : `A clear view of your ${activeNav.toLowerCase()} activity.`}</p></div>
          <button className="primary-button" onClick={()=>setModalOpen(true)}><Plus size={15}/> Add monitor</button>
        </div>

        <section className="stats-grid">
          <div className="stat-card"><div className="stat-head"><span>Active monitors</span><span className="stat-icon"><Globe2 size={14}/></span></div><div className="stat-value">{monitors.filter(m=>m.status!=="Paused").length}<span style={{fontSize:13,color:"#a1aaa2",fontWeight:400}}> / 5</span></div><div className="stat-foot">Configured in this workspace</div></div>
          <div className="stat-card"><div className="stat-head"><span>Average uptime</span><span className="stat-icon"><ShieldCheck size={14}/></span></div><div className="stat-value">—</div><div className="stat-foot">No check data yet</div></div>
          <div className="stat-card"><div className="stat-head"><span>Changes detected</span><span className="stat-icon"><Activity size={14}/></span></div><div className="stat-value">{monitors.reduce((sum,m)=>sum+m.changes,0)}</div><div className="stat-foot">Across all monitored URLs</div></div>
          <div className="stat-card"><div className="stat-head"><span>Avg. response time</span><span className="stat-icon"><Zap size={14}/></span></div><div className="stat-value">—</div><div className="stat-foot">Checks are not running yet</div></div>
        </section>

        <section className="content-grid">
          <div className="panel">
            <div className="panel-header"><div><div className="panel-title">Monitoring activity</div><div className="panel-caption">Availability and response time over the last 7 days</div></div><button className="period-select" onClick={()=>notify("Showing the last 7 days.")}>Last 7 days <ChevronDown size={11} style={{display:"inline",verticalAlign:"middle",marginLeft:5}}/></button></div>
            <div className="empty-state" style={{minHeight:170,display:"grid",placeItems:"center"}}>Historical check data will appear here after the monitoring worker is connected.</div>
          </div>
          <div className="panel">
            <div className="panel-header"><div><div className="panel-title">Recent activity</div><div className="panel-caption">The latest updates from your monitors</div></div><button className="row-menu" aria-label="More activity options" onClick={()=>notify("Activity options are coming soon.")}><MoreHorizontal size={17}/></button></div>
            <div className="activity-list"><div className="empty-state" style={{minHeight:145,display:"grid",placeItems:"center"}}>No check events yet. Monitors are saved, but scheduled checks are not enabled.</div></div>
          </div>
        </section>

        <section className="panel table-panel">
          <div className="panel-header"><div><div className="panel-title">Your monitors</div><div className="panel-caption">Manage the websites and APIs you keep an eye on</div></div><button className="secondary-button" onClick={()=>notify("Advanced filters are coming soon.")}><SlidersHorizontal size={13}/> Filters</button></div>
          <div className="table-toolbar">
            <div className="tabs">{["All","Websites","APIs"].map(tab=><button key={tab} className={`tab ${filter===tab?"active":""}`} onClick={()=>setFilter(tab)}>{tab}{tab==="All" ? ` · ${monitors.length}` : ""}</button>)}</div>
            <div className="table-actions"><label className="search-box"><Search size={13}/><input aria-label="Search monitors" placeholder="Search monitors..." value={query} onChange={e=>setQuery(e.target.value)}/></label><button className="secondary-button" onClick={()=>setModalOpen(true)}><Plus size={13}/> Add</button></div>
          </div>
          <div className="table-scroll"><table>
            <thead><tr><th>Monitor</th><th>Type</th><th>Status</th><th>Uptime (30d)</th><th>Response</th><th>Changes</th><th>Interval</th><th>Control</th></tr></thead>
            <tbody>{visibleMonitors.map((m,i)=><tr key={m.url}><td><div className="site-cell"><div className="site-favicon">{m.initial}</div><div><div className="site-name">{m.name}</div><div className="site-url">{m.url}</div></div></div></td><td>{m.kind}</td><td><Status value={m.status}/></td><td>{m.uptime}</td><td>{m.response}</td><td><span className="change-count">{m.changes}</span></td><td><select className="interval-select" aria-label={`Check interval for ${m.name}`} value={m.intervalSeconds} onChange={e=>updateMonitor(m.id,{intervalSeconds:Number(e.target.value)})}><option value={60}>1 minute</option><option value={300}>5 minutes</option><option value={900}>15 minutes</option><option value={3600}>1 hour</option></select></td><td><button className="control-button" aria-label={m.status === "Paused" ? `Resume ${m.name}` : `Pause ${m.name}`} title={m.status === "Paused" ? "Resume monitor" : "Pause monitor"} onClick={()=>updateMonitor(m.id,{status:m.status === "Paused" ? "Pending" : "Paused"})}>{m.status === "Paused" ? <Play size={13}/> : <Pause size={13}/>}</button></td></tr>)}
            {visibleMonitors.length===0 && <tr><td colSpan={8}><div className="empty-state">{loadingMonitors ? "Loading monitors…" : loadError ? loadError : "No monitors yet. Add a URL to get started."}</div></td></tr>}</tbody>
          </table></div>
          <div className="table-footer"><span>Showing {visibleMonitors.length} of {monitors.length} monitors</span><span>Monitoring engine · Not connected</span></div>
        </section>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"17px 2px",color:"#a0a8a1",fontSize:10}}><span>DriftRadar · Built for a clearer signal.</span><span>System status <span className="system-state">Setup in progress</span></span></div>
      </div>
    </main>

    {modalOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModalOpen(false);}}>
      <form className="modal" onSubmit={addMonitor}>
        <div className="modal-head"><div><div className="modal-title">Add a monitor</div><div className="modal-sub">Start keeping an eye on a website or endpoint.</div></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={()=>setModalOpen(false)}><X size={15}/></button></div>
        <label className="field-label" htmlFor="monitor-url">Website URL</label><input id="monitor-url" className="field-input" placeholder="https://example.com" value={newUrl} onChange={e=>setNewUrl(e.target.value)} required/><div className="field-help">Include the full URL or just the domain name.</div>
        <label className="field-label" htmlFor="monitor-name">Display name <span style={{fontWeight:400,color:"#9ba49c"}}>(optional)</span></label><input id="monitor-name" className="field-input" placeholder="e.g. Company homepage" value={newName} onChange={e=>setNewName(e.target.value)}/>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setModalOpen(false)}>Cancel</button><button className="primary-button" type="submit"><Plus size={14}/> Create monitor</button></div>
      </form>
    </div>}
    {toast && <div className="toast"><Check size={15}/>{toast}</div>}
  </div>;
}
