import {normalizePortfolioCopy,normalizeCalendarEvents} from "./portfolio-copy";
import type {SiteContent} from "./content";
export const SNAPSHOT_SCHEMA=1;
export type PublicSnapshot={schema:1;revision:string;publishedAt:string;site:SiteContent};
const allowedMime=new Set(["image/jpeg","image/png","image/webp","image/gif","application/pdf","video/mp4","video/webm"]);
export type PublicAsset={id:string;content_type:string;byte_size:number;revision:string};
export const validAsset=(a:PublicAsset)=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(a.id)&&allowedMime.has(a.content_type)&&Number.isSafeInteger(Number(a.byte_size))&&Number(a.byte_size)>0&&Number(a.byte_size)<=12582912;
const extensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","application/pdf":"pdf","video/mp4":"mp4","video/webm":"webm"};
export const mediaKey=(id:string,mime:string)=>"media/"+id+"."+extensions[mime];
const mediaPattern=/^\/api\/v1\/public\/media\/([0-9a-f-]{36})$/i;
function copyKeys<T extends object>(value:T,keys:readonly string[]):T {return Object.fromEntries(Object.entries(value).filter(([k])=>keys.includes(k))) as T;}
export function makeSnapshot(site:SiteContent,assets:PublicAsset[],origin:string,revision:string,publishedAt=new Date().toISOString()):PublicSnapshot{
 const allowed=new Map(assets.filter(validAsset).map(a=>[a.id,a.content_type]));
 const base=new URL(origin);
 if(base.protocol!=="https:"&&base.hostname!=="localhost"&&base.hostname!=="127.0.0.1")throw Error("Invalid asset origin");
 const assetUrl=(value:string|undefined):string|undefined=>{
  if(!value)return undefined;
  try{
   const u=new URL(value,"https://www.bchbenjamin.in");
   const m=mediaPattern.exec(u.pathname);
   if(m&&(!value.startsWith("/")&&!["www.bchbenjamin.in","bchbenjamin.in","api.bchbenjamin.in","admin.bchbenjamin.in"].includes(u.hostname)))return undefined;
   if(m)return allowed.has(m[1])?new URL(mediaKey(m[1],allowed.get(m[1])!),base.href.endsWith("/")?base.href:base.href+"/").href:undefined;
   if(u.pathname.startsWith("/api/")||u.pathname.startsWith("/admin")||u.pathname.startsWith("/login"))return undefined;
   return u.protocol==="https:"&&!u.username&&!u.password?u.href:undefined;
  }catch{return undefined}
 };
 const publicMedia=<T extends {id:string;url:string}>(list:T[])=>list.filter(x=>allowed.has(x.id)).map(x=>({...x,url:new URL(mediaKey(x.id,allowed.get(x.id)!),base.href.endsWith("/")?base.href:base.href+"/").href}));
 const launcher=copyKeys(site.launcher,["customApps","homeLayout","chessComProfileUrl","lichessProfileUrl","wallpaper","wallpaperImageUrl","appLabels","microbeCount","microbeSpeed","appColumns","showLabels","hiddenApps","appOrder","showSearch","showClock","showGallery","showStatusBar","showDock","showPageIndicator","showNavigationBar"]);
 const homeContent=copyKeys(site.homeContent,["heroEyebrow","focus","aboutTitle","aboutParagraphs","projectsTitle","projectsDescription","skillsTitle","skillsDescription","contactTitle","contactDescription"]);
 return {schema:1,revision,publishedAt,site:{
  owner:{...site.owner,photoUrl:assetUrl(site.owner.photoUrl)},
  projects:site.projects.map(p=>({...p,media:publicMedia(p.media??[]),imageUrl:assetUrl(p.imageUrl)})),
  gallery:publicMedia(site.gallery),files:publicMedia(site.files??[]),
  notifications:(site.notifications??[]).filter(n=>!n.revoked&&Date.parse(n.expires_at)>Date.parse(publishedAt)),
  experience:site.experience,education:site.education,achievements:site.achievements.map(a=>({...a,imageUrl:assetUrl(a.imageUrl)})),skillGroups:site.skillGroups,
  homeSections:site.homeSections.map(s=>copyKeys(s,["id","type","enabled","order"])),homeContent,
  launcher:{...launcher,portfolioCopy:normalizePortfolioCopy(site.launcher.portfolioCopy),calendarEvents:normalizeCalendarEvents(site.launcher.calendarEvents),wallpaperImageUrl:assetUrl(launcher.wallpaperImageUrl)??"",customApps:launcher.customApps.map(a=>({...copyKeys(a,["id","name","url"]),iconUrl:assetUrl(a.iconUrl)}))}
 }};
}
export function parseSnapshot(value:unknown):PublicSnapshot{
 if(!value||typeof value!=="object")throw Error("Invalid snapshot");
 const v=value as PublicSnapshot;
 if(v.schema!==1||typeof v.revision!=="string"||!Number.isFinite(Date.parse(v.publishedAt))||!v.site?.owner||typeof v.site.owner.name!=="string"||!v.site.launcher||!v.site.homeContent||!Array.isArray(v.site.projects)||!Array.isArray(v.site.gallery)||!Array.isArray(v.site.files)||!Array.isArray(v.site.notifications)||!Array.isArray(v.site.experience)||!Array.isArray(v.site.education)||!Array.isArray(v.site.achievements)||!Array.isArray(v.site.skillGroups))throw Error("Invalid snapshot");
 return v;
}
