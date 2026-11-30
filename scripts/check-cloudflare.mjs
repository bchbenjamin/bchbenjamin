import {readdirSync,readFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
const root="cloudflare-dist";
for(const path of ["index.html","about/index.html","projects/index.html","experience/index.html","links/index.html","contact/index.html","_headers"])assert(existsSync(join(root,path)),path+" missing");
for(const path of ["admin/index.html","login/index.html","api",".env","data/portfolio.json","_worker.js","_routes.json"])assert(!existsSync(join(root,path)),path+" must not exist in static deployment");
function walk(path){return readdirSync(path,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(join(path,x.name)):[join(path,x.name)])}
const files=walk(root);
for(const file of files.filter(x=>/\.(html|js|txt|json)$/.test(x))){
 const content=readFileSync(file,"utf8");
 assert(!/postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/i.test(content),"Database URL in public artifact");
 assert(!content.includes("native_owner_sessions"),"Owner backend implementation in public artifact");
}
assert(files.length<20000,"Pages file limit exceeded");
console.warn("PASS static artifact:",files.length,"files; no private routes, database URL, owner sessions, or embedded snapshot.");
