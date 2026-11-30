import {POST as maintain} from "../../v1/internal/maintenance/route";
import {publishSnapshot,snapshotEnabled} from "@/lib/server/snapshot-publisher";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(request:Request){
 const response=await maintain(request);
 if(!response.ok||!snapshotEnabled())return response;
 try{return Response.json({...await response.json(),snapshot:await publishSnapshot()});}
 catch{return Response.json({...await response.json(),snapshot:{published:false,pending:true}},{status:503});}
}
export const GET=POST;
