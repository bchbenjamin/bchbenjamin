import {mkdir,writeFile,readFile,rm,cp} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";

import {makeSnapshot,validAsset,mediaKey,type PublicAsset} from "../src/lib/snapshot";
import {db} from "../src/lib/server/public-portfolio";
import {portfolioSchema,projectSchema,serializeJsonLd,summary} from "../src/lib/seo";

const output="cloudflare-dist",canonical="https://www.bchbenjamin.in";
const source=process.env.CF_SOURCE_ORIGIN?.replace(/\/$/,"");
const direct=!!process.env.DATABASE_URL;
if(!direct&&!source)throw Error("Configure source API or local database");
if(!direct){process.env.API_BASE_URL=source;process.env.STRICT_PUBLIC_SNAPSHOT="1";}
const {getSiteContent}=await import("../src/lib/content");
async function sourceRevision(){
 if(direct){
  const [t]=await db()`SELECT to_regclass('public_snapshot_state') IS NOT NULL AS available`;
  if(t.available){const [row]=await db()`SELECT revision::text FROM public_snapshot_state WHERE id=1`;return String(row.revision)}
 }else{
  const r=await fetch(source+"/api/v1/public/snapshot-revision",{cache:"no-store",signal:AbortSignal.timeout(10000)});
  if(r.ok){const value=await r.json();if(/^\d+$/.test(value.revision))return String(value.revision)}
 }
 return null;
}
const before=await sourceRevision();
const site=await getSiteContent();
if(!site.owner.name||!site.files||!site.notifications)throw Error("Incomplete published bundle: refusing deployment");
const assets:PublicAsset[]=direct?await db()`SELECT id::text,content_type,byte_size,updated_at::text AS revision FROM public_media_assets ORDER BY id` as PublicAsset[]:site.files.map(f=>({...f,revision:""}));
if(assets.some(a=>!validAsset(a))||assets.length>2000||assets.reduce((n,a)=>n+Number(a.byte_size),0)>256*1024*1024)throw Error("Invalid media or snapshot size limit");
const digest=createHash("sha256");
digest.update(JSON.stringify(site));
const temp=join(output,"media");
await rm(temp,{recursive:true,force:true});await mkdir(temp,{recursive:true});
for(const a of assets){
 let bytes:Buffer;
 if(direct){
  const [row]=await db()`SELECT encode(file_bytes,'base64') AS data FROM public_media_assets WHERE id=${a.id}::uuid AND updated_at=${a.revision}::timestamptz`;
  if(!row)throw Error("Media changed during snapshot");
  bytes=Buffer.from(row.data,"base64");
 }else{
  const r=await fetch(source+"/api/v1/public/media/"+a.id,{cache:"no-store",signal:AbortSignal.timeout(30000)});
  if(!r.ok||r.headers.get("content-type")?.split(";")[0]!==a.content_type)throw Error("Media download failed");
  bytes=Buffer.from(await r.arrayBuffer());
 }
 if(bytes.length!==Number(a.byte_size))throw Error("Media size mismatch");
 digest.update(a.id).update(bytes);await writeFile(join(output,mediaKey(a.id,a.content_type)),bytes);
}
const revision=digest.digest("hex").slice(0,24);
const snap=makeSnapshot(site,assets,canonical,revision);
// Use relative static media paths so the Pages preview and custom domain both work.
const data=JSON.stringify({...snap,sourceRevision:before}).replaceAll(canonical+"/media/","/media/");
await mkdir(join(output,"data"),{recursive:true});await writeFile(join(output,"data/portfolio.json"),data);
const image=direct?await (await import("../src/app/share-image/route")).GET():await fetch(source+"/share-image",{cache:"no-store",signal:AbortSignal.timeout(30000)});
if(!image.ok||!image.headers.get("content-type")?.includes("image/png"))throw Error("Preview image unavailable");
await writeFile(join(output,"share-preview.png"),Buffer.from(await image.arrayBuffer()));
// Refuse a concurrent visibility change before publishing, including revoked media.
const latest=await getSiteContent();
if(await sourceRevision()!==before||JSON.stringify(latest)!==JSON.stringify(site))throw Error("Content changed during export; retry");
if(direct){
 const now=await db()`SELECT id::text,content_type,byte_size,updated_at::text AS revision FROM public_media_assets ORDER BY id`;
 if(JSON.stringify(now)!==JSON.stringify(assets))throw Error("Media changed during export; retry");
}
const esc=(s:unknown)=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]!));
const routes=["","about","projects","experience","links","contact"];
const projectShell=await readFile(join(output,"projects/index.html"),"utf8");
async function decorate(path:string,html:string,project?:typeof site.projects[number]){
 const title=project?project.name+" — "+site.owner.name:site.owner.name+" — Portfolio";
 const desc=summary(project?project.summary||project.description:site.owner.intro||site.owner.headline,300);
 const url=canonical+"/"+path;
 const image=canonical+"/share-preview.png?v="+revision;
 const metadata='<meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+esc(url)+'"><meta property="og:image" content="'+esc(image)+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+esc(title)+'"><meta name="twitter:description" content="'+esc(desc)+'"><meta name="twitter:image" content="'+esc(image)+'"><link rel="canonical" href="'+esc(url)+'"><script type="application/ld+json">'+serializeJsonLd(project?{"@context":"https://schema.org",...projectSchema(project,site)}:portfolioSchema(site))+"</script>";
 const fallback="<noscript><main><h1>"+esc(title)+"</h1><p>"+esc(project?project.description||project.summary:site.owner.intro)+"</p>"+(project?"":site.projects.filter(p=>/^[a-z0-9-]+$/i.test(p.slug)).map(p=>'<p><a href="/projects/'+esc(p.slug)+'/">'+esc(p.name)+'</a> — '+esc(p.summary)+'</p>').join(""))+"</main></noscript>";
 const dest=join(output,path,"index.html");await mkdir(join(output,path),{recursive:true});
 await writeFile(dest,html.replace(/<title>[^<]*<\/title>/,"<title>"+esc(title)+"</title>").replace(/<meta name="description" content="[^"]*"\/?\s*>/,"<meta name=\"description\" content=\""+esc(desc)+"\"/>").replace("</head>",metadata+"</head>").replace("</body>",fallback+"</body>"));
}
for(const path of routes)await decorate(path,await readFile(join(output,path,"index.html"),"utf8"));
for(const project of site.projects){if(!/^[a-z0-9-]+$/i.test(project.slug))throw Error("Invalid public project slug");await decorate("projects/"+project.slug,projectShell,project);}
await writeFile(join(output,"robots.txt"),"User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /login\nSitemap: "+canonical+"/sitemap.xml\n");
await writeFile(join(output,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...routes,...site.projects.map(p=>"projects/"+p.slug)].map(p=>"<url><loc>"+esc(canonical+"/"+p)+"</loc></url>").join("")+"</urlset>");
const llms=["# "+site.owner.name,site.owner.intro,"## Projects",...site.projects.map(p=>"- ["+p.name+"]("+canonical+"/projects/"+p.slug+"): "+p.summary),"## Experience",...site.experience.map(e=>"- "+e.title+" — "+e.organization+": "+e.description),"## Achievements",...site.achievements.map(a=>"- "+a.title+": "+a.detail)].join("\n\n");
await writeFile(join(output,"llms.txt"),llms);await cp(join(output,"llms.txt"),join(output,"ln.txt"));
console.warn("Snapshot prepared:",revision,site.projects.length,"projects,",assets.length,"public assets");
