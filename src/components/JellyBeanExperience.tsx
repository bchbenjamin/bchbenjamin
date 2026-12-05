"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { clearAdminEntry, grantAdminEntry } from "@/lib/admin-entry";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {portfolioCopy,type CopyKey,type CalendarEvent} from "@/lib/portfolio-copy";
import type { SiteContent } from "@/lib/content";
import ProjectArtwork from "@/components/ProjectArtwork";
import {activeNotifications,validNotificationTarget,type PortfolioNotification} from "@/lib/notifications";
import JellyBeanEgg from "@/components/JellyBeanEgg";
import type {PublicFile} from "@/lib/public-files";
import JellyBeanSound, {playJellyBeanEffect,playJellyBeanTone} from "@/components/JellyBeanSound";
import JellyBeanClock, {JellyBeanAlarmRuntime} from "@/components/JellyBeanClock";
import JellyBeanWifi from "@/components/JellyBeanWifi";
import JellyBeanGooglePlus from "@/components/JellyBeanGooglePlus";
import JellyBeanFiles from "@/components/JellyBeanFiles";
import JellyBeanMessaging from "@/components/JellyBeanMessaging";
import { DEFAULT_WIDGET_PLACEMENTS, isDownwardSwipe, isLauncherRemoveDrop, placeWidgetWithoutOverlap, removeWidgetPlacement } from "@/lib/launcher-layout";
import { invertPhotoPixels } from "@/lib/camera-effects";
import { sortLauncherApps } from "@/lib/launcher-app-sort";

type AppId = string;
const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
function isCurrentProjectDeployment(url?: string) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && parsed.hostname !== "kev-ai-device.vercel.app" && !parsed.hostname.endsWith(".kev-ai-device.vercel.app");
  } catch { return false; }
}
type AppInfo = { id: string; name: string; icon: string; color: string; panel: number; url?: string; iconUrl?: string; folder?: boolean };

const APPS: AppInfo[] = [
  { id: "about", name: "About", icon: "person", color: "#4c9bd6", panel: 0 },
  { id: "files", name: "File Manager", icon: "files", color: "#c1a15a", panel: 0 },
  { id: "certifications", name: "Certifications", icon: "certificate", color: "#d6a34d", panel: 3 },
  { id: "gallery", name: "Gallery", icon: "gallery", color: "#e8a34c", panel: 0 },
  { id: "projects", name: "Projects", icon: "projects", color: "#48a7a0", panel: 1 },
  { id: "camera", name: "Camera", icon: "camera", color: "#6d8290", panel: 1 },
  { id: "calendar", name: "Calendar", icon: "calendar", color: "#d65b4b", panel: 1 },
  { id: "clock", name: "Clock", icon: "clock", color: "#668fa9", panel: 2 },
  { id: "breach-defend", name: "Project shortcut", icon: "breach", color: "#d65b4b", panel: 1 },
  { id: "hermes-quizzer", name: "Project shortcut", icon: "quizzer", color: "#4b8cc7", panel: 1 },
  { id: "street-safety", name: "Project shortcut", icon: "safety", color: "#d49a3e", panel: 3 },
  { id: "experience", name: "Experience", icon: "briefcase", color: "#8a79c6", panel: 1 },
  { id: "education", name: "Education", icon: "school", color: "#b38a55", panel: 1 },
  { id: "skills", name: "Skills", icon: "skills", color: "#6a9b63", panel: 2 },
  { id: "terminal", name: "Termux", icon: "terminal", color: "#303b43", panel: 2 },
  { id: "github", name: "GitHub", icon: "github", color: "#555b66", panel: 2, url: undefined },
  { id: "googleplus", name: "Google+", icon: "googleplus", color: "#d34836", panel: 4 },
  { id: "contact", name: "Messaging", icon: "message", color: "#6eaa61", panel: 4 },
  { id: "settings", name: "Settings", icon: "settings", color: "#6a9b63", panel: 2 },
  { id: "chess", name: "Chess", icon: "folder", color: "#b59a70", panel: 3, folder: true },
  { id: "achievements", name: "Achievements", icon: "achievements", color: "#d6a34d", panel: 3 },
  { id: "journey", name: "Journey", icon: "journey", color: "#4c9bd6", panel: 3 },
  { id: "email", name: "Email", icon: "email", color: "#668fa9", panel: 4 },
  { id: "contactDetails", name: "Contact", icon: "person", color: "#4c9bd6", panel: 4 }
];

/* eslint-disable @next/next/no-img-element -- custom admin-provided icon URLs are intentionally unoptimized. */
function AppIcon({ app, size = "normal" }: { app: AppInfo; size?: "normal" | "large" }) {
  const assets: Record<string, string> = {
    files: "/jellybean/icons/file-manager.svg", certificate: "aosp-4.1.2/market.png", person: "aosp-4.1.2/contacts.png", camera: "aosp-4.1.2/camera.png", calendar: "aosp-4.1.2/calendar.png", gallery: "aosp-4.1.2/gallery.png", projects: "aosp-4.1.2/market.png", skills: "aosp-4.1.2/calculator.png",
    message: "aosp-4.1.2/messaging.png", settings: "aosp-4.1.2/settings.png", github: "brands/github.svg", terminal: "termux-new.png", magisk: "magisk.svg",
    clock: "aosp-4.1.2/clock.png", briefcase: "aosp-4.1.2/clock.png", school: "aosp-4.1.2/calendar.png", email: "aosp-4.1.2/email.png", achievements: "aosp-4.1.2/market.png", journey: "aosp-4.1.2/browser.png", googleplus: "google-plus-2012.svg"
  };
  const asset = app.iconUrl || assets[app.icon];
  if (app.folder) return <span className={`jb-app-icon jb-app-icon-${size} jb-icon-folder`} style={{ "--app-color": app.color } as CSSProperties}>
    <span className="jb-folder-preview"><Image src="/jellybean/icons/aosp-4.1.2/folder-ring.png" alt="" width={56} height={56} unoptimized/><span className="jb-folder-preview-items"><Image src="/jellybean/icons/brands/chessdotcom.svg" alt="" width={20} height={20} unoptimized/><Image src="/jellybean/icons/brands/lichess.svg" alt="" width={20} height={20} unoptimized/><Image src="/jellybean/icons/aosp-4.1.2/browser.png" alt="" width={20} height={20} unoptimized/></span></span>
  </span>;
  return <span className={`jb-app-icon jb-app-icon-${size} jb-icon-${app.icon}`} style={{ "--app-color": app.color } as CSSProperties}>
    {app.iconUrl ? <img src={app.iconUrl} alt="" width={size === "large" ? 56 : 48} height={size === "large" ? 56 : 48} draggable={false} /> : asset ? <Image src={asset.startsWith("http") || asset.startsWith("/") ? asset : `/jellybean/icons/${asset}`} alt="" width={size === "large" ? 56 : 48} height={size === "large" ? 56 : 48} unoptimized draggable={false} /> : <span aria-hidden="true">{app.name.slice(0, 1)}</span>}
  </span>;
}

function SystemStatusIcon({ kind }: { kind: "wifi" | "signal" | "battery" }) {
  return <svg className={`jb-system-status-icon jb-system-status-${kind}`} viewBox="0 0 24 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {kind === "wifi" ? <><path d="M2 5.5a15 15 0 0 1 20 0"/><path d="M5.5 9a10 10 0 0 1 13 0"/><path d="M9 12.5a5 5 0 0 1 6 0"/><circle cx="12" cy="16" r="1" fill="currentColor" stroke="none"/></> : kind === "signal" ? <><path d="M3 16V13 M8 16V10 M13 16V7 M18 16V3" strokeWidth="2.2"/></> : <><rect x="2" y="3" width="18" height="12" rx="2"/><path d="M22 7v4"/><path d="M5 6h10v6H5z" fill="currentColor" stroke="none"/></>}
  </svg>;
}

function SystemNavigationIcon({ kind }: { kind: "back" | "home" | "recent" }) {
  return <Image className="jb-system-nav-icon" src={"/jellybean/nav-"+kind+".png"} alt="" width={32} height={24} unoptimized draggable={false}/>;
}

