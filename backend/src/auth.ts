import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {createRemoteJWKSet,jwtVerify} from "jose";
import type {FastifyReply,FastifyRequest} from "fastify";
import type {Store} from "./store";
export const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
const token=()=>randomBytes(32).toString("base64url");
export type Identity={subject:string;scopes:Set<string>};
export const ownerScopes=new Set(["portfolio:read","portfolio:edit","portfolio:publish","portfolio:resume"]);
export function createAuth(store:Store,env:NodeJS.ProcessEnv=process.env){
 const issuer=env.CONEALE_OIDC_ISSUER?.replace(/\/$/,""),origin=env.PORTFOLIO_ORIGIN?.replace(/\/$/,""),client=env.PORTFOLIO_OIDC_CLIENT_ID,secret=env.PORTFOLIO_OIDC_CLIENT_SECRET,subject=env.PORTFOLIO_OWNER_SUBJECT,resource=env.PORTFOLIO_OAUTH_RESOURCE;
 const ready=!!(issuer&&origin&&client&&secret&&subject&&resource&&origin.startsWith("https://")&&issuer.startsWith("https://"));
 const jwks=ready?createRemoteJWKSet(new URL(issuer+"/jwks")):undefined;
 const cookie={path:"/",httpOnly:true,secure:true,sameSite:"lax" as const};
 async function login(_req:FastifyRequest,reply:FastifyReply){
  if(!ready)return reply.code(503).send({error:"Coneale client is not configured"});
  const state=token(),verifier=token(),nonce=token();const now=Date.now();
  store.db.prepare("DELETE FROM oauth_pending WHERE expires<?").run(now);
  store.db.prepare("INSERT INTO oauth_pending VALUES (?,?,?,?)").run(hash(state),verifier,nonce,now+300000);
  const query=new URLSearchParams({client_id:client!,response_type:"code",redirect_uri:origin+"/oauth/callback",scope:"openid portfolio:admin",resource:resource!,state,nonce,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"});
  return reply.setCookie("portfolio_state",state,{...cookie,maxAge:300}).redirect(issuer+"/auth?"+query);
 }
 async function callback(req:FastifyRequest,reply:FastifyReply){
  if(!ready)return reply.code(503).send({error:"Coneale client not configured"});
  const q=req.query as Record<string,unknown>,state=typeof q.state==="string"?q.state:"",expected=req.cookies.portfolio_state||"";
  if(!state||!expected||Buffer.byteLength(state)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(state),Buffer.from(expected))||q.iss!==issuer||typeof q.code!=="string")return reply.code(401).send({error:"Invalid authorization callback"});
  const pending=store.db.prepare("DELETE FROM oauth_pending WHERE hash=? AND expires>? RETURNING verifier,nonce").get(hash(state),Date.now());
  if(!pending)return reply.code(401).send({error:"Expired authorization request"});
  const r=await fetch(issuer+"/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:"Basic "+Buffer.from(client+":"+secret).toString("base64")},body:new URLSearchParams({grant_type:"authorization_code",code:q.code,redirect_uri:origin+"/oauth/callback",code_verifier:String(pending.verifier),resource:resource!}),signal:AbortSignal.timeout(10000)});
  if(!r.ok)return reply.code(401).send({error:"Authorization exchange rejected"});
  const result=await r.json();if(typeof result.id_token!=="string"||!String(result.scope??"").split(" ").includes("portfolio:admin"))return reply.code(403).send({error:"Portfolio scope missing"});
  const {payload}=await jwtVerify(result.id_token,jwks!,{issuer,audience:client,algorithms:["RS256","ES256"]});
  if(payload.sub!==subject||payload.nonce!==pending.nonce)return reply.code(403).send({error:"Owner identity rejected"});
  const session=token();store.db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  store.db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(hash(session),subject!,Date.now()+3600000);
  return reply.clearCookie("portfolio_state",cookie).setCookie("portfolio_session",session,{...cookie,maxAge:3600}).redirect("/admin");
 }
 async function identify(req:FastifyRequest):Promise<Identity|null>{
  if(!ready)return null;
  const raw=req.cookies.portfolio_session;
  if(raw){const row=store.db.prepare("SELECT subject FROM sessions WHERE hash=? AND expires>?").get(hash(raw),Date.now());if(row?.subject===subject)return {subject:subject!,scopes:ownerScopes}}
  const bearer=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9._~+/-]{20,4096})$/)?.[1];
  const endpoint=env.PORTFOLIO_INTROSPECTION_URL,id=env.PORTFOLIO_INTROSPECTION_ID,key=env.PORTFOLIO_INTROSPECTION_SECRET;
  if(!bearer||!endpoint||!id||!key)return null;
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:"Basic "+Buffer.from(id+":"+key).toString("base64")},body:new URLSearchParams({token:bearer,token_type_hint:"access_token"}),signal:AbortSignal.timeout(5000)});
   if(!r.ok)return null;const v=await r.json();
   const aud=Array.isArray(v.aud)?v.aud:[v.aud];
   if(v.active!==true||v.iss!==issuer||v.sub!==subject||!aud.includes(resource)||typeof v.exp!=="number"||v.exp<=Date.now()/1000)return null;
   return {subject:subject!,scopes:new Set(String(v.scope??"").split(" ").filter(s=>ownerScopes.has(s)))};
  }catch{return null}
 }
 function logout(req:FastifyRequest,reply:FastifyReply){if(req.cookies.portfolio_session)store.db.prepare("DELETE FROM sessions WHERE hash=?").run(hash(req.cookies.portfolio_session));return reply.clearCookie("portfolio_session",cookie).code(204).send()}
 return {ready,origin,login,callback,identify,logout};
}
