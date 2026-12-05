import {mkdir,writeFile,readFile,stat} from "node:fs/promises";
import {join} from "node:path";
import {Store,sanitizeSite} from "../backend/src/store";
import {parseSnapshot} from "../src/lib/snapshot";
import {serializeJsonLd,portfolioSchema,projectSchema,summary} from "../src/lib/seo";
const output="cloudflare-dist",canonical="https://www.bchbenjamin.in";
let site,revision;
if(process.env.PORTFOLIO_SQLITE_PATH){
 const store=new Store(process.env.PORTFOLIO_SQLITE_PATH);
 try{const p=store.read("published");site=sanitizeSite(p.site);revision=String(p.revision)}finally{store.db.close()}
}else{
 const origin=new URL(process.env.CF_SOURCE_ORIGIN??"");
 if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash)throw Error("Configure an HTTPS source origin");
 const r=await fetch(new URL("/data/portfolio.json",origin),{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("Snapshot source unavailable");
 const p=parseSnapshot(await r.json());site=sanitizeSite(p.site);revision=p.revision;
}
const assets=new Set([...site.files??[],...site.gallery,...site.projects.flatMap(p=>p.media)].map(x=>x.url));
for(const path of [site.owner.photoUrl,site.launcher.wallpaperImageUrl,...site.projects.map(p=>p.imageUrl),...site.achievements.map(a=>a.imageUrl),...site.launcher.customApps.map(a=>a.iconUrl)])if(path)assets.add(path);
for(const path of assets){if(!path)continue;if(!path.startsWith("/media/")&&!path.startsWith("/jellybean/"))throw Error("Nonstatic asset rejected");const s=await stat(join(output,path));if(!s.isFile())throw Error("Missing public static asset: "+path)}
await mkdir(join(output,"data"),{recursive:true});
await writeFile(join(output,"data/portfolio.json"),JSON.stringify({schema:1,revision,publishedAt:new Date().toISOString(),site}));
const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]!));
const routes=["","about","projects","experience","links","contact"],shell=await readFile(join(output,"projects/index.html"),"utf8");
async function decorate(path:string,html:string,p?:typeof site.projects[number]){
 const title=p?p.name+" — "+site.owner.name:site.owner.name+" — Portfolio",desc=summary(p?p.summary:site.owner.intro,300);
 const meta='<meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(canonical+"/"+path)+'"><script type="application/ld+json">'+serializeJsonLd(p?{"@context":"https://schema.org",...projectSchema(p,site)}:portfolioSchema(site))+"</script>";
 const dir=join(output,path);await mkdir(dir,{recursive:true});await writeFile(join(dir,"index.html"),html.replace(/<title>[^<]*<\/title>/,"<title>"+esc(title)+"</title>").replace("</head>",meta+"</head>"));
}
for(const path of routes)await decorate(path,await readFile(join(output,path,"index.html"),"utf8"));
for(const p of site.projects)await decorate("projects/"+p.slug,shell,p);
await writeFile(join(output,"robots.txt"),"User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /login\n");
console.log("Exported published revision",revision,"with",site.projects.length,"projects");
