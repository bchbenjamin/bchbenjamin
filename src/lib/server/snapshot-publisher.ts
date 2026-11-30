import {db} from "./public-portfolio";
export function snapshotEnabled(){return process.env.PUBLIC_SNAPSHOT_ENABLED==="1";}
export async function markSnapshotDirty(){
 if(snapshotEnabled())await db()`UPDATE public_snapshot_state SET revision=revision+1 WHERE id=1`;
}
async function reconcile(){
 const origin=process.env.PAGES_PUBLIC_ORIGIN;
 if(!origin||!/^https:\/\/[^/]+$/.test(origin))return;
 try{
  const response=await fetch(origin+"/data/portfolio.json?status="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(5000)});
  if(!response.ok)return;
  const snapshot=await response.json();
  if(snapshot.schema!==1||!/^\d+$/.test(snapshot.sourceRevision||""))return;
  await db()`UPDATE public_snapshot_state SET published_revision=${snapshot.sourceRevision}::bigint,published_at=now(),lease_until=NULL,last_error=NULL WHERE id=1 AND published_revision<${snapshot.sourceRevision}::bigint AND revision>=${snapshot.sourceRevision}::bigint`;
 }catch{/* Keep pending state if CDN status cannot be verified. */}
}
export async function snapshotStatus(){
 if(!snapshotEnabled())return {enabled:false};
 await reconcile();
 const [row]=await db()`SELECT revision::text,published_revision::text,published_at,last_error,lease_until>now() AS publishing FROM public_snapshot_state WHERE id=1`;
 return {enabled:true,...row};
}
export async function publishSnapshot(force=false){
 if(!snapshotEnabled())return {enabled:false,published:false};
 await reconcile();
 const sql=db();
 const hook=process.env.PAGES_DEPLOY_HOOK;
 if(!hook||!/^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[a-zA-Z0-9_-]+$/.test(hook))throw Error("Pages deployment hook not configured");
 // Coalesce repeated mutations while a Pages build is queued.
 const [r]=await sql`UPDATE public_snapshot_state SET lease_until=now()+interval '5 minutes',last_error=NULL WHERE id=1 AND (lease_until IS NULL OR lease_until<=now()) AND (revision>published_revision OR ${force}) RETURNING revision::text`;
 if(!r)return {enabled:true,published:false,pending:true};
 try{
  const response=await fetch(hook,{method:"POST",signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Pages build trigger rejected");
  // A hook acceptance is not proof of publication.
  return {enabled:true,published:false,pending:true,queued:true,revision:r.revision};
 }catch(e){
  await sql`UPDATE public_snapshot_state SET last_error='Pages build trigger failed; retry required',lease_until=NULL WHERE id=1`;throw e;
 }
}
