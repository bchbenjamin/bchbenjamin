import {db} from "./public-portfolio";
import {ApiError,sha256,type Owner,audit} from "./owner-auth";
import {body,sanitize,uuid} from "./admin-content";
import {siteConfig} from "./admin-config";
import {resume} from "./admin-resume";
import {resources} from "./admin-resources";
type Args=Record<string,unknown>;
const tool=(name:string,description:string,scope:string,properties:Record<string,unknown>,required:string[]=[])=>({name,description,scope,inputSchema:{type:"object",properties,required,additionalProperties:false}});
const definitions=[
 tool("portfolio_list_editable_fields","List editable CMS resources and fields.","portfolio:read",{}),
 tool("portfolio_get_content","Read owner-authorized content, including visibility settings.","portfolio:private-read",{resource:{type:"string"},id:{type:"string"}},["resource"]),
 tool("portfolio_get_site_draft","Read current draft site configuration.","portfolio:private-read",{}),
 tool("portfolio_update_site_draft","Replace site configuration draft without publishing.","portfolio:propose",{configuration:{type:"object"}},["configuration"]),
 tool("portfolio_propose_content_edit","Submit a validated CMS create or update for owner review.","portfolio:propose",{resource:{type:"string"},operation:{enum:["CREATE","UPDATE"]},id:{type:"string"},fields:{type:"object"}},["resource","operation","fields"]),
 tool("portfolio_generate_resume","Generate a private ATS PDF. Omit jobDescription for general resume.","portfolio:resume",{jobDescription:{type:"string",minLength:80,maxLength:30000}}),
 tool("portfolio_get_resume","Retrieve a private resume PDF by ID.","portfolio:resume",{id:{type:"string"}},["id"])
];
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const rpc=(id:unknown,result:unknown)=>reply({jsonrpc:"2.0",id,result});
const error=(id:unknown,code:number,message:string)=>reply({jsonrpc:"2.0",id,error:{code,message}});
const text=(data:unknown)=>({content:[{type:"text",text:JSON.stringify(data)}]});
const quotas=new Map<string,{minute:number;count:number}>();
function rateLimit(id:string){
 const minute=Math.floor(Date.now()/60000);
 if(quotas.size>1000)for(const [k,v] of quotas)if(v.minute!==minute)quotas.delete(k);
 const v=quotas.get(id);if(v?.minute===minute&&v.count>=20)throw new ApiError(429,"Rate limit exceeded");
 quotas.set(id,{minute,count:v?.minute===minute?v.count+1:1});
}
async function authenticate(request:Request){
 if(process.env.PORTFOLIO_MCP_ENABLED!=="1")throw new ApiError(403,"Agent access disabled");
 const m=/^Bearer (bch_pat_[A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization")||"");
 if(!m)throw new ApiError(401,"Scoped agent token required");
 const sql=db(),[r]=await sql.query("SELECT id,scopes FROM agent_api_tokens WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()",[sha256(m[1])]);
 if(!r)throw new ApiError(401,"Invalid or expired agent token");
 rateLimit(String(r.id));
 await sql.query("UPDATE agent_api_tokens SET last_used_at=now() WHERE id=$1::uuid",[r.id]);
 return {scopes:new Set(String(r.scopes).split(",")),actor:{issuer:"portfolio-agent",subject:String(r.id),name:"Scoped portfolio agent",email:"",token_hash:"",csrf_token:"",elevated:false,configured:false} as Owner};
}
const request=(method:string,args?:unknown)=>new Request("https://portfolio.internal/",{method,headers:{"Content-Type":"application/json"},...(args===undefined?{}:{body:JSON.stringify(args)})});
function object(v:unknown):Args{if(!v||typeof v!=="object"||Array.isArray(v))throw new ApiError(400,"Object required");return v as Args;}
async function privatePDF(id:unknown,a:Owner){
 if(!uuid(id))throw new ApiError(400,"Invalid resume ID");
 const r=await resume(request("GET"),[id,"download"],a);
 if(!(r instanceof Response))throw new ApiError(404,"Resume unavailable");
 const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>4*1024*1024)throw new ApiError(413,"Resume too large for MCP");
 await audit(a,"DOWNLOAD","resume",id);
 return {type:"resource",resource:{uri:"portfolio://private/resumes/"+id,mimeType:"application/pdf",blob:bytes.toString("base64")}};
}
async function call(name:string,args:Args,a:Owner){
 if(name==="portfolio_list_editable_fields")return text(Object.fromEntries(Object.entries(resources).map(([k,v])=>[k,Object.keys(v.fields)])));
 if(name==="portfolio_get_content"){
  const resource=String(args.resource),spec=Object.hasOwn(resources,resource)?resources[resource]:null;
  if(!spec||args.id!==undefined&&!uuid(args.id))throw new ApiError(400,"Invalid resource or ID");
  const rows=await db().query("SELECT * FROM "+spec.table+(args.id?" WHERE id=$1::uuid":" ORDER BY "+spec.order+" LIMIT 100"),args.id?[args.id]:[]);
  return text(rows);
 }
 if(name==="portfolio_get_site_draft")return text(await siteConfig(request("GET"),[],a));
 if(name==="portfolio_update_site_draft"){
  const cfg=object(args.configuration);
  if(!cfg.home||!cfg.launcher)throw new ApiError(400,"Complete home and launcher configuration required");
  return text(await siteConfig(request("PUT",cfg),[],a));
 }
 if(name==="portfolio_propose_content_edit"){
  const resource=String(args.resource),operation=String(args.operation),fields=object(args.fields),id=args.id;
  if(!["CREATE","UPDATE"].includes(operation)||operation==="UPDATE"&&!uuid(id)||operation==="CREATE"&&id!==undefined)throw new ApiError(400,"Invalid edit operation");
  const {values}=sanitize(resource,fields,operation==="CREATE");
  if(Object.keys(fields).some(k=>!Object.hasOwn(resources[resource].fields,k))||values.some(v=>!Object.values(resources[resource].fields).includes(v.column)))throw new ApiError(400,"Unsupported field");
  const [r]=await db().query("INSERT INTO agent_change_proposals(resource,operation,target_id,payload,status,created_by) VALUES ($1,$2,$3::uuid,$4::jsonb,'PENDING_REVIEW',$5) RETURNING id,status",[resource,operation,id??null,JSON.stringify(fields),a.subject]);
  await audit(a,"PROPOSE",resource,r.id);return text(r);
 }
 if(name==="portfolio_generate_resume"){
  const jd=args.jobDescription;
  if(jd!==undefined&&(typeof jd!=="string"||jd.trim().length<80||jd.length>30000))throw new ApiError(400,"Invalid job description");
  const result=await resume(request("POST",{mode:jd?"job":"general",jobDescription:jd,templateId:"ats"}),["generate"],a);
  const data=object(result);
  return {content:[{type:"text",text:JSON.stringify(data)},await privatePDF(data.id,a)]};
 }
 if(name==="portfolio_get_resume")return {content:[await privatePDF(args.id,a)]};
 throw new ApiError(404,"Unknown tool");
}
export async function handleMcp(req:Request){
 let auth;try{auth=await authenticate(req)}catch(e){return reply({error:e instanceof ApiError?e.message:"Authentication unavailable"},e instanceof ApiError?e.status:503)}
 let id:unknown=null;
 try{
  const msg=await body(req);id=msg.id??null;
  if(msg.jsonrpc!=="2.0"||typeof msg.method!=="string")return error(id,-32600,"Invalid request");
  if(msg.method==="initialize")return rpc(id,{protocolVersion:"2025-03-26",capabilities:{tools:{listChanged:false}},serverInfo:{name:"coneale-portfolio",version:"0.1.0"}});
  if(msg.method==="notifications/initialized")return new Response(null,{status:202,headers:{"Cache-Control":"no-store"}});
  if(msg.method==="ping")return rpc(id,{});
  if(msg.method==="tools/list")return rpc(id,{tools:definitions.filter(t=>auth.scopes.has(t.scope)).map(({name,description,inputSchema})=>({name,description,inputSchema}))});
  if(msg.method!=="tools/call")return error(id,-32601,"Method not found");
  const p=object(msg.params),name=String(p.name),def=definitions.find(t=>t.name===name);
  if(!def||!auth.scopes.has(def.scope))return error(id,-32602,"Tool unavailable for this token");
  try{return rpc(id,await call(name,object(p.arguments??{}),auth.actor))}
  catch(e){return rpc(id,{isError:true,content:[{type:"text",text:e instanceof ApiError?e.message:"Operation unavailable"}]})}
 }catch(e){return error(id,-32600,e instanceof ApiError?e.message:"Invalid request")}
}
