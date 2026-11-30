import {cpSync,mkdirSync,writeFileSync,rmSync,readFileSync,symlinkSync} from "node:fs";
import {resolve,join} from "node:path";
import {spawnSync} from "node:child_process";
const root=process.cwd(),stage=resolve(".cloudflare-stage"),output=resolve("cloudflare-dist");
const assetOrigin=process.env.CF_ASSET_ORIGIN||"https://assets.bchbenjamin.in";
const adminOrigin=process.env.CF_ADMIN_ORIGIN||"https://api.bchbenjamin.in";
for(const origin of [assetOrigin,adminOrigin]){const url=new URL(origin);if(url.protocol!=="https:"&&url.hostname!=="127.0.0.1"&&url.hostname!=="localhost")throw Error("HTTPS origin required");if(url.pathname!=="/"||url.username||url.password||url.search||url.hash)throw Error("Origin must not include a path or credentials")}
rmSync(stage,{recursive:true,force:true});mkdirSync(stage);
for(const file of ["package.json","tsconfig.json","next-env.d.ts","postcss.config.mjs","public","src"])cpSync(resolve(file),join(stage,file),{recursive:true});
symlinkSync(resolve("node_modules"),join(stage,"node_modules"),"dir");
// Strip every server route and admin component from the deployed app tree.
const app=join(stage,"src/app");
const css=["globals.css","jellybean.css","theme.css","legacy.css","amoled.css","editorial.css"].map(name=>[name,readFileSync(join(app,name),"utf8")]);
rmSync(app,{recursive:true,force:true});mkdirSync(app);
for(const [name,data] of css)writeFileSync(join(app,name),data);
writeFileSync(join(app,"layout.tsx"),'import type {ReactNode} from "react";import "./globals.css";import "./jellybean.css";export const metadata={title:"Personal portfolio",description:"Interactive Android portfolio"};export const viewport={width:"device-width",initialScale:1,themeColor:"#000000"};export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body><div id="main-content">{children}</div></body></html>}');
const routes={"":null,about:"about",projects:"projects",experience:"experience",links:"googleplus",contact:"contact"};
for(const [path,appId] of Object.entries(routes)){const dir=join(app,path);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,"page.tsx"),'import SnapshotLauncher from "@/components/SnapshotLauncher";export default function Page(){return <SnapshotLauncher initialApp={'+JSON.stringify(appId)+'}/>;}');}
writeFileSync(join(app,"not-found.tsx"),'export default function NotFound(){return <main><h1>Page not found</h1><a href="/">Return to portfolio</a></main>}');
writeFileSync(join(stage,"next.config.ts"),'import type {NextConfig} from "next";const config:NextConfig={output:"export",trailingSlash:true,images:{unoptimized:true},typescript:{ignoreBuildErrors:true},poweredByHeader:false,turbopack:{root:'+JSON.stringify(root)+'}};export default config;');
// Never pass database credentials to the public build.
const env={PATH:process.env.PATH,HOME:process.env.HOME,NODE_OPTIONS:process.env.NODE_OPTIONS||"--max-old-space-size=900",NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_STATIC_FRONTEND:"1",NEXT_PUBLIC_SNAPSHOT_ORIGIN:assetOrigin,NEXT_PUBLIC_ADMIN_ORIGIN:adminOrigin,NEXT_PUBLIC_API_BASE_URL:adminOrigin};
const result=spawnSync(process.execPath,[resolve("node_modules/next/dist/bin/next"),"build"],{cwd:stage,env,stdio:"inherit"});
if(result.status!==0)throw Error("Static frontend build failed: "+(result.signal||result.error?.message||result.status));
rmSync(output,{recursive:true,force:true});cpSync(join(stage,"out"),output,{recursive:true});
writeFileSync(join(output,"_redirects"),"/admin "+adminOrigin+"/developer-entry 302\n/login "+adminOrigin+"/developer-entry 302\n/contact/verify "+adminOrigin+"/contact/verify 302\n/projects/* /projects/index.html 200\n");
const worker=readFileSync("cloudflare/public-worker.mjs","utf8").replace(JSON.stringify("__ASSET_ORIGIN__"),JSON.stringify(assetOrigin)).replace(JSON.stringify("__ADMIN_ORIGIN__"),JSON.stringify(adminOrigin));
writeFileSync(join(output,"_worker.js"),worker);
writeFileSync(join(output,"_routes.json"),JSON.stringify({version:1,include:["/","/about","/about/","/projects","/projects/","/projects/*","/experience","/experience/","/links","/links/","/contact","/contact/","/robots.txt","/sitemap.xml","/llms.txt","/ln.txt","/share-image","/admin","/admin/","/login","/login/","/contact/verify","/contact/verify/"],exclude:[]}));
writeFileSync(join(output,"_headers"),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n");
console.warn("Static frontend prepared in "+output);
