import {timingSafeEqual} from "node:crypto";
import {db} from "@/lib/server/public-portfolio";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const secret=process.env.PAGES_PUBLISH_CALLBACK_SECRET;
 const received=request.headers.get("authorization")||"";
 const expected=secret?"Bearer "+secret:"";
 if(!expected||Buffer.byteLength(expected)!==Buffer.byteLength(received)||!timingSafeEqual(Buffer.from(expected),Buffer.from(received)))return new Response(null,{status:401});
 try{
  const origin=process.env.PAGES_PUBLIC_ORIGIN;
  if(!origin||!/^https:\/\/[^/]+$/.test(origin))throw Error("Pages origin missing");
  const r=await fetch(origin+"/data/portfolio.json?verify="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("Active snapshot unavailable");
  const s=await r.json();
  if(s.schema!==1||!/^\d+$/.test(s.sourceRevision||""))throw Error("Invalid source revision");
  // Callback is sent by the deployment pipeline only after old deployment cleanup.
  const [row]=await db()`UPDATE public_snapshot_state SET published_revision=${s.sourceRevision}::bigint,published_at=now(),lease_until=NULL,last_error=NULL WHERE id=1 AND published_revision<=${s.sourceRevision}::bigint AND revision>=${s.sourceRevision}::bigint RETURNING published_revision::text`;
  if(!row)return new Response(null,{status:409});
  return Response.json({published:true,revision:row.published_revision});
 }catch{return new Response(null,{status:503});}
}