export default function JellyBeanExperience({ site, initialApp = null, initialProject = null }: { site: SiteContent; initialApp?: AppId | null; initialProject?: string | null }) {
  useEffect(() => { clearAdminEntry(); document.documentElement.dataset.portfolioBooted="true"; }, []);
  const router = useRouter();
  const [panel, setPanel] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"apps" | "widgets">("apps");
  const [drawerPage, setDrawerPage] = useState(0);
  const [shade, setShade] = useState(false);
  const [notifications,setNotifications]=useState<PortfolioNotification[]>(site.notifications??[]);
  const [dismissed,setDismissed]=useState<string[]>([]);
  const [notificationNow,setNotificationNow]=useState(0);
  useEffect(()=>{const controller=new AbortController();const update=()=>{setNotificationNow(Date.now());void fetch("/api/v1/public/notifications",{signal:controller.signal,cache:"no-store",credentials:"omit"}).then(r=>r.ok?r.json():[]).then(setNotifications).catch(()=>{});};const timer=window.setTimeout(()=>{try{setDismissed(JSON.parse(sessionStorage.getItem("jb-dismissed-notifications")||"[]"));}catch{}if(!site.notifications)update();else setNotificationNow(Date.now());},0);const interval=window.setInterval(()=>setNotificationNow(Date.now()),60000);return()=>{controller.abort();clearTimeout(timer);clearInterval(interval);};},[site.notifications]);
  const currentNotifications=activeNotifications(notifications,dismissed,notificationNow);
  const notifiedRef=useRef<Set<string>|null>(null);
  const [audioArmed,setAudioArmed]=useState(false);
  useEffect(()=>{const arm=()=>setAudioArmed(true);window.addEventListener("pointerdown",arm,{once:true});window.addEventListener("keydown",arm,{once:true});return()=>{window.removeEventListener("pointerdown",arm);window.removeEventListener("keydown",arm)}},[]);
  useEffect(()=>{if(!audioArmed||!notificationNow)return;const ids=currentNotifications.map(n=>n.id);let fresh=false;
    try{const previous=new Set<string>(JSON.parse(sessionStorage.getItem("jb-notified")||"[]"));notifiedRef.current=previous;fresh=ids.some(id=>!previous.has(id));ids.forEach(id=>previous.add(id));sessionStorage.setItem("jb-notified",JSON.stringify([...previous].slice(-200)));}catch{const previous=notifiedRef.current??new Set<string>();fresh=ids.some(id=>!previous.has(id));ids.forEach(id=>previous.add(id));notifiedRef.current=previous;}
    if(fresh)void playJellyBeanTone("notification");
  },[audioArmed,notificationNow,currentNotifications]);
  function dismissNotifications(){const ids=[...new Set([...dismissed,...currentNotifications.map(n=>n.id)])];setDismissed(ids);try{sessionStorage.setItem("jb-dismissed-notifications",JSON.stringify(ids));}catch{}}

  const [recent, setRecent] = useState(false);
  const [cameraSettingsOpen, setCameraSettingsOpen] = useState(false);
  const [recentApps, setRecentApps] = useState<string[]>([]);
  const [launcherEditMode, setLauncherEditMode] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<{x:number;y:number}|null>(null);
  const [activeApp, setActiveApp] = useState<AppId | null>(initialApp);
  const [filePath,setFilePath]=useState<string[]>([]);
  const [selectedProject, setSelectedProject] = useState<string | null>(initialProject);
  const [viewingMedia,setViewingMedia]=useState<{url:string;content_type:string;caption?:string;original_filename:string;source_caption?:string}|null>(null);
  const [settingsPage, setSettingsPage] = useState<"main" | "about" | "wifi" | "sound">("main");
  const [buildTaps, setBuildTaps] = useState(0);
  const androidVersionTaps = useRef<number[]>([]);
  const [showJellyBeanEgg, setShowJellyBeanEgg] = useState(false);
  const [beanShower, setBeanShower] = useState(false);
  const [ownerElevated, setOwnerElevated] = useState(false);
  const [layoutReady, setLayoutReady] = useState(false);
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalLines, setTerminalLines] = useState<string[]>(["Welcome to Termux!", "This is a read-only portfolio environment. Type help to get started."]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const drawerTouchStart = useRef<{ x: number; y: number } | null>(null);
  const pointerStart = useRef<{ x: number; y: number; started: number; appId?: string; widgetId?: "search" | "clock" | "gallery"; panel: number; fromDrawer?: boolean; fromDrawerWidget?: boolean; fromDrawerPages?: boolean } | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressIconClick = useRef(false);
  const lastAutoPage = useRef(-1);
  const [homePlacements, setHomePlacements] = useState<Record<string, { panel: number; slot: number }>>(site.launcher.homeLayout?.icons ?? {});
  const [widgetPlacements, setWidgetPlacements] = useState<Record<string, { panel: number; row: number; column: number }>>(site.launcher.homeLayout?.widgets ?? {});
  const terminalOutputRef = useRef<HTMLDivElement>(null);
  const terminalInputRef = useRef<HTMLInputElement>(null);
  const clock = useClock();
  const dateLabel = useDateLabel();
  const [clockHours, clockMinutes] = clock.split(":").map(Number);
  const hourAngle = ((clockHours % 12) + clockMinutes / 60) * 30;
  const minuteAngle = clockMinutes * 6;
  const projects = site.projects;
  const copy=(key:CopyKey)=>portfolioCopy(site.launcher.portfolioCopy,key);
  const currentProject = projects.find((project) => project.slug === selectedProject) ?? null;
  const visibleApps = useMemo(() => {
    const hidden = Array.isArray(site.launcher.hiddenApps) ? site.launcher.hiddenApps : [];
    const builtIns = APPS.filter((item) => item.id === "googleplus" || !hidden.includes(item.id)).flatMap(item => {
      const projectSlug = item.id === "breach-defend" ? "breach-defend" : item.id === "hermes-quizzer" ? "hermes-the-quizzer" : item.id === "street-safety" ? "street-safety-device" : null;
      if (!projectSlug) return [item];
      const project = site.projects.find(candidate => candidate.slug === projectSlug);
      const destination = project?.liveUrl?.trim();
      if (!project || !destination) return [];
      try {
        const host = new URL(destination).hostname.toLowerCase();
        // This legacy Awarespan/Street Safety deployment is retired (404); never surface it.
        if (host === "kev-ai-device.vercel.app" || host.endsWith(".kev-ai-device.vercel.app")) return [];
      } catch { return []; }
      return [{ ...item, name: project.name, url: destination, iconUrl: `https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(destination)}` }];
    });
    const custom = (site.launcher.customApps ?? []).filter(item => item && item.id && item.name && item.url).map(item => ({ id: item.id, name: item.name, icon: "custom", color: "#5d8297", panel: 4, url: item.url, iconUrl: item.iconUrl || `https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(item.url)}` }));
    // AOSP Launcher2 sorts the complete all-apps model by the displayed application label.
    // appOrder is intentionally excluded: the drawer is always alphabetical.
    return sortLauncherApps([...builtIns, ...custom]
      .map(item => ({ ...item, name: site.launcher.appLabels[item.id] || item.name })));
  }, [site.projects, site.launcher.hiddenApps, site.launcher.appLabels, site.launcher.customApps]);
  const app = visibleApps.find((item) => item.id === activeApp) ?? APPS.find((item) => item.id === activeApp) ?? null;
  const panels = useMemo(() => [0, 1, 2, 3, 4], []);
  const homeAppsByPanel = useMemo(() => panels.map(index => visibleApps
    .filter(item => homePlacements[item.id]?.panel === index && homePlacements[item.id]?.panel !== -1)
    .sort((a, b) => (homePlacements[a.id]?.slot ?? visibleApps.filter(item => item.panel === index).indexOf(a)) - (homePlacements[b.id]?.slot ?? visibleApps.filter(item => item.panel === index).indexOf(b)))), [panels, visibleApps, homePlacements]);
  const widgetsByPanel = useMemo(() => panels.map(index => {
    const ids = (Object.keys(DEFAULT_WIDGET_PLACEMENTS) as Array<keyof typeof DEFAULT_WIDGET_PLACEMENTS>).filter(id => {
      const enabled = id === "search" ? site.launcher.showSearch : id === "clock" ? site.launcher.showClock : site.launcher.showGallery;
      return enabled && (widgetPlacements[id]?.panel ?? DEFAULT_WIDGET_PLACEMENTS[id].panel) === index;
    });
    return ids.map(id => ({ id, ...(widgetPlacements[id] ?? DEFAULT_WIDGET_PLACEMENTS[id]) }));
  }), [panels, widgetPlacements, site.launcher.showSearch, site.launcher.showClock, site.launcher.showGallery]);
  const drawerPageSize = Math.max(12, site.launcher.appColumns * 4);
  const drawerPages = useMemo(() => Array.from({ length: Math.max(1, Math.ceil(visibleApps.length / drawerPageSize)) }, (_, page) => visibleApps.slice(page * drawerPageSize, (page + 1) * drawerPageSize)), [visibleApps, drawerPageSize]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    async function initialiseLayout() {
      try {
        // Only browsers that previously verified owner access need a server session check.
        if(process.env.NEXT_PUBLIC_STATIC_FRONTEND==="1"||localStorage.getItem("jb-owner-session-hint")!=="1")throw Error("Guest layout");
        const response = await fetch(`${apiBase}/api/v1/admin/session`, { credentials: "include", cache: "no-store", headers: { Accept: "application/json" }, signal: controller.signal });
        if (response.ok) {
          const session = await response.json() as { authenticated?: boolean; stepUp?: boolean };
          if (active && session.authenticated && session.stepUp) {
            setOwnerElevated(true);
            setHomePlacements(site.launcher.homeLayout?.icons ?? {});
            setWidgetPlacements(site.launcher.homeLayout?.widgets ?? {});
            setLayoutReady(true);
            return;
          }
        }
      } catch { /* An unauthenticated visitor gets a private device layout. */ }
      if (!active) return;
      try {
        const saved = localStorage.getItem("jb-home-layout");
        const legacy = localStorage.getItem("jb-home-icon-layout");
        if (saved) {
          const parsed = JSON.parse(saved) as { icons?: Record<string, { panel: number; slot: number }>; widgets?: Record<string, { panel: number; row: number; column: number }> };
          setHomePlacements(parsed.icons ?? {}); setWidgetPlacements(parsed.widgets ?? {});
        } else if (legacy) setHomePlacements(JSON.parse(legacy) as Record<string, { panel: number; slot: number }>);
      } catch { /* Ignore malformed local launcher settings. */ }
      setLayoutReady(true);
    }
    void initialiseLayout().finally(() => { window.clearTimeout(timeout); });
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [site.launcher.homeLayout]);
  useEffect(() => { if (activeApp === "terminal") { window.scrollTo(0, 0); terminalInputRef.current?.focus({ preventScroll: true }); if (terminalOutputRef.current) terminalOutputRef.current.scrollTop = terminalOutputRef.current.scrollHeight; } }, [activeApp, terminalLines]);

  const goPanel = useCallback((next: number) => setPanel(Math.max(0, Math.min(4, next))), []);
  const closeOverlays = useCallback(() => { setViewingMedia(null); setShowJellyBeanEgg(false); setBeanShower(false); setCameraSettingsOpen(false); if (window.location.pathname !== "/") window.history.replaceState({ ...window.history.state, marker: "jb-phone-navigation" }, "", "/"); setActiveApp(null); setDrawer(false); setShade(false); setRecent(false); }, []);
  const navBack = useCallback(() => { playJellyBeanEffect("Effect_Tick");
    if (viewingMedia) setViewingMedia(null);
    else if (showJellyBeanEgg) { setShowJellyBeanEgg(false); setBeanShower(false); }
    else if (launcherEditMode) setLauncherEditMode(false);
    else if (shade) setShade(false);
    else if (drawer) setDrawer(false);
    else if (recent) setRecent(false);
    else if (activeApp === "camera" && cameraSettingsOpen) setCameraSettingsOpen(false);
    else if (activeApp === "settings" && settingsPage !== "main") setSettingsPage("main");
    else if (activeApp === "files" && filePath.length) setFilePath(path=>path.slice(0,-1));
    else if (activeApp && selectedProject) setSelectedProject(null);
    else if (activeApp) { if (window.location.pathname !== "/") window.history.replaceState({ ...window.history.state, marker: "jb-phone-navigation" }, "", "/"); setActiveApp(null); }
    else goPanel(0);
  }, [viewingMedia, showJellyBeanEgg, launcherEditMode, shade, drawer, recent, activeApp, selectedProject, filePath.length, settingsPage, cameraSettingsOpen, goPanel]);
  const navHome = useCallback(() => { playJellyBeanEffect("Effect_Tick"); if (window.location.pathname !== "/") window.history.replaceState({ ...window.history.state, marker: "jb-phone-navigation" }, "", "/"); closeOverlays(); setSelectedProject(null); setLauncherEditMode(false); goPanel(0); }, [closeOverlays, goPanel]);
  const navBackRef = useRef(navBack);
  useEffect(() => { navBackRef.current = navBack; }, [navBack]);
  const armBack = useCallback(()=>{
    if(window.history.state?.portfolioBackGuard)return;
    window.history.pushState({...window.history.state,portfolioBackGuard:true},"",window.location.href);
  },[]);
  useEffect(() => {
    const onPopState = () => {
      navBackRef.current();
      window.history.pushState({ ...window.history.state, portfolioBackGuard:true }, "", window.location.href);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const navRecent = useCallback(() => { if (recent) { setRecent(false); return; } setCameraSettingsOpen(false); if (window.location.pathname !== "/") window.history.replaceState({ ...window.history.state, marker: "jb-phone-navigation" }, "", "/"); setActiveApp(null); setDrawer(false); setShade(false); setRecent(true); }, [recent]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { if (launcherEditMode) setLauncherEditMode(false); else closeOverlays(); }
      if (!activeApp && !drawer && !shade && event.key === "ArrowLeft") goPanel(panel - 1);
      if (!activeApp && !drawer && !shade && event.key === "ArrowRight") goPanel(panel + 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeApp, drawer, shade, panel, closeOverlays, goPanel, launcherEditMode]);

  function open(appId: string) { playJellyBeanEffect("Effect_Tick"); if(appId==="email"){if(site.owner.email)window.location.href="mailto:"+site.owner.email;return;} setViewingMedia(null);setShowJellyBeanEgg(false);setBeanShower(false);setCameraSettingsOpen(false); if(appId==="files")setFilePath([]); if (appId === "googleplus" && window.location.pathname !== "/links") window.history.pushState({ ...window.history.state, marker: "jb-phone-navigation", app: "googleplus" }, "", "/links"); const external = visibleApps.find(item => item.id === appId && item.url); if (external?.url && appId !== "googleplus") { if (external.url.startsWith("/")) router.push(external.url); else window.location.assign(external.url); return; } setLauncherEditMode(false); setDrawer(false); setShade(false); setRecent(false); setSelectedProject(null); setRecentApps(items => [appId, ...items.filter(item => item !== appId)].slice(0, 5)); if (appId === "settings") setSettingsPage("main"); setActiveApp(appId); }
  function commitHomeLayout(icons: Record<string, { panel: number; slot: number }>, widgets: Record<string, { panel: number; row: number; column: number }>) {
    setHomePlacements(icons);
    setWidgetPlacements(widgets);
    if (!ownerElevated) {
      try { localStorage.setItem("jb-home-layout", JSON.stringify({ icons, widgets })); } catch { /* The in-memory placement remains active. */ }
      return;
    }
    void (async () => {
      try {
        const csrf = await fetch(`${apiBase}/api/v1/csrf`, { credentials: "include", cache: "no-store" });
        if (!csrf.ok) throw new Error(`Could not initialise a secure owner request (${csrf.status})`);
        const token = (await csrf.json() as { token: string }).token;
        const response = await fetch(`${apiBase}/api/v1/admin/site-configuration/launcher-layout`, {
          method: "PUT", credentials: "include", headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": token },
          body: JSON.stringify({ icons, widgets })
        });
        if (!response.ok) throw new Error(`Shared launcher sync failed (${response.status})`);
      } catch {
        try { localStorage.setItem("jb-home-layout", JSON.stringify({ icons, widgets })); } catch { /* Keep the in-memory layout even when storage is unavailable. */ }
      }
    })();
  }

  function addWidgetToCurrentPage(widgetId: "search" | "clock" | "gallery") {
    const defaultPosition = DEFAULT_WIDGET_PLACEMENTS[widgetId];
    const next = placeWidgetWithoutOverlap(widgetId, panel, defaultPosition.row, defaultPosition.column, widgetPlacements);
    commitHomeLayout(homePlacements, next);
    setDrawer(false);
    setPanel(panel);
  }

  function runCommand(event: React.FormEvent) {
    event.preventDefault(); const command = terminalInput.trim().toLowerCase(); if (!command) {setTerminalLines(lines=>[...lines,"~ $"]);setTerminalInput("");return;}
    const output: Record<string, string[]> = {
      help: ["Available commands:", "  help       Show this help", "  whoami     About the portfolio owner", "  projects   List public projects", "  skills     List technologies", "  experience List experience", "  education  List education", "  contact    Show public contact links", "  ls         List available sections", "  pwd        Show current directory", "  uname      Show this environment", "  date       Show local date and time", "  clear      Clear the screen"],
      ls: ["about  projects  experience  education  skills  contact"],
      pwd: ["/home/portfolio"],
      uname: ["PortfolioOS browser x86_64 (read-only)"],
      date: [new Date().toString()],
      whoami: [`${site.owner.name}`, site.owner.role, site.owner.location],
      projects: projects.map((p) => `• ${p.name} — ${p.slug}`),
      skills: site.skillGroups.flatMap((g) => [`${g.name}: ${g.skills.join(", ")}`]),
      experience: site.experience.map((e) => `${e.title} · ${e.organization} (${e.period})`),
      education: site.education.map((e) => `${e.qualification}, ${e.fieldOfStudy} · ${e.institution}`),
      contact: [`Email: ${site.owner.email}`, `GitHub: ${site.owner.github}`, `LinkedIn: ${site.owner.linkedin}`],
      clear: []
    };
    if (command === "clear") setTerminalLines([]);
    else setTerminalLines((lines) => [...lines, `~ $ ${command}`, ...(output[command] ?? [`command not found: ${command}`, "Type help for available commands."])]);
    setTerminalInput("");
  }

  return <main className="jb-world">
    <div className={`jb-device${site.launcher.showLabels ? "" : " jb-hide-labels"}${drawer ? " jb-drawer-open" : ""}`} aria-label="Micromax Canvas 2 A110 launcher" onContextMenu={(event) => { event.preventDefault(); const selection=window.getSelection()?.toString(); if(selection?.trim()) setSelectionMenu({x:Math.min(event.clientX,window.innerWidth-190),y:Math.max(8,event.clientY-54)}); }} onDragStart={(event) => event.preventDefault()} onClickCapture={(event) => { armBack(); if (suppressIconClick.current) { event.preventDefault(); event.stopPropagation(); suppressIconClick.current = false; } }} onPointerDown={(event) => {
      if (!layoutReady) return;
      const target = event.target as HTMLElement;
      if (target.closest(".jb-app-overlay,.jb-shade-overlay,.jb-recent-overlay")) return;
      const icon = target.closest<HTMLElement>("[data-home-app],[data-drawer-app]");
      const widget = target.closest<HTMLElement>("[data-home-widget],[data-drawer-widget]");
      if (target.closest(".jb-drawer-overlay") && !icon && !widget && !target.closest(".jb-drawer-pages")) return;
      if (target.closest("button,input,a") && !icon && !widget) return;
      pointerStart.current = { x: event.clientX, y: event.clientY, started: event.timeStamp, appId: icon?.dataset.homeApp ?? icon?.dataset.drawerApp, widgetId: (widget?.dataset.homeWidget ?? widget?.dataset.drawerWidget) as "search" | "clock" | "gallery" | undefined, panel: Number(icon?.dataset.homePanel ?? widget?.dataset.widgetPanel ?? panel), fromDrawer: Boolean(icon?.dataset.drawerApp), fromDrawerWidget: Boolean(widget?.dataset.drawerWidget), fromDrawerPages: Boolean(target.closest(".jb-drawer-pages")) };
      // Capture on the pressed control, not the outer device: capturing on the
      // parent retargets click events and makes app icons appear unresponsive.
      if (icon) icon.setPointerCapture(event.pointerId);
      else if (target.closest(".jb-drawer-pages")) event.currentTarget.setPointerCapture(event.pointerId);
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      if (icon || widget || target.closest(".jb-home-viewport")) { longPressTimer.current = setTimeout(() => { setLauncherEditMode(true); if (navigator.vibrate) navigator.vibrate(35); }, 500); }
    }} onPointerMove={(event) => { const start=pointerStart.current; if (!start) return; if((!start.appId && !start.widgetId) || (start.fromDrawer && !start.fromDrawerWidget) || event.timeStamp-start.started<450) return; const bounds=event.currentTarget.getBoundingClientRect(); const edge=36; if(event.clientX>bounds.right-edge && panel<4 && lastAutoPage.current!==panel){lastAutoPage.current=panel+1;setPanel(panel+1);} else if(event.clientX<bounds.left+edge && panel>0 && lastAutoPage.current!==panel){lastAutoPage.current=panel-1;setPanel(panel-1);} else if(event.clientX>bounds.left+edge && event.clientX<bounds.right-edge){lastAutoPage.current=-1;} }} onPointerCancel={() => { pointerStart.current = null; setLauncherEditMode(false); lastAutoPage.current=-1; if (longPressTimer.current) clearTimeout(longPressTimer.current); longPressTimer.current = null; }} onPointerUp={(event) => {
      const start = pointerStart.current; pointerStart.current = null; setLauncherEditMode(false);
      if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
      if (!start) return;
      if (!start.appId && !start.widgetId && event.timeStamp - start.started >= 500) { setLauncherEditMode(true); suppressIconClick.current = true; window.setTimeout(() => { suppressIconClick.current = false; }, 450); return; }
      const dx = event.clientX - start.x; const dy = event.clientY - start.y;
      const moved = Math.hypot(dx, dy);
      // A downward drawer gesture wins over a long-press/drag that began on an app icon.
      if (drawer && moved > 70 && isDownwardSwipe(start.x, start.y, event.clientX, event.clientY)) { setDrawer(false); return; }
      if (start.widgetId && event.timeStamp - start.started >= 450) {
        if (moved <= 18) { suppressIconClick.current = true; window.setTimeout(() => { suppressIconClick.current = false; }, 450); return; }
        const device = event.currentTarget.getBoundingClientRect();
        if (isLauncherRemoveDrop(event.clientY, device.top)) {
          const nextWidgets = removeWidgetPlacement(start.widgetId, widgetPlacements);
          commitHomeLayout(homePlacements, nextWidgets);
          setLauncherEditMode(false);
          suppressIconClick.current = true;
          window.setTimeout(() => { suppressIconClick.current = false; }, 450);
          return;
        }
        const destinationPanel = Math.max(0, Math.min(4, panel));
        const grid = event.currentTarget.querySelector<HTMLElement>(`[data-widget-grid="${destinationPanel}"]`);
        const bounds = grid?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
        const column = Math.max(0, Math.min(start.widgetId === "clock" ? 2 : 0, Math.floor((event.clientX - bounds.left) / (bounds.width / 4))));
        const styles = grid ? window.getComputedStyle(grid) : null;
        const rowHeight = Number.parseFloat(styles?.gridAutoRows ?? "72") || 72;
        const rowGap = Number.parseFloat(styles?.rowGap ?? "10") || 10;
        const row = Math.max(0, Math.min(8, Math.floor((event.clientY - bounds.top) / (rowHeight + rowGap))));
        const nextWidgets = placeWidgetWithoutOverlap(start.widgetId, destinationPanel, row, column, widgetPlacements);
        commitHomeLayout(homePlacements, nextWidgets);
        if (start.fromDrawerWidget) setDrawer(false);
        setPanel(destinationPanel);
        suppressIconClick.current = true;
        window.setTimeout(() => { suppressIconClick.current = false; }, 450);
        return;
      }
      if (start.appId && event.timeStamp - start.started >= 450) {
        const device = event.currentTarget.getBoundingClientRect();
        if (start.fromDrawer) {
          const destinationPanel = Math.max(0, Math.min(4, start.panel));
          const existing = homeAppsByPanel[destinationPanel].map(item => homePlacements[item.id]?.slot ?? homeAppsByPanel[destinationPanel].indexOf(item));
          const firstFree = Array.from({length:16},(_,index)=>index).find(index=>!existing.includes(index)) ?? existing.length;
          const row = Math.max(0, Math.min(3, Math.floor((event.clientY - device.top - 70) / 94)));
          const column = Math.max(0, Math.min(3, Math.floor((event.clientX - device.left) / device.width * 4)));
          const destinationSlot = moved > 18 ? row * 4 + column : firstFree;
          commitHomeLayout({ ...homePlacements, [start.appId]: { panel: destinationPanel, slot: destinationSlot } }, widgetPlacements);
          setPanel(destinationPanel); setDrawer(false); suppressIconClick.current = true;
          window.setTimeout(() => { suppressIconClick.current = false; }, 450);
          return;
        }
        if (moved <= 18) { suppressIconClick.current = true; window.setTimeout(() => { suppressIconClick.current = false; }, 450); return; }
        if (isLauncherRemoveDrop(event.clientY, device.top)) {
          commitHomeLayout({ ...homePlacements, [start.appId]: { panel: -1, slot: -1 } }, widgetPlacements);
          suppressIconClick.current = true; window.setTimeout(() => { suppressIconClick.current = false; }, 450); return;
        }
        const destinationPanel = panel !== start.panel ? panel : Math.max(0, Math.min(4, start.panel + (dx < -100 ? 1 : dx > 100 ? -1 : 0)));
        const row = Math.max(0, Math.min(3, Math.floor((event.clientY - device.top - 70) / 94)));
        const column = Math.max(0, Math.min(3, Math.floor((event.clientX - device.left) / device.width * 4)));
        const destinationSlot = row * 4 + column;
        const sourceSlot = homePlacements[start.appId]?.slot ?? visibleApps.filter(item => item.panel === start.panel).findIndex(item => item.id === start.appId);
        const next = { ...homePlacements, [start.appId]: { panel: destinationPanel, slot: destinationSlot } };
        const displaced = visibleApps.find(item => item.id !== start.appId && (homePlacements[item.id]?.panel ?? item.panel) === destinationPanel && (homePlacements[item.id]?.slot ?? visibleApps.filter(candidate => candidate.panel === destinationPanel).findIndex(candidate => candidate.id === item.id)) === destinationSlot);
        if (displaced) next[displaced.id] = { panel: start.panel, slot: Math.max(0, sourceSlot) };
        commitHomeLayout(next, widgetPlacements);
        setPanel(destinationPanel);
        suppressIconClick.current = true;
        window.setTimeout(() => { suppressIconClick.current = false; }, 450);
        return;
      }
      if (drawer && start.fromDrawerPages && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.15) { setDrawerPage(page => Math.max(0, Math.min(drawerPages.length - 1, page + (dx < 0 ? 1 : -1)))); return; }
      if (shade && dy < -70 && Math.abs(dy) > Math.abs(dx)) { setShade(false); return; }
      if (activeApp || drawer || recent || shade || launcherEditMode) return;
      const target = event.target as HTMLElement;
      if (!target.closest(".jb-home-viewport")) return;
      if (dy < -65 && Math.abs(dy) > Math.abs(dx) * 1.1) { setDrawer(true); setDrawerTab("apps"); setDrawerPage(0); }
      else if (dy > 65 && dy > Math.abs(dx) * 1.1) setShade(true);
      else if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.15) goPanel(panel + (dx < 0 ? 1 : -1));
    }}>


      {selectionMenu && <div className="jb-android-selection-menu" style={{left:selectionMenu.x,top:selectionMenu.y}}><button onClick={()=>{void navigator.clipboard.writeText(window.getSelection()?.toString()??"");setSelectionMenu(null);}}>Copy</button><button onClick={()=>{const range=document.createRange();range.selectNodeContents(document.querySelector(".jb-app-content")??document.body);window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(range);setSelectionMenu(null);}}>Select all</button><button onClick={()=>setSelectionMenu(null)}>⋮</button></div>}
      {launcherEditMode && <div className="jb-a110-remove-zone" aria-hidden="true"><span>Remove</span></div>}
      <JellyBeanAlarmRuntime/>
      {site.launcher.showStatusBar !== false && <div className="jb-status-bar" onClick={() => setShade(true)} role="button" tabIndex={0} aria-label="Open notifications and quick settings">{currentNotifications.length>0&&<span className="jb-broadcast-icon" aria-label={currentNotifications.length+" notifications"}>✉</span>}
        <div className="jb-status-left" aria-hidden="true" />
        <div className="jb-status-right"><SystemStatusIcon kind="wifi" /><SystemStatusIcon kind="signal" /><SystemStatusIcon kind="battery" /><span className="jb-status-time">{clock}</span></div>
      </div>}

      <div className={`jb-wallpaper${site.launcher.wallpaper === "android-default" ? " jb-wallpaper-static" : site.launcher.wallpaper === "custom" ? " jb-wallpaper-custom" : ""}`} style={site.launcher.wallpaper === "custom" && site.launcher.wallpaperImageUrl ? { backgroundImage: `url("${site.launcher.wallpaperImageUrl}")` } : undefined}></div>
      <div className="jb-home-viewport">
        <div className="jb-panels" style={{ transform: `translateX(-${panel * 100}%)` }}>
          {panels.map((index) => <section className="jb-panel" key={index} aria-label={`Home screen ${index + 1}`}>
            {index === 0 && <section className="jb-welcome-widget" id="about" onPointerDown={event=>event.stopPropagation()} onPointerUp={event=>event.stopPropagation()}>
              <p className="jb-welcome-kicker">{copy("welcome")}</p>
              <h1>{site.owner.name || "Personal portfolio"}</h1>
              <p className="jb-welcome-role">{site.owner.headline || copy("welcomeFallback")}</p>
              {!site.owner.name && <p className="jb-welcome-hint" role="status">The portfolio content is temporarily unavailable. <button type="button" className="jb-welcome-retry" onClick={()=>router.refresh()}>Retry</button></p>}
              <nav aria-label="Explore portfolio" className="jb-welcome-actions">
                <Link prefetch={false} href="/projects" onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open("projects");}}}>{copy("projectsLink")}</Link>
                <Link prefetch={false} href="/about" onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open("about");}}}>{copy("aboutLink")}</Link>
                <Link prefetch={false} href="/experience" onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open("experience");}}}>{copy("experienceLink")}</Link>
              </nav>
              <p className="jb-welcome-hint">{copy("welcomeHint")}</p><div className="jb-welcome-bottom"><button type="button" onClick={()=>{setDrawerTab("apps");setDrawerPage(0);setDrawer(true);}}>{copy("exploreApps")}</button></div>
            </section>}
            <div className="jb-home-widget-grid" data-widget-grid={index}>
              {widgetsByPanel[index].map(widget => <div key={widget.id} data-home-widget={widget.id} data-widget-panel={index} role="button" tabIndex={0} aria-label={`Move ${widget.id} home screen widget`} className={`jb-home-widget jb-home-widget-${widget.id}`} onPointerDown={(event) => { event.stopPropagation(); if ((event.target as HTMLElement).closest("button,a")) return; pointerStart.current = { x: event.clientX, y: event.clientY, started: event.timeStamp, widgetId: widget.id, panel: index }; event.currentTarget.setPointerCapture(event.pointerId); if (longPressTimer.current) clearTimeout(longPressTimer.current); longPressTimer.current = setTimeout(() => { setLauncherEditMode(true); if (navigator.vibrate) navigator.vibrate(35); }, 500); }} onPointerUp={(event) => { const start = pointerStart.current; if (!start || start.widgetId !== widget.id || event.timeStamp - start.started < 450) return; const device = event.currentTarget.closest(".jb-device"); if (!device || Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 18 || !isLauncherRemoveDrop(event.clientY, device.getBoundingClientRect().top)) return; event.stopPropagation(); pointerStart.current = null; if (longPressTimer.current) clearTimeout(longPressTimer.current); longPressTimer.current = null; setLauncherEditMode(false); commitHomeLayout(homePlacements, removeWidgetPlacement(widget.id, widgetPlacements)); suppressIconClick.current = true; window.setTimeout(() => { suppressIconClick.current = false; }, 450); }} style={{ gridColumn: `${widget.column + 1} / span ${widget.id === "clock" ? 2 : 4}`, gridRow: `${widget.row + 1} / span ${widget.id === "search" ? 1 : 2}` }}>
                {widget.id === "search" && <div className="jb-search-widget" role="img" aria-label="Google Search"><Image src="/jellybean/search-widget.png" alt="" width={680} height={61} unoptimized /></div>}
                {widget.id === "clock" && <div className="jb-clock-widget" aria-label={`Analog clock showing ${clock}`}><div className="jb-analog-clock"><Image src="/jellybean/clock/dial.png" alt="" fill sizes="180px" unoptimized/><Image className="jb-clock-hand jb-clock-hour-hand" src="/jellybean/clock/hour.png" alt="" fill sizes="180px" style={{ transform: `rotate(${hourAngle}deg)` }} unoptimized/><Image className="jb-clock-hand jb-clock-minute-hand" src="/jellybean/clock/minute.png" alt="" fill sizes="180px" style={{ transform: `rotate(${minuteAngle}deg)` }} unoptimized/></div></div>}
                {widget.id === "gallery" && <div className="jb-gallery-widget"><div className="jb-widget-heading"><span>{site.gallery.length ? "GALLERY" : "SELECTED WORK"}</span><button type="button" onClick={() => open(site.gallery.length ? "gallery" : "projects")}>OPEN</button></div><div className="jb-gallery-strip">{!site.gallery.length && projects.slice(0,3).map(project=><button key={project.slug} onClick={()=>{open("projects");setSelectedProject(project.slug);}}><span className="jb-gallery-thumb"><Image src="/jellybean/icons/aosp-4.1.2/market.png" alt="" width={36} height={36} unoptimized/></span><span>{project.name}</span></button>)}{site.gallery.slice(0, 5).map(media => <button key={media.id} onClick={() => {open("gallery");setViewingMedia(media);}} aria-label={`Open ${media.caption || media.source_caption || media.source_title || media.original_filename}`}><span className="jb-gallery-thumb">{media.content_type.startsWith("video/") ? <span className="jb-video-thumb">▶</span> : <Image src={media.url} alt="" width={120} height={72} unoptimized/>}</span><span>{media.caption || media.source_caption || media.source_title || media.original_filename}</span></button>)}</div></div>}
              </div>)}
            </div>
            <div className="jb-home-app-grid" aria-label={`Home screen ${index + 1} app shortcuts`}>
              {homeAppsByPanel[index].map((item) => <button key={item.id} data-home-app={item.id} data-home-panel={index} type="button" onClick={() => open(item.id)}><AppIcon app={item}/><span>{item.name}</span></button>)}
            </div>
          </section>)}
        </div>
      </div>

      {site.launcher.showPageIndicator !== false && <div className="jb-page-indicator" aria-label="Home screen pages">{panels.map((p) => <button key={p} className={panel === p ? "active" : ""} onClick={() => goPanel(p)} aria-label={`Go to home screen ${p + 1}`} />)}</div>}
      {site.launcher.showDock !== false && <div className="jb-dock">
        <button onClick={() => open("contactDetails")} aria-label="Phone"><Image src="/jellybean/icons/aosp-4.1.2/phone.png" alt="" width={48} height={48} unoptimized /></button>
        <button onClick={() => open("about")} aria-label="People"><Image src="/jellybean/icons/aosp-4.1.2/contacts.png" alt="" width={48} height={48} unoptimized /></button>
        <button className="jb-app-drawer-button" onClick={() => { setDrawerPage(0); setDrawer(value => !value); }} aria-label={drawer ? "Close app drawer" : "Open app drawer"}><Image src="/jellybean/icons/aosp-4.1.2/all-apps.png" alt="" width={48} height={48} unoptimized /></button>
        <button onClick={() => open("contact")} aria-label="Messaging"><Image src="/jellybean/icons/aosp-4.1.2/messaging.png" alt="" width={48} height={48} unoptimized /></button>
        <button onClick={() => open("camera")} aria-label="Camera"><Image src="/jellybean/icons/aosp-4.1.2/camera.png" alt="" width={48} height={48} unoptimized /></button>
      </div>}
      {site.launcher.showNavigationBar !== false && <div className="jb-navigation-bar"><div className="jb-tablet-nav"><button onClick={navBack} aria-label="Back"><SystemNavigationIcon kind="back" /></button><button onClick={navHome} aria-label="Home"><SystemNavigationIcon kind="home" /></button><button onClick={navRecent} aria-label="Recent apps" aria-expanded={recent}><SystemNavigationIcon kind="recent" /></button></div><button className="jb-tablet-status" onClick={() => setShade(true)} aria-label="Open notifications"><SystemStatusIcon kind="wifi" /><SystemStatusIcon kind="battery" /><span>{clock}</span><span className="jb-tablet-notification-mark">●</span></button></div>}

      {drawer && <div className="jb-overlay jb-drawer-overlay"><div className="jb-drawer" onTouchStart={(event) => { const touch = event.touches[0]; drawerTouchStart.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={(event) => { const start = drawerTouchStart.current; drawerTouchStart.current = null; if (!start) return; const touch = event.changedTouches[0]; if (isDownwardSwipe(start.x, start.y, touch.clientX, touch.clientY)) setDrawer(false); }}><div className="jb-drawer-tabs"><button className={drawerTab === "apps" ? "selected" : ""} onClick={() => { setDrawerTab("apps"); setDrawerPage(0); }}>APPS</button><button className={drawerTab === "widgets" ? "selected" : ""} onClick={() => setDrawerTab("widgets")}>WIDGETS</button><button className="jb-drawer-close" onClick={() => setDrawer(false)} aria-label="Close app drawer">×</button></div>{drawerTab === "apps" ? <><div className="jb-drawer-pages" aria-label={`App drawer page ${drawerPage + 1} of ${drawerPages.length}`}><div className="jb-drawer-page-track" style={{ transform: `translateX(-${drawerPage * 100}%)` }}>{drawerPages.map((pageApps, pageIndex) => <div className="jb-drawer-page" key={pageIndex} style={{ gridTemplateColumns: `repeat(${site.launcher.appColumns}, minmax(0, 1fr))` }}>{pageApps.map((a) => <button key={a.id} data-drawer-app={a.id} onClick={() => open(a.id)}><AppIcon app={a} size="large" /><span className="jb-drawer-app-label">{a.name}</span></button>)}</div>)}</div></div>{drawerPages.length > 1 && <div className="jb-drawer-page-indicators">{drawerPages.map((_, index) => <button key={index} className={drawerPage === index ? "active" : ""} onClick={() => setDrawerPage(index)} aria-label={`App drawer page ${index + 1}`} />)}</div>}</> : <div className="jb-widget-picker">
        {site.launcher.showClock&&<button data-drawer-widget="clock" onClick={()=>addWidgetToCurrentPage("clock")}><span className="jb-widget-preview-clock"><span className="jb-analog-clock"><Image src="/jellybean/clock/dial.png" alt="" fill sizes="90px" unoptimized/><Image className="jb-clock-hand" src="/jellybean/clock/hour.png" alt="" fill sizes="90px" unoptimized/><Image className="jb-clock-hand" src="/jellybean/clock/minute.png" alt="" fill sizes="90px" unoptimized/></span></span><b>Analog clock</b><small>2 × 2 · tap to add, long-press to drag</small></button>}
        {site.launcher.showSearch&&<button data-drawer-widget="search" onClick={()=>addWidgetToCurrentPage("search")}><span className="jb-widget-preview-search"><Image src="/jellybean/search-widget.png" alt="" width={220} height={20} unoptimized/></span><b>Google Search</b><small>4 × 1 · tap to add, long-press to drag</small></button>}
        {site.launcher.showGallery&&<button data-drawer-widget="gallery" onClick={()=>addWidgetToCurrentPage("gallery")}><span className="jb-widget-preview-gallery">{projects.slice(0,3).map(project=><ProjectArtwork key={project.slug} project={project}/>)}</span><b>Gallery</b><small>4 × 2 · tap to add, long-press to drag</small></button>}
      </div>}</div></div>}

      {shade && <div className="jb-overlay jb-shade-overlay" onClick={() => setShade(false)}><div className="jb-notification-shade" onClick={(e) => e.stopPropagation()} onTouchStart={(e) => { const t=e.touches[0]; touchStart.current={x:t.clientX,y:t.clientY}; }} onTouchEnd={(e) => { if (!touchStart.current) return; const t=e.changedTouches[0]; if (touchStart.current.y-t.clientY>65) setShade(false); touchStart.current=null; }}><div className="jb-shade-head"><div><b>{clock}</b><span>{dateLabel}</span></div><div className="jb-shade-controls"><Image className="jb-shade-rotation" src="/jellybean/ic_notify_rotation_off_normal.png" alt="Rotation lock" width={36} height={36} unoptimized /><button type="button" className="jb-shade-settings-button" onClick={() => { setShade(false); setSettingsPage("main"); setActiveApp("settings"); }} aria-label="Open Settings"><Image src="/jellybean/icons/aosp-4.1.2/settings.png" alt="" width={36} height={36} unoptimized /></button><button className="jb-clear-notifications" onClick={dismissNotifications} aria-label="Dismiss all notifications"><Image className="jb-shade-clear" src="/jellybean/ic_notify_clear_normal.png" alt="" width={36} height={36} unoptimized /></button></div></div>{currentNotifications.length?<div className="jb-broadcast-list">{currentNotifications.map(n=><button key={n.id} onClick={()=>{if(!validNotificationTarget(n.target))return;setShade(false);if(n.target.startsWith("app:"))open(n.target.slice(4));else window.open(n.target,"_blank","noopener,noreferrer");}}><Image src="/jellybean/icons/aosp-4.1.2/market.png" alt="" width={32} height={32} unoptimized/><span><b>{n.title}</b><small>{n.body}</small></span></button>)}</div>:<div className="jb-notification-empty"><span className="jb-notification-symbol"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 34h28l-4-5V18a10 10 0 0 0-20 0v11z" fill="none" stroke="currentColor" strokeWidth="2.4"/><path d="M19 38q5 6 10 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/></svg></span><b>No notifications</b></div>}</div></div>}

      {recent && <div className="jb-overlay jb-recent-overlay" onClick={event=>{if(!(event.target as Element).closest(".jb-recent-stack > button"))setRecent(false);}}><div className="jb-recent-stack">{recentApps.length ? recentApps.map(id=>{const item=visibleApps.find(candidate=>candidate.id===id) ?? APPS.find(candidate=>candidate.id===id);return item?<button key={id} onClick={()=>open(id)}><AppIcon app={item} size="large"/><b>{item.name}</b></button>:null;}) : <p>No recent apps</p>}<button onClick={navHome}><span className="jb-recent-home">○</span><b>Home</b></button></div></div>}
      {app && <div className="jb-overlay jb-app-overlay"><div className="jb-app-window"><header className="jb-app-actionbar"><button className="jb-action-up" onClick={navBack} aria-label="Navigate up"><span aria-hidden="true" className="jb-holo-up"/><AppIcon app={app}/></button><div><b>{currentProject?.name ?? (activeApp==="settings"&&settingsPage!=="main"?(settingsPage==="wifi"?"Wi-Fi":settingsPage==="sound"?"Sound":"About phone"):app.name)}</b></div></header><div className="jb-app-content">
        {activeApp === "about" && <><div className="jb-about-hero"><div className="jb-about-avatar">{site.owner.photoUrl?<Image src={site.owner.photoUrl} alt={site.owner.name} width={112} height={112} unoptimized/>:site.owner.monogram}</div><h2>{site.owner.name}</h2><p>{site.owner.role}</p></div>{site.owner.intro && <><h3>{copy("story")}</h3><p>{site.owner.intro}</p></>}{site.owner.location && <div className="jb-info-row"><span>{copy("location")}</span><b>{site.owner.location}</b></div>}{site.owner.github && <div className="jb-info-row"><span>{copy("github")}</span><a href={site.owner.github} target="_blank" rel="noreferrer">Open profile ↗</a></div>}</>}
        {activeApp === "camera" && <LocalCamera settingsOpen={cameraSettingsOpen} setSettingsOpen={setCameraSettingsOpen} />}
        {activeApp === "calendar" && <LocalCalendar birthdayMonthDay={copy("birthdayMonthDay")} birthdayTitle={copy("birthdayTitle")} birthdayDetail={copy("birthdayDetail")} customEvents={site.launcher.calendarEvents??[]} />}
        {activeApp === "files" && <JellyBeanFiles path={filePath} onPath={setFilePath} initialFiles={site.files} onOpen={(file:PublicFile)=>setViewingMedia(file)}/> }
        {activeApp === "certifications" && <><h3>{copy("certifications")}</h3>{site.achievements.filter(a=>/certif|credential/i.test(a.label)).map((a,i)=><article className="jb-list-card" key={i}><b>{a.title}</b><small>{a.issuer || a.label}{a.issuedLabel ? " · " + a.issuedLabel : ""}</small><p>{a.detail}</p>{a.credentialUrl&&<a href={a.credentialUrl} target="_blank" rel="noreferrer">Show credential ↗</a>}</article>)}</>}
        {activeApp === "gallery" && <><h3>{copy("gallery")}</h3>{site.gallery.length ? <div className="jb-media-gallery">{site.gallery.map((media) => <article className="jb-media-card" key={media.id}>{media.content_type.startsWith("video/") ? <video src={media.url} controls playsInline preload="metadata" /> : <button className="jb-gallery-photo" type="button" aria-label={"View "+media.original_filename} onClick={()=>setViewingMedia(media)}><Image src={media.url} alt={media.alt_text || media.original_filename} width={640} height={420} unoptimized /></button> }<div><b>{media.caption || media.source_caption || media.alt_text || media.source_title || media.original_filename}</b>{media.source_title && <small>{media.source_title}</small>}{media.uploaded_at && <small>{new Date(media.uploaded_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small>}</div></article>)}</div> : <div className="jb-gallery-empty"><span>▧</span><b>No media found</b><small>No items in this album.</small></div>}</>}
        {viewingMedia&&<section className="jb-media-viewer" aria-label="Media viewer"><header><button onClick={()=>setViewingMedia(null)} aria-label="Close media viewer">‹</button><span>{viewingMedia.original_filename}</span><a href={viewingMedia.url} download target="_blank" rel="noreferrer">Open file ↗</a></header><div className="jb-viewer-body">{viewingMedia.content_type.startsWith("image/")?<Image src={viewingMedia.url} alt={viewingMedia.original_filename} width={1200} height={1200} unoptimized/>:viewingMedia.content_type.startsWith("video/")?<video src={viewingMedia.url} controls playsInline/>:<div className="jb-document-preview"><p>{viewingMedia.original_filename}</p><a href={viewingMedia.url} target="_blank" rel="noreferrer">Open PDF</a></div>}</div>{(viewingMedia.caption||viewingMedia.source_caption)&&<footer>{viewingMedia.caption||viewingMedia.source_caption}</footer>}</section>}
        {activeApp === "projects" && (currentProject ? <><button className="jb-back-link" onClick={() => setSelectedProject(null)}>‹ ALL PROJECTS</button>{currentProject.media.length>0 && <div className="jb-project-detail-art"><ProjectArtwork project={currentProject} /></div>}<h3>{currentProject.category}</h3><h2 className="jb-project-detail-title">{currentProject.name}</h2>{(currentProject.description || currentProject.summary) && <p style={{whiteSpace:"pre-wrap"}}>{currentProject.description || currentProject.summary}</p>}{currentProject.association && <p>{currentProject.association}</p>}{currentProject.contributors && <p>Contributors: {currentProject.contributors}</p>}<div className="jb-chip-row">{currentProject.stack.map((s) => <span key={s}>{s}</span>)}</div><div className="jb-info-row"><span>PERIOD</span><b>{currentProject.period || "—"}</b></div><Link className="jb-project-action" href={"/projects/"+currentProject.slug}>READ PROJECT PAGE ›</Link>{isCurrentProjectDeployment(currentProject.liveUrl) && <a className="jb-project-action" href={currentProject.liveUrl} target="_blank" rel="noreferrer">LIVE PROJECT ↗</a>}</> : <><h3>{copy("projects")}</h3>{projects.length ? projects.map((p) => <Link prefetch={false} href={"/projects/"+p.slug} className="jb-list-card jb-project-list-button" key={p.slug} onClick={e=>{e.preventDefault();setSelectedProject(p.slug);}}><span className="jb-project-favicon"><Image src="/jellybean/icons/aosp-4.1.2/market.png" alt="" width={32} height={32} unoptimized /></span><span className="jb-project-copy"><b>{p.name}</b><small>{p.category} · {p.period}</small><p>{p.summary}</p><span>VIEW PROJECT ›</span></span></Link>) : <p className="jb-project-empty">No public projects are available right now.</p>}</>)}
        {activeApp === "experience" && <><h3>{copy("experience")}</h3>{site.experience.map((e, i) => <article className="jb-list-card" key={`${e.title}-${i}`}><b>{e.title}</b><small>{e.organization} · {e.period}</small>{e.label!=="EXPERIENCE" && <small>{e.label}</small>}{e.location && <small>{e.location}</small>}{e.description && <p>{e.description}</p>}{e.skills?.length ? <small>Skills: {e.skills.join(", ")}</small> : null}</article>)}</>}
        {activeApp === "education" && <><h3>{copy("education")}</h3>{site.education.map((e, i) => <article className="jb-list-card" key={`${e.institution}-${i}`}><b>{e.qualification}</b><small>{e.fieldOfStudy} · {e.institution}</small><p>{e.period}{e.grade ? " · Grade: " + e.grade : ""}{e.description ? "\n" + e.description : ""}</p></article>)}</>}
        {activeApp === "skills" && <><h3>{copy("skills")}</h3>{site.skillGroups.map((g) => <section className="jb-skill-section" key={g.name}><b>{g.name}</b><div className="jb-chip-row">{g.skills.map((s) => <span key={s}>{s}</span>)}</div></section>)}</>}
        {activeApp === "terminal" && <div className="jb-terminal"><div className="jb-terminal-top"><span className="jb-termux-menu">☰</span><b>~</b><span className="jb-termux-session">bash</span><span className="jb-termux-new">＋</span></div><div className="jb-terminal-output" ref={terminalOutputRef} onClick={event=>{if(!window.getSelection()?.toString()&&!(event.target as Element).closest("input"))terminalInputRef.current?.focus({preventScroll:true});}}><div aria-live="polite">{terminalLines.map((line, i) => <p key={`${i}-${line}`}>{line}</p>)}</div><form className="jb-termux-prompt" onSubmit={runCommand}><label htmlFor="jb-termux-command">~ $</label><input id="jb-termux-command" ref={terminalInputRef} value={terminalInput} onChange={(e) => setTerminalInput(e.target.value)} aria-label="Termux command" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" /></form></div></div>}
        {activeApp === "contact" && <JellyBeanMessaging ownerName={site.owner.name} />}
        {activeApp === "achievements" && <><h3>{copy("achievements")}</h3>{site.achievements.map((item, index) => <article className="jb-list-card" key={`${item.title}-${index}`}><b>{item.title}</b><small>{item.label}{item.awardedOn ? ` · ${item.awardedOn}` : ""}</small><p>{item.detail}</p></article>)}</>}
        {activeApp === "journey" && <>{site.owner.intro && <><h3>{copy("story")}</h3><p>{site.owner.intro}</p></>}{site.experience.map((item,index)=><article className="jb-list-card" key={`${item.title}-${index}`}><b>{item.title}</b><small>{item.organization} · {item.period}</small><p>{item.description}</p></article>)}</>}

        {activeApp === "contactDetails" && <><h3>{copy("contact")}</h3>{[["EMAIL",site.owner.email,`mailto:${site.owner.email}`],["GITHUB",site.owner.github,site.owner.github],["LINKEDIN",site.owner.linkedin,site.owner.linkedin]].filter(item=>item[1]).map(([label,value,url])=><div className="jb-info-row" key={label}><span>{label}</span><a href={url} target={url.startsWith("mailto:")?undefined:"_blank"} rel="noreferrer">{value} ↗</a></div>)}</>}
        {activeApp === "clock" && <JellyBeanClock/>}
        {activeApp === "settings" && <div className="jb-settings-screen">{settingsPage === "main" ? <><h3>Settings</h3>{["Wireless & networks","Device","Personal","System"].map((group)=><section key={group}><b>{group}</b>{(group === "System" ? ["Date & time","Accessibility","About phone"] : group === "Device" ? ["Sound","Display","Storage","Battery","Apps"] : group === "Personal" ? ["Location access","Security","Language & input"] : ["Wi-Fi","Bluetooth","Data usage"]).map(item=><button key={item} onClick={()=>{if(item==="About phone")setSettingsPage("about");else if(item==="Wi-Fi")setSettingsPage("wifi");else if(item==="Sound")setSettingsPage("sound");}}><span>{item}</span><i>›</i></button>)}</section>)}</> : settingsPage==="wifi"?<JellyBeanWifi/> : settingsPage==="sound"?<JellyBeanSound/> : <div className="jb-about-phone"><div className="jb-settings-row"><span>Status<small>Battery, network and other information</small></span></div><div className="jb-settings-row"><span>Legal information</span></div><div className="jb-settings-row"><span>Model number<small>Micromax A110</small></span></div><button className="jb-settings-row jb-android-version" onClick={()=>{const t=performance.now();androidVersionTaps.current=[...androidVersionTaps.current.filter(x=>t-x<=500),t];if(androidVersionTaps.current.length>=3){androidVersionTaps.current=[];setShowJellyBeanEgg(true);setBeanShower(false);}}}><span>Android version<small>4.1.1</small></span></button><div className="jb-settings-row"><span>Baseband version<small>Unknown</small></span></div><div className="jb-settings-row"><span>Kernel version<small>3.0.13 · Android 4.1</small></span></div><button className="jb-build-number" onClick={()=>{const next=buildTaps+1;setBuildTaps(next);if(next>=7){setBuildTaps(0);if(process.env.NEXT_PUBLIC_STATIC_FRONTEND==="1"){window.location.assign((process.env.NEXT_PUBLIC_ADMIN_ORIGIN||"https://api.bchbenjamin.in")+"/developer-entry");}else{grantAdminEntry();router.push("/admin");}}}}><span>Build number<small>JZO54K</small></span></button></div>}</div>}
        {showJellyBeanEgg && <JellyBeanEgg game={beanShower} onGame={()=>setBeanShower(true)}/>}
        {activeApp === "chess" && <><h3>{copy("chess")}</h3><p>{copy("chessDescription")}</p><div className="jb-chess-folder"><a href={site.launcher.chessComProfileUrl} target="_blank" rel="noreferrer"><Image src="/jellybean/icons/brands/chessdotcom.svg" alt="" width={64} height={64} unoptimized draggable={false}/><span>Chess.com profile</span></a><a href={site.launcher.lichessProfileUrl} target="_blank" rel="noreferrer"><Image src="/jellybean/icons/brands/lichess.svg" alt="" width={64} height={64} unoptimized draggable={false}/><span>Lichess profile</span></a></div></>}
        {activeApp === "github" && <><h3>{copy("github")}</h3>{site.owner.github ? <><p>{copy("githubDescription")}</p><a className="jb-project-action" href={site.owner.github} target="_blank" rel="noreferrer">{copy("githubAction")}</a></> : <p>No public GitHub profile is configured.</p>}</>}
        {activeApp === "googleplus" && <JellyBeanGooglePlus site={site} onHome={navHome} /> }
      </div></div></div>}
    </div>
  </main>;
}

function CameraIcon({name}:{name:string}){return <Image src={"/jellybean/camera/"+name+".png"} alt="" width={64} height={64} unoptimized draggable={false}/>;}

function LocalCamera({settingsOpen,setSettingsOpen}:{settingsOpen:boolean;setSettingsOpen:React.Dispatch<React.SetStateAction<boolean>>}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const touchStart = useRef<{x:number;y:number}|null>(null);
  const [streaming, setStreaming] = useState(false);
  const [recording, setRecording] = useState(false);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [error, setError] = useState("");
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [zoom, setZoom] = useState(1);
  const [negative,setNegative]=useState(false);
  const [flash, setFlash] = useState<"off"|"auto"|"on">("auto");
  const [lastCapture, setLastCapture] = useState<{url:string;kind:"photo"|"video"}|null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [focus, setFocus] = useState<{x:number;y:number}|null>(null);
  const stopCamera = useCallback(() => { streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; setStreaming(false); }, []);
  async function startCamera(nextFacing = facing, withAudio = mode === "video") {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) { setError("Camera access requires HTTPS and browser camera support."); return; }
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: nextFacing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: withAudio });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setStreaming(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Camera permission was denied."); }
  }
  useEffect(() => {
    const request = window.setTimeout(() => { void startCamera(); }, 0);
    return () => { window.clearTimeout(request); if (recorderRef.current?.state === "recording") recorderRef.current.stop(); streamRef.current?.getTracks().forEach(track => track.stop()); };
    // The camera is intentionally requested once when the app opens, as a native camera app does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function download(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function rememberCapture(blob: Blob, kind: "photo"|"video") {
    const url = URL.createObjectURL(blob);
    setLastCapture(previous => { if (previous) URL.revokeObjectURL(previous.url); return {url,kind}; });
    setReviewing(false);
  }
  function takePhoto() { playJellyBeanEffect("camera_click");
    const video = videoRef.current; if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext("2d"); if (!context) return;
    const cropWidth=video.videoWidth/zoom,cropHeight=video.videoHeight/zoom;
    context.drawImage(video,(video.videoWidth-cropWidth)/2,(video.videoHeight-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
    if(negative){const pixels=context.getImageData(0,0,canvas.width,canvas.height);invertPhotoPixels(pixels.data);context.putImageData(pixels,0,0);}
    canvas.toBlob(blob => { if (blob) { rememberCapture(blob,"photo"); download(blob, `IMG_${Date.now()}.jpg`); } }, "image/jpeg", .95);
  }
  function startRecording() {
    if (!streamRef.current || typeof MediaRecorder === "undefined") { setError("Video recording is not supported by this browser."); return; }
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
    try {
      chunksRef.current = []; const recorder = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined); recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" }); if (blob.size) { rememberCapture(blob,"video"); download(blob, `VID_${Date.now()}.webm`); } setRecording(false); };
      recorder.start(250); setRecording(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start video recording."); }
  }
  function shutter() { if (!streaming) { void startCamera(); return; } if (mode === "photo") takePhoto(); else if (recording) recorderRef.current?.stop(); else startRecording(); }
  function changeMode(next: "photo"|"video") { setMode(next); if (streaming && next === "video" && !streamRef.current?.getAudioTracks().length) void startCamera(facing, true); }
  function flipCamera() { const next = facing === "user" ? "environment" : "user"; setFacing(next); if (streaming) void startCamera(next); }
  function focusAt(event: React.PointerEvent<HTMLDivElement>) { const rect=event.currentTarget.getBoundingClientRect(); setFocus({x:event.clientX-rect.left,y:event.clientY-rect.top}); window.setTimeout(()=>setFocus(null),1100); }
  return <section className="jb-camera-app" aria-label="Micromax A110 Camera">
    <div className="jb-camera-view" onPointerDown={event=>{touchStart.current={x:event.clientX,y:event.clientY};}} onPointerUp={event=>{if(!touchStart.current)return;const dx=event.clientX-touchStart.current.x;if(dx < -55 && lastCapture)setReviewing(true);else if(dx > 55)setReviewing(false);touchStart.current=null;}} onClick={focusAt}>
      <video ref={videoRef} autoPlay muted playsInline className={negative&&mode==="photo"?"is-negative":undefined} style={{transform:`scale(${zoom}) scaleX(${facing === "user" ? -1 : 1})`}} />
      {!streaming && !reviewing && <div className="jb-camera-start-overlay"><span className="jb-camera-lens">◉</span><b>{error ? "Camera unavailable" : "Camera"}</b><small>{error || "Tap the shutter to start the camera"}</small><button type="button" onClick={event=>{event.stopPropagation();void startCamera();}}>START CAMERA</button></div>}
      {focus && streaming && <span className="jb-camera-focus-ring" style={{left:focus.x,top:focus.y}}/>}
      {recording && <div className="jb-camera-recording"><i/> Recording</div>}
      {reviewing && lastCapture && <div className="jb-camera-review"><button type="button" onClick={()=>setReviewing(false)} aria-label="Return to camera">‹ Camera</button>{lastCapture.kind === "photo" ? <img src={lastCapture.url} alt="Most recent photo"/> : <video src={lastCapture.url} controls autoPlay playsInline/>}<span>Swipe right to return to camera</span></div>}

    </div>
    <aside className="jb-camera-controls" aria-label="Android 4.1 camera controls">
      <div className="jb-camera-modes"><button type="button" disabled={recording} aria-label="Photo mode" aria-pressed={mode==="photo"} onClick={()=>changeMode("photo")}><CameraIcon name="ic_switch_camera_holo_light"/></button><button type="button" disabled={recording} aria-label="Video mode" aria-pressed={mode==="video"} onClick={()=>changeMode("video")}><CameraIcon name="ic_switch_video_holo_light"/></button></div>
      <button type="button" className="jb-camera-shutter-original" aria-label={recording?"Stop recording":mode==="photo"?"Take photo":"Start recording"} onClick={shutter}><CameraIcon name={mode==="photo"?"btn_camera_shutter_holo":recording?"btn_video_shutter_recording_holo":"btn_video_shutter_holo"}/></button>
      <button className="jb-camera-thumbnail-original" type="button" aria-label="View last capture" onClick={()=>lastCapture&&setReviewing(true)}>{lastCapture?.kind==="photo"?<img src={lastCapture.url} alt=""/>:lastCapture?<span>▶</span>:<Image src="/jellybean/icons/aosp-4.1.2/gallery.png" width={40} height={40} alt="" unoptimized/>}</button>
    </aside>
    <div className="jb-camera-indicators"><button type="button" disabled={recording} onClick={flipCamera} aria-label="Switch front or back camera"><CameraIcon name="ic_switch_photo_facing_holo_light"/></button><button type="button" disabled={mode==="video"||recording} aria-label="Negative photo effect" aria-pressed={negative} onClick={()=>setNegative(v=>!v)}><CameraIcon name="ic_effects_holo_light"/><small>{negative?"Negative":"None"}</small></button><button type="button" onClick={()=>setSettingsOpen(v=>!v)} aria-label="Camera settings" aria-expanded={settingsOpen}><CameraIcon name="ic_settings_holo_light"/></button></div>
    {settingsOpen&&<><button className="jb-camera-settings-backdrop" type="button" aria-label="Dismiss camera settings" onClick={()=>setSettingsOpen(false)}/><div className="jb-camera-settings-original"><b>Camera settings</b><label>Color effect<select disabled={mode==="video"} value={negative?"negative":"none"} onChange={e=>setNegative(e.target.value==="negative")}><option value="none">None</option><option value="negative">Negative</option></select></label><label>Zoom<input aria-label="Camera zoom" type="range" min="1" max="4" step=".1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><label>Flash<select value={flash} onChange={e=>setFlash(e.target.value as "off"|"auto"|"on")}><option value="auto">Auto</option><option value="off">Off</option><option value="on">On</option></select></label><small>Flash availability depends on the browser and device.</small></div></>}
    {error && streaming && <div className="jb-camera-inline-error" role="alert">{error}</div>}
  </section>;
}

function LocalCalendar({ birthdayMonthDay,birthdayTitle,birthdayDetail,customEvents }: { birthdayMonthDay: string;birthdayTitle:string;birthdayDetail:string;customEvents:CalendarEvent[] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`; });
  const year = month.getFullYear(), monthIndex = month.getMonth();
  const events = [
    { date: "2011-06-28", title: "Google+ launched", detail: "Google introduced Google+ to the public in an initial field-test phase." },
    { date: "2012-06-27", title: "Android 4.1 Jelly Bean announced", detail: "Jelly Bean was announced at Google I/O 2012." },
    { date: "2012-07-09", title: "Android 4.1 rollout began", detail: "The Android 4.1 update began rolling out to Galaxy Nexus devices." },
    { date: "2012-10-29", title: "Android 4.2 announced", detail: "Android 4.2 was announced as the next Jelly Bean release." }
  ];
  // Keep only the recurring month/day in the public calendar; do not expose the birth year.
  const birthdayEvent = { date: `${year}-${birthdayMonthDay}`, title: birthdayTitle, detail: birthdayDetail };
  const allEvents = [...events,...customEvents,...(birthdayMonthDay?[birthdayEvent]:[])];
  const first = new Date(year, monthIndex, 1).getDay(); const days = new Date(year, monthIndex + 1, 0).getDate();
  const selectedEvents = allEvents.filter(event => event.date === selected);
  return <section className="jb-calendar-app"><h3>CALENDAR</h3><div className="jb-calendar-toolbar"><button onClick={() => setMonth(new Date(year,monthIndex-1,1))}>‹</button><b>{month.toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</b><button onClick={() => setMonth(new Date(year,monthIndex+1,1))}>›</button></div><div className="jb-calendar-grid">{["S","M","T","W","T","F","S"].map((day,i)=><b key={`${day}-${i}`}>{day}</b>)}{Array.from({length:first},(_,i)=><span key={`blank-${i}`}/>)}{Array.from({length:days},(_,i)=>{const date=`${year}-${String(monthIndex+1).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`;const has=allEvents.some(event=>event.date===date);return <button key={date} className={`${selected===date?"selected":""} ${has?"has-event":""}`} onClick={()=>setSelected(date)}>{i+1}{has&&<i/>}</button>;})}</div><div className="jb-calendar-events"><b>{new Date(`${selected}T12:00:00`).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</b>{selectedEvents.length ? selectedEvents.map(event=><article key={event.title}><strong>{event.title}</strong><p>{event.detail}</p></article>) : <p>No saved events for this date.</p>}</div><small>Historical dates and published portfolio milestones.</small></section>;
}

function useClock() {
  const [value, setValue] = useState("--:--");
  useEffect(() => { const update = () => setValue(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })); update(); const timer = window.setInterval(update, 15_000); return () => window.clearInterval(timer); }, []);
  return value;
}

function useDateLabel() {
  const [value, setValue] = useState(" ");
  useEffect(() => { const update = () => setValue(new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })); update(); const timer = window.setInterval(update, 60_000); return () => window.clearInterval(timer); }, []);
  return value;
}
