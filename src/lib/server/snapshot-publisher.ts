import {AwsClient} from "aws4fetch";
import {randomUUID} from "node:crypto";
import {db} from "./public-portfolio";
import {getSiteContent} from "../content";
import {makeSnapshot,mediaKey,validAsset,type PublicAsset} from "../snapshot";
import {GET as renderPreview} from "@/app/share-image/route";
const cacheControl="public, max-age=0, s-maxage=30, must-revalidate";
const snapshotKey="data/portfolio.json";
export function snapshotEnabled(){return process.env.PUBLIC_SNAPSHOT_ENABLED==="1";}
function storage(){
 const {R2_ACCOUNT_ID,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY,R2_PUBLIC_BUCKET,R2_PUBLIC_ORIGIN,CF_ZONE_ID,CF_CACHE_PURGE_TOKEN}=process.env;
 if(!R2_ACCOUNT_ID||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY||!R2_PUBLIC_BUCKET||!R2_PUBLIC_ORIGIN||!CF_ZONE_ID||!CF_CACHE_PURGE_TOKEN)throw Error("Snapshot storage or cache purge configuration missing");
 if(!/^[a-f0-9]{32}$/.test(R2_ACCOUNT_ID)||!/^[a-z0-9-]{3,63}$/.test(R2_PUBLIC_BUCKET)||!/^https:\/\/[^/]+\/?$/.test(R2_PUBLIC_ORIGIN))throw Error("Invalid storage configuration");
 const base="https://"+R2_ACCOUNT_ID+".r2.cloudflarestorage.com/"+R2_PUBLIC_BUCKET;
 const aws=new AwsClient({accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY,service:"s3",region:"auto",retries:1});
 const call=async(key:string,method:string,headers:Record<string,string>={},body?:Uint8Array)=>{
  const response=await aws.fetch(base+"/"+key.split("/").map(encodeURIComponent).join("/"),{method,headers,body:body?new Uint8Array(body):undefined,signal:AbortSignal.timeout(12000)});
  if(!response.ok&&!(response.status===404&&["HEAD","DELETE"].includes(method)))throw Error("Object storage "+method+" failed ("+response.status+")");
  return response;
 };
 const list=async()=>{
  const keys:string[]=[];let token="";
  do{
   const url=new URL(base);url.searchParams.set("list-type","2");url.searchParams.set("prefix","media/");if(token)url.searchParams.set("continuation-token",token);
   const r=await aws.fetch(url.href,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("Object inventory unavailable");
   const xml=await r.text();
   for(const match of xml.matchAll(/<Key>(media\/[0-9a-f-]{36})<\/Key>/gi))keys.push(match[1]);
   const next=xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1]??"";
   token=next.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">");
   if(xml.includes("<IsTruncated>true</IsTruncated>")&&!token)throw Error("Incomplete inventory");
   if(keys.length>10000)throw Error("Snapshot asset count limit");
  }while(token);
  return keys;
 };
 const purge=async(keys:string[])=>{
  const unique=[...new Set(keys)];
  for(let i=0;i<unique.length;i+=30){
   const r=await fetch("https://api.cloudflare.com/client/v4/zones/"+CF_ZONE_ID+"/purge_cache",{method:"POST",headers:{Authorization:"Bearer "+CF_CACHE_PURGE_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({files:unique.slice(i,i+30).map(k=>new URL(k,R2_PUBLIC_ORIGIN.replace(/\/$/,"")+"/").href)}),signal:AbortSignal.timeout(10000)});
   if(!r.ok||!(await r.json()).success)throw Error("CDN cache purge failed");
  }
 };
 return {origin:R2_PUBLIC_ORIGIN,call,list,purge};
}
export async function markSnapshotDirty(){
 if(!snapshotEnabled())return;
 await db()`UPDATE public_snapshot_state SET revision=revision+1 WHERE id=1`;
}
export async function snapshotStatus(){
 if(!snapshotEnabled())return {enabled:false};
 const [row]=await db()`SELECT revision::text,published_revision::text,published_at,last_error,lease_until>now() AS publishing FROM public_snapshot_state WHERE id=1`;
 return {enabled:true,...row};
}
export async function publishSnapshot(force=false){
 if(!snapshotEnabled())return {enabled:false,published:false};
 const sql=db(),lease=randomUUID();
 const [claimed]=await sql`UPDATE public_snapshot_state SET lease_id=${lease}::uuid,lease_until=now()+interval '2 minutes',last_error=NULL WHERE id=1 AND (lease_until IS NULL OR lease_until<=now()) AND (revision>published_revision OR ${force}) RETURNING revision::text`;
 if(!claimed){const [state]=await sql`SELECT revision>published_revision AS pending FROM public_snapshot_state WHERE id=1`;return {enabled:true,published:false,pending:!!state?.pending};}
 try{
  const store=storage();
  const rows=await sql`SELECT id::text,content_type,byte_size,updated_at::text AS revision FROM public_media_assets WHERE visibility='PUBLIC' AND content_type IN ('image/jpeg','image/png','image/webp','image/gif','application/pdf','video/mp4','video/webm') ORDER BY id` as PublicAsset[];
  const assets=rows.filter(validAsset);
  if(assets.length!==rows.length||assets.length>2000||assets.reduce((n,a)=>n+Number(a.byte_size),0)>2*1024*1024*1024)throw Error("Public media safety limit exceeded");
  const allowed=new Set(assets.map(a=>mediaKey(a.id))),changed:string[]=[];
  // Remove revoked objects first. Only stable public keys are used; no retained historical snapshots.
  const stale=(await store.list()).filter(key=>!allowed.has(key));
  for(const key of stale){await store.call(key,"DELETE");changed.push(key);}
  if(stale.length)await store.purge(stale);
  for(const asset of assets){
   const key=mediaKey(asset.id),head=await store.call(key,"HEAD");
   if(head.ok&&head.headers.get("x-amz-meta-revision")===asset.revision&&Number(head.headers.get("content-length"))===Number(asset.byte_size))continue;
   const [file]=await sql`SELECT encode(file_bytes,'base64') AS data FROM public_media_assets WHERE id=${asset.id}::uuid AND updated_at=${asset.revision}::timestamptz AND visibility='PUBLIC'`;
   if(!file)throw Error("Public media changed during publication");
   const bytes=Buffer.from(file.data,"base64");
   if(bytes.length!==Number(asset.byte_size))throw Error("Public media length mismatch");
   await store.call(key,"PUT",{"Content-Type":asset.content_type,"Cache-Control":cacheControl,"x-amz-meta-revision":asset.revision},bytes);changed.push(key);
  }
  const site=await getSiteContent();
  const payload=makeSnapshot(site,assets,store.origin,String(claimed.revision));
  const json=Buffer.from(JSON.stringify(payload));
  if(json.length>2*1024*1024)throw Error("Snapshot too large");
  // Reject stale publication if another admin mutation happened while building.
  const [fresh]=await sql`SELECT revision::text FROM public_snapshot_state WHERE id=1 AND lease_id=${lease}::uuid AND lease_until>now()`;
  if(!fresh||fresh.revision!==claimed.revision)throw Error("Publication changed; retry required");
  const preview=await renderPreview();
  if(!preview.ok)throw Error("Share preview unavailable");
  const [latest]=await sql`SELECT revision::text FROM public_snapshot_state WHERE id=1 AND lease_id=${lease}::uuid AND lease_until>now()`;
  if(!latest||latest.revision!==claimed.revision)throw Error("Publication changed; retry required");
  await store.call("share-preview.png","PUT",{"Content-Type":"image/png","Cache-Control":cacheControl},new Uint8Array(await preview.arrayBuffer()));
  await store.call(snapshotKey,"PUT",{"Content-Type":"application/json; charset=utf-8","Cache-Control":cacheControl},json);
  await store.purge([...changed,"share-preview.png",snapshotKey]);
  await sql`UPDATE public_snapshot_state SET published_revision=${claimed.revision}::bigint,published_at=now(),last_error=NULL,lease_id=NULL,lease_until=NULL WHERE id=1 AND lease_id=${lease}::uuid`;
  return {enabled:true,published:true,revision:claimed.revision,assets:assets.length,bytes:json.length};
 }catch(e){
  // Never persist credentials, signed URLs or raw SDK errors.
  await sql`UPDATE public_snapshot_state SET last_error='Publication failed; check storage and retry',lease_id=NULL,lease_until=NULL WHERE id=1 AND lease_id=${lease}::uuid`;
  throw e;
 }
}
