import {db} from "./public-portfolio";
export function snapshotEnabled(){return process.env.PUBLIC_SNAPSHOT_ENABLED==="1";}
export async function markSnapshotDirty(){
 if(snapshotEnabled())await db()`UPDATE public_snapshot_state SET revision=revision+1 WHERE id=1`;
}
export async function snapshotStatus(){
 if(!snapshotEnabled())return {enabled:false};
 const [row]=await db()`SELECT revision::text,published_revision::text,published_at,last_error,lease_until>now() AS publishing FROM public_snapshot_state WHERE id=1`;
 return {enabled:true,...row};
}
export async function publishSnapshot(force=false){
 if(!snapshotEnabled())return {enabled:false,published:false};
 const sql=db(),token=process.env.PAGES_GITHUB_DISPATCH_TOKEN;
 if(!token)throw Error("Pages publishing dispatcher not configured");
 const [r]=await sql`UPDATE public_snapshot_state SET lease_until=now()+interval '5 minutes',last_error=NULL WHERE id=1 AND (lease_until IS NULL OR lease_until<=now()) AND (revision>published_revision OR ${force}) RETURNING revision::text`;
 if(!r)return {enabled:true,published:false,pending:true};
 try{
  const response=await fetch("https://api.github.com/repos/bchbenjamin/bchbenjamin/actions/workflows/publish-pages.yml/dispatches",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:JSON.stringify({ref:"main"}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Pages deployment dispatch rejected");
  return {enabled:true,published:false,pending:true,queued:true,revision:r.revision};
 }catch(e){
  await sql`UPDATE public_snapshot_state SET last_error='Pages deployment dispatch failed; retry required',lease_until=NULL WHERE id=1`;throw e;
 }
}
