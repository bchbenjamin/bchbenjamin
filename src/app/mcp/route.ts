import {handleMcp} from "@/lib/server/portfolio-mcp";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const POST=handleMcp;
const deny=()=>new Response(null,{status:405,headers:{"Allow":"POST","Cache-Control":"no-store"}});
export const GET=deny,PUT=deny,DELETE=deny,PATCH=deny;
