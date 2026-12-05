import {DatabaseSync} from "node:sqlite";
import {randomUUID} from "node:crypto";
import {mkdirSync} from "node:fs";
import {dirname} from "node:path";
import {site as seed,type SiteContent} from "../../src/lib/content";
import {normalizeCalendarEvents,normalizePortfolioCopy} from "../../src/lib/portfolio-copy";
import {normalizeLauncherHomeLayout} from "../../src/lib/launcher-layout";
type R=Record<string,unknown>;
export function obj(v:unknown):R{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Expected object");return v as R;}
const strings=(v:unknown,max=200):string[]=>Array.isArray(v)?v.slice(0,max).map(x=>str(x,1000)):[];
function str(v:unknown,max=30000){if(typeof v!=="string"||v.length>max)throw Error("Invalid text field");return v;}
function url(v:unknown){const s=str(v,2048);if(!s)return "";const u=new URL(s);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw Error("Invalid link");return s;}
function asset(v:unknown){const s=str(v,2048);if(!s)return "";if(/^\/media\/[a-zA-Z0-9._-]+$/.test(s))return s;if(/^\/jellybean\/[a-zA-Z0-9_./-]+$/.test(s)&&!s.includes(".."))return s;throw Error("Static asset path required");}
const own=(v:R,k:string)=>Object.hasOwn(v,k);
function fields(v:unknown,keys:string[],urls:string[]=[],assets:string[]=[]):R{const row=obj(v);return Object.fromEntries(keys.filter(k=>own(row,k)&&row[k]!=null).map(k=>[k,urls.includes(k)?url(row[k]):assets.includes(k)?asset(row[k]):str(row[k])]))}
function list(v:unknown,fn:(v:unknown)=>R,max=500):R[]{if(!Array.isArray(v)||v.length>max)throw Error("Invalid collection");return v.map(fn);}
const media=(v:unknown)=>{const r=obj(v);return {...fields(r,["id","original_filename","content_type","alt_text","caption","url","source_type","source_title","source_caption","uploaded_at"],[],["url"])}};
const file=(v:unknown)=>{const r=obj(v),o=fields(r,["id","original_filename","content_type","caption","category","storage_path","url"],[],["url"]);if(!Number.isSafeInteger(r.byte_size)||Number(r.byte_size)<0)throw Error("Invalid file size");return {...o,byte_size:r.byte_size}};
export function sanitizeSite(input:unknown):SiteContent{
 const s=obj(input),l=obj(s.launcher),h=obj(s.homeContent);
 const owner=fields(s.owner,["name","monogram","role","location","email","website","github","linkedin","headline","intro","photoUrl"],["website","github","linkedin"],["photoUrl"]);
 if(!owner.name)throw Error("Owner name required");
 const projects=list(s.projects,v=>{const p=obj(v),r=fields(p,["slug","name","category","status","summary","description","role","repo","liveUrl","period","association","contributors","imageUrl","imageAlt","visual"],["repo","liveUrl"],["imageUrl"]);if(!/^[a-z0-9-]+$/.test(String(r.slug))||!r.name)throw Error("Invalid project");return {...r,stack:strings(p.stack),featured:p.featured===true,media:list(p.media??[],media)}});
 if(new Set(projects.map(p=>p.slug)).size!==projects.length)throw Error("Duplicate project slug");
 const launcher={...seed.launcher, ...Object.fromEntries(["showLabels","showSearch","showClock","showGallery","showStatusBar","showDock","showPageIndicator","showNavigationBar"].map(k=>[k,l[k]!==false])),
 homeLayout:normalizeLauncherHomeLayout(l.homeLayout),portfolioCopy:normalizePortfolioCopy(l.portfolioCopy),calendarEvents:normalizeCalendarEvents(l.calendarEvents),
 customApps:list(l.customApps??[],v=>fields(v,["id","name","url","iconUrl"],["url"],["iconUrl"]),24),
 chessComProfileUrl:url(l.chessComProfileUrl??seed.launcher.chessComProfileUrl),lichessProfileUrl:url(l.lichessProfileUrl??seed.launcher.lichessProfileUrl),
 wallpaper:l.wallpaper==="custom"?"custom":"android-default",wallpaperImageUrl:asset(l.wallpaperImageUrl??""),
 appLabels:Object.fromEntries(Object.entries(obj(l.appLabels??{})).filter(([k])=>/^[a-zA-Z0-9_-]{1,64}$/.test(k)).map(([k,v])=>[k,str(v,32)])),
 hiddenApps:strings(l.hiddenApps),appOrder:strings(l.appOrder),appColumns:Math.max(3,Math.min(6,Number(l.appColumns)||4)),
 microbeCount:Math.max(12,Math.min(38,Number(l.microbeCount)||28)),microbeSpeed:Math.max(.1,Math.min(1.5,Number(l.microbeSpeed)||.65))};
 return {owner,projects,experience:list(s.experience,v=>({...fields(v,["label","title","organization","period","description","repo","location"],["repo"]),skills:strings(obj(v).skills)})),
 education:list(s.education,v=>fields(v,["qualification","fieldOfStudy","institution","period","description","grade"])),
 achievements:list(s.achievements,v=>fields(v,["label","title","detail","imageUrl","awardedOn","issuer","credentialUrl","issuedLabel"],["credentialUrl"],["imageUrl"])),
 skillGroups:list(s.skillGroups,v=>({...fields(v,["name"]),skills:strings(obj(v).skills)})),gallery:list(s.gallery??[],media),
 files:list(s.files??[],file),notifications:list(s.notifications??[],v=>{const r=obj(v);return {...fields(r,["id","title","body","target","published_at","expires_at"]),revoked:r.revoked===true}}),
 homeSections:list(s.homeSections??seed.homeSections,v=>{const r=obj(v);return {...fields(r,["id","type"]),enabled:r.enabled!==false,order:Number(r.order)||0}}),
 homeContent:{...fields(h,["heroEyebrow","focus","aboutTitle","projectsTitle","projectsDescription","skillsTitle","skillsDescription","contactTitle","contactDescription"]),aboutParagraphs:strings(h.aboutParagraphs)},launcher} as unknown as SiteContent;
}
export class Store{
 readonly db:DatabaseSync;
 constructor(path:string){
  if(path!==":memory:")mkdirSync(dirname(path),{recursive:true,mode:0o700});
  this.db=new DatabaseSync(path);this.db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000");
  this.db.exec("CREATE TABLE IF NOT EXISTS document (kind TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)), revision INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS history (revision INTEGER PRIMARY KEY, body TEXT NOT NULL, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS resumes (id TEXT PRIMARY KEY, pdf BLOB NOT NULL, jd TEXT, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, subject TEXT NOT NULL, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS oauth_pending (hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, nonce TEXT NOT NULL, expires INTEGER NOT NULL);");
  if(!this.db.prepare("SELECT kind FROM document WHERE kind='draft'").get()){
   const initial=JSON.stringify(sanitizeSite({...seed,files:[],gallery:[],notifications:[],projects:seed.projects.map(p=>({...p,media:[],imageUrl:undefined}))}));
   for(const kind of ["draft","published","resume_source"])this.db.prepare("INSERT INTO document VALUES (?,?,1)").run(kind,initial);
  }
  this.db.prepare("INSERT OR IGNORE INTO document SELECT 'resume_source',body,1 FROM document WHERE kind='draft'").run();
 }
 read(kind:"draft"|"published"|"resume_source"){const r=this.db.prepare("SELECT body,revision FROM document WHERE kind=?").get(kind)!;return {site:JSON.parse(String(r.body)) as SiteContent,revision:Number(r.revision)}}
 save(site:unknown,revision:number,actor:string){const body=JSON.stringify(sanitizeSite(site));const r=this.db.prepare("UPDATE document SET body=?,revision=revision+1 WHERE kind='draft' AND revision=?").run(body,revision);if(!r.changes)throw Error("Draft changed; reload before saving");this.log(actor,"save_draft");return this.read("draft")}
 saveResumeSource(site:unknown,revision:number,actor:string){const body=JSON.stringify(sanitizeSite(site));const r=this.db.prepare("UPDATE document SET body=?,revision=revision+1 WHERE kind='resume_source' AND revision=?").run(body,revision);if(!r.changes)throw Error("Evidence changed; reload before saving");this.log(actor,"save_private_evidence");return this.read("resume_source")}
 publish(revision:number,actor:string){this.db.exec("BEGIN IMMEDIATE");try{const draft=this.read("draft");if(draft.revision!==revision)throw Error("Draft changed; reload before publishing");const published=this.read("published");this.db.prepare("INSERT OR REPLACE INTO history VALUES (?,?,?)").run(published.revision,JSON.stringify(published.site),Date.now());this.db.prepare("UPDATE document SET body=?,revision=revision+1 WHERE kind='published'").run(JSON.stringify(draft.site));this.log(actor,"publish");this.db.exec("COMMIT");return this.read("published")}catch(e){this.db.exec("ROLLBACK");throw e}}
 log(actor:string,action:string){this.db.prepare("INSERT INTO audit(actor,action,created) VALUES (?,?,?)").run(actor,action,Date.now())}
 putResume(pdf:Uint8Array,jd:string|null,actor:string){const id=randomUUID();this.db.prepare("INSERT INTO resumes VALUES (?,?,?,?)").run(id,pdf,jd,Date.now());this.log(actor,"resume_generate");return id}
 getResume(id:string){return this.db.prepare("SELECT pdf FROM resumes WHERE id=?").get(id)?.pdf as Uint8Array|undefined}
}
