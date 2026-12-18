"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, Bell, Check,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Code2, ExternalLink,
  Globe2, LayoutDashboard, Menu, MoreHorizontal, Plus, Search, Settings2,
  ShieldCheck, SlidersHorizontal, X, Zap
} from "lucide-react";

type Monitor = {
  name: string; url: string; kind: "Website" | "API"; status: "Healthy" | "Changed" | "Paused";
  uptime: string; response: string; changes: number; initial: string;
};

const initialMonitors: Monitor[] = [
  { name: "Linear", url: "linear.app", kind: "Website", status: "Healthy", uptime: "99.98%", response: "184 ms", changes: 2, initial: "L" },
  { name: "Stripe API", url: "api.stripe.com/v1", kind: "API", status: "Healthy", uptime: "99.99%", response: "126 ms", changes: 0, initial: "S" },
  { name: "Vercel Changelog", url: "vercel.com/changelog", kind: "Website", status: "Changed", uptime: "99.91%", response: "241 ms", changes: 4, initial: "V" },
  { name: "GitHub Status", url: "githubstatus.com", kind: "Website", status: "Healthy", uptime: "100%", response: "98 ms", changes: 1, initial: "G" },
  { name: "OpenAI Models", url: "api.openai.com/v1/models", kind: "API", status: "Paused", uptime: "99.76%", response: "—", changes: 3, initial: "O" },
];

