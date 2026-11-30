const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,CF_PAGES_PROJECT:project}=process.env;
if(!account||!token||!project)throw Error("Pages cleanup credentials required");
const base="https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(account)+"/pages/projects/"+encodeURIComponent(project);
async function call(path,method="GET"){
 const r=await fetch(base+path,{method,headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(15000)});
 const v=await r.json();if(!r.ok||!v.success)throw Error("Pages API "+method+" failed ("+r.status+")");return v.result;
}
const current=await call("");
const active=current.canonical_deployment?.id;
if(!active||current.canonical_deployment?.latest_stage?.status!=="success")throw Error("Cannot confirm active production deployment");
const all=[];
for(let page=1;page<=100;page++){const list=await call("/deployments?per_page=25&page="+page);all.push(...list);if(list.length<25)break;if(page===100)throw Error("Incomplete deployment inventory")}
for(const d of all){
 if(d.id===active)continue;
 // Re-check the canonical deployment so a concurrent release cannot delete the current one.
 const check=await call("");
 if(check.canonical_deployment?.id!==active)throw Error("Active deployment changed during cleanup");
 await call("/deployments/"+encodeURIComponent(d.id)+"?force=true","DELETE");
}
console.warn("Retained current production deployment; removed",all.filter(d=>d.id!==active).length,"old deployments.");