const navGroups = [
  { label: "WORKSPACE", items: [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Monitors", icon: Globe2, count: "5" },
    { name: "Change history", icon: Activity },
    { name: "Incidents", icon: AlertCircle, count: "1" },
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

function TrendChart() {
  const points = "0,91 38,85 76,87 114,69 152,76 190,61 228,67 266,45 304,53 342,40 380,46 418,27 456,33 494,20";
  const second = "0,105 38,101 76,105 114,98 152,100 190,91 228,96 266,87 304,92 342,83 380,89 418,80 456,84 494,76";
  return <div className="chart-wrap">
    <div className="chart-legend"><span><i className="legend-dot"/>Successful checks</span><span><i className="legend-dot orange"/>Response time</span></div>
    <svg className="chart-svg" viewBox="0 0 510 145" role="img" aria-label="Successful checks and response time trend over the last seven days">
      {[18,48,78,108].map(y=><line key={y} x1="0" y1={y} x2="500" y2={y} className="chart-grid-line"/>)}
      <polyline points={points} fill="none" stroke="#507b5d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
      <polyline points={second} fill="none" stroke="#c58a5d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 4"/>
      {[["Mon",0],["Tue",82],["Wed",164],["Thu",246],["Fri",328],["Sat",410],["Sun",492]].map(([label,x])=><text key={label} x={Number(x)} y="137" className="chart-label">{label}</text>)}
      <circle cx="418" cy="27" r="3.5" fill="#507b5d" stroke="white" strokeWidth="2"/>
    </svg>
  </div>;
}

export default function Home() {
  const [monitors, setMonitors] = useState(initialMonitors);
  const [activeNav, setActiveNav] = useState("Overview");
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newName, setNewName] = useState("");

  const visibleMonitors = useMemo(() => monitors.filter(m => {
    const matchesFilter = filter === "All" || (filter === "Websites" ? m.kind === "Website" : m.kind === "API");
    const matchesQuery = (m.name + " " + m.url).toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [monitors, filter, query]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  function addMonitor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newUrl.trim()) return;
    let parsed: URL;
    try { parsed = new URL(newUrl.startsWith("http") ? newUrl : `https://${newUrl}`); }
    catch { notify("Enter a valid website URL."); return; }
    const host = parsed.hostname.replace(/^www\./, "");
    const monitor: Monitor = {
      name: newName.trim() || host, url: host + parsed.pathname, kind: "Website",
      status: "Healthy", uptime: "—", response: "Pending", changes: 0,
      initial: (newName.trim() || host).charAt(0).toUpperCase()
    };
    setMonitors(current => [monitor, ...current]);
    setNewUrl(""); setNewName(""); setModalOpen(false);
    notify("Monitor added to your workspace.");
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <Brand/>
      {navGroups.map(group => <div key={group.label} style={{marginBottom: 29}}>
        <div className="nav-label">{group.label}</div>
        <div className="nav-list">{group.items.map(item => {
          const Icon = item.icon;
          return <button key={item.name} className={`nav-item ${activeNav === item.name ? "active" : ""}`} onClick={() => {setActiveNav(item.name); setMobileNav(false);}}>
            <Icon size={16} strokeWidth={1.8}/><span>{item.name}</span>{item.count && <span className="nav-count">{item.count}</span>}
          </button>;
        })}</div>
      </div>)}
      <div className="sidebar-bottom">
        <div className="plan-card">
          <div className="plan-top"><span>Starter plan</span><span style={{color:"#829087",fontWeight:500}}>2 / 5</span></div>
          <div className="plan-track"><div className="plan-fill"/></div>
          <div className="plan-note">3 monitor slots remaining</div>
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
          <div><div className="eyebrow">Friday, December 18, 2026</div><h1>{activeNav === "Overview" ? "Good afternoon, Gaurav." : activeNav}</h1><p className="heading-sub">{activeNav === "Overview" ? "Here’s what’s happening across your monitored properties." : `A clear view of your ${activeNav.toLowerCase()} activity.`}</p></div>
          <button className="primary-button" onClick={()=>setModalOpen(true)}><Plus size={15}/> Add monitor</button>
        </div>

        <section className="stats-grid">
          <div className="stat-card"><div className="stat-head"><span>Active monitors</span><span className="stat-icon"><Globe2 size={14}/></span></div><div className="stat-value">{monitors.filter(m=>m.status!=="Paused").length}<span style={{fontSize:13,color:"#a1aaa2",fontWeight:400}}> / 5</span></div><div className="stat-foot"><span className="up">+1</span> from last week</div></div>
          <div className="stat-card"><div className="stat-head"><span>Average uptime</span><span className="stat-icon"><ShieldCheck size={14}/></span></div><div className="stat-value">99.96<span style={{fontSize:14}}>%</span></div><div className="stat-foot"><ArrowUpRight size={11} className="up"/> 0.04% this month</div></div>
          <div className="stat-card"><div className="stat-head"><span>Changes detected</span><span className="stat-icon"><Activity size={14}/></span></div><div className="stat-value">{monitors.reduce((sum,m)=>sum+m.changes,0)}</div><div className="stat-foot">Across all monitored URLs</div></div>
          <div className="stat-card"><div className="stat-head"><span>Avg. response time</span><span className="stat-icon"><Zap size={14}/></span></div><div className="stat-value">162<span style={{fontSize:14}}> ms</span></div><div className="stat-foot"><ArrowDownRight size={11} className="up"/> 12 ms faster this week</div></div>
        </section>

        <section className="content-grid">
          <div className="panel">
            <div className="panel-header"><div><div className="panel-title">Monitoring activity</div><div className="panel-caption">Availability and response time over the last 7 days</div></div><button className="period-select" onClick={()=>notify("Showing the last 7 days.")}>Last 7 days <ChevronDown size={11} style={{display:"inline",verticalAlign:"middle",marginLeft:5}}/></button></div>
            <TrendChart/>
          </div>
          <div className="panel">
            <div className="panel-header"><div><div className="panel-title">Recent activity</div><div className="panel-caption">The latest updates from your monitors</div></div><button className="row-menu" aria-label="More activity options" onClick={()=>notify("Activity options are coming soon.")}><MoreHorizontal size={17}/></button></div>
            <div className="activity-list">
              <div className="activity-row"><div className="activity-mark warn"><Activity size={13}/></div><div className="activity-main"><div className="activity-title">Content change detected</div><div className="activity-detail">vercel.com/changelog · 3 elements updated</div></div><div className="activity-time">18m ago</div></div>
              <div className="activity-row"><div className="activity-mark"><Check size={13}/></div><div className="activity-main"><div className="activity-title">Check completed</div><div className="activity-detail">api.stripe.com · 126 ms response</div></div><div className="activity-time">32m ago</div></div>
              <div className="activity-row"><div className="activity-mark"><ShieldCheck size={13}/></div><div className="activity-main"><div className="activity-title">All systems operational</div><div className="activity-detail">4 monitors passed their latest check</div></div><div className="activity-time">1h ago</div></div>
            </div>
          </div>
        </section>

        <section className="panel table-panel">
          <div className="panel-header"><div><div className="panel-title">Your monitors</div><div className="panel-caption">Manage the websites and APIs you keep an eye on</div></div><button className="secondary-button" onClick={()=>notify("Advanced filters are coming soon.")}><SlidersHorizontal size={13}/> Filters</button></div>
          <div className="table-toolbar">
            <div className="tabs">{["All","Websites","APIs"].map(tab=><button key={tab} className={`tab ${filter===tab?"active":""}`} onClick={()=>setFilter(tab)}>{tab}{tab==="All" ? ` · ${monitors.length}` : ""}</button>)}</div>
            <div className="table-actions"><label className="search-box"><Search size={13}/><input aria-label="Search monitors" placeholder="Search monitors..." value={query} onChange={e=>setQuery(e.target.value)}/></label><button className="secondary-button" onClick={()=>setModalOpen(true)}><Plus size={13}/> Add</button></div>
          </div>
          <div className="table-scroll"><table>
            <thead><tr><th>Monitor</th><th>Type</th><th>Status</th><th>Uptime (30d)</th><th>Response</th><th>Changes</th><th></th></tr></thead>
            <tbody>{visibleMonitors.map((m,i)=><tr key={m.url}><td><div className="site-cell"><div className="site-favicon">{m.initial}</div><div><div className="site-name">{m.name}</div><div className="site-url">{m.url}</div></div></div></td><td>{m.kind}</td><td><Status value={m.status}/></td><td>{m.uptime}</td><td>{m.response}</td><td><span className="change-count">{m.changes}</span></td><td><button className="row-menu" aria-label={`Options for ${m.name}`} onClick={()=>notify(`Monitor options for ${m.name} are coming soon.`)}><MoreHorizontal size={16}/></button></td></tr>)}
            {visibleMonitors.length===0 && <tr><td colSpan={7}><div className="empty-state">No monitors match your search.</div></td></tr>}</tbody>
          </table></div>
          <div className="table-footer"><span>Showing {visibleMonitors.length} of {monitors.length} monitors</span><span>Checks every 5 minutes <Clock3 size={11} style={{display:"inline",verticalAlign:"middle",marginLeft:4}}/></span></div>
        </section>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"17px 2px",color:"#a0a8a1",fontSize:10}}><span>DriftRadar · Built for a clearer signal.</span><span>System status <span style={{color:"#568061",fontWeight:600}}>● Operational</span></span></div>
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
