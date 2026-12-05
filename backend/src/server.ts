import Fastify,{type FastifyRequest,type FastifyReply} from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {Store,obj} from "./store";
import {createAuth,type Identity} from "./auth";
import {generateResume} from "./resume";
export async function buildServer(opts:{store:Store;env?:NodeJS.ProcessEnv;identify?:(r:FastifyRequest)=>Promise<Identity|null>;root?:string}){
 const {store}=opts,env=opts.env??process.env,root=opts.root??process.cwd();
 const app=Fastify({logger:false,bodyLimit:512*1024,trustProxy:false});
 await app.register(cookie);await app.register(rateLimit,{max:60,timeWindow:"1 minute"});
 const auth=createAuth(store,env),identify=opts.identify??auth.identify;
 app.addHook("onSend",async(_req,res,payload)=>{res.header("X-Content-Type-Options","nosniff").header("Referrer-Policy","no-referrer").header("X-Frame-Options","DENY");return payload});
 app.setErrorHandler((e,_req,res)=>{const code=(e as {statusCode?:number}).statusCode;return res.code(code&&code>=400&&code<500?code:400).send({error:"Request rejected"})});
 async function requireScope(req:FastifyRequest,res:FastifyReply,scope:string){
  res.header("Cache-Control","private, no-store");
  if(!["GET","HEAD"].includes(req.method)&&req.cookies.portfolio_session&&req.headers.origin!==auth.origin){res.code(403).send({error:"Invalid request origin"});return null}
  const who=await identify(req);if(!who){res.code(401).send({error:"Authentication required"});return null}
  if(!who.scopes.has(scope)){res.code(403).send({error:"Scope required"});return null}return who;
 }
 app.get("/health",async()=>({status:"UP",database:"sqlite",authConfigured:auth.ready}));
 app.get("/login",{config:{rateLimit:{max:10,timeWindow:"1 minute"}}},auth.login);
 app.get("/oauth/callback",auth.callback);
 app.post("/logout",async(req,res)=>{if(req.headers.origin!==auth.origin)return res.code(403).send({error:"Invalid origin"});return auth.logout(req,res)});
 app.get("/admin",async(req,res)=>{res.header("Cache-Control","private, no-store").header("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");if(!await identify(req))return res.redirect("/login");return res.type("text/html").send(await readFile(resolve(root,"backend/admin/index.html"),"utf8"))});
 app.get("/admin/assets/app.js",async(_req,res)=>res.type("text/javascript").send(await readFile(resolve(root,"backend/admin/app.js"),"utf8")));
 app.get("/admin/assets/style.css",async(_req,res)=>res.type("text/css").send(await readFile(resolve(root,"backend/admin/style.css"),"utf8")));
 app.get("/data/portfolio.json",async(_req,res)=>{const p=store.read("published");res.header("Cache-Control","public, max-age=60");return {schema:1,revision:String(p.revision),publishedAt:new Date().toISOString(),site:p.site}});
 app.get("/api/admin/draft",async(req,res)=>{if(!await requireScope(req,res,"portfolio:read"))return;return store.read("draft")});
 app.put("/api/admin/draft",async(req,res)=>{const who=await requireScope(req,res,"portfolio:edit");if(!who)return;const p=obj(req.body);return store.save(p.site,Number(p.revision),who.subject)});
 app.post("/api/admin/publish",async(req,res)=>{const who=await requireScope(req,res,"portfolio:publish");if(!who)return;return store.publish(Number(obj(req.body).revision),who.subject)});
 const font=resolve(root,"backend/assets/DejaVuSans.ttf");
 let generating=false;
 async function makeResume(jd:unknown,who:Identity){
  if(jd!==undefined&&jd!==null&&(typeof jd!=="string"||jd.trim().length<80||jd.length>30000))throw Error("Invalid JD");
  if(generating)throw Error("Resume worker busy");generating=true;
  try{const pdf=await generateResume(store.read("resume_source").site,typeof jd==="string"?jd:null,font);const id=store.putResume(pdf,typeof jd==="string"?jd:null,who.subject);return {id,pdf}}finally{generating=false}
 }
 app.get("/api/admin/resume-source",async(req,res)=>{if(!await requireScope(req,res,"portfolio:resume"))return;return store.read("resume_source")});
 app.put("/api/admin/resume-source",async(req,res)=>{const who=await requireScope(req,res,"portfolio:resume");if(!who)return;const p=obj(req.body);return store.saveResumeSource(p.site,Number(p.revision),who.subject)});
 app.post("/api/admin/resumes",async(req,res)=>{const who=await requireScope(req,res,"portfolio:resume");if(!who)return;const {id}=await makeResume(obj(req.body).jobDescription,who);return {id}});
 app.get<{Params:{id:string}}>("/api/admin/resumes/:id",async(req,res)=>{if(!await requireScope(req,res,"portfolio:resume"))return;const pdf=store.getResume(req.params.id);if(!pdf)return res.code(404).send({error:"Not found"});return res.type("application/pdf").header("Content-Disposition","attachment; filename=resume.pdf").send(Buffer.from(pdf))});
 const tools=[
 {name:"portfolio_get_draft",scope:"portfolio:read",description:"Retrieve the private editable website draft.",inputSchema:{type:"object",properties:{}}},
 {name:"portfolio_save_draft",scope:"portfolio:edit",description:"Save a complete draft with its revision. Does not publish.",inputSchema:{type:"object",properties:{site:{type:"object"},revision:{type:"integer"}},required:["site","revision"]}},
 {name:"portfolio_generate_resume",scope:"portfolio:resume",description:"Generate a private ATS resume; optional job description.",inputSchema:{type:"object",properties:{jobDescription:{type:"string"}}}},
 {name:"portfolio_get_resume",scope:"portfolio:resume",description:"Retrieve a private PDF by ID.",inputSchema:{type:"object",properties:{id:{type:"string"}},required:["id"]}}
 ];
 const text=(v:unknown)=>({type:"text",text:JSON.stringify(v)});
 const pdfContent=(id:string,pdf:Uint8Array)=>({type:"resource",resource:{uri:"portfolio://private/resume/"+id,mimeType:"application/pdf",blob:Buffer.from(pdf).toString("base64")}});
 app.post("/mcp",async(req,res)=>{
  res.header("Cache-Control","private, no-store");
  if(!req.headers.authorization||req.cookies.portfolio_session)return res.code(401).send({error:"Bearer credential required"});
  const who=await identify(req);if(!who)return res.code(401).send({error:"Authentication required"});
  const m=obj(req.body),id=m.id??null;
  const rpc=(result:unknown)=>({jsonrpc:"2.0",id,result});
  const err=(code:number,message:string)=>({jsonrpc:"2.0",id,error:{code,message}});
  if(m.jsonrpc!=="2.0")return err(-32600,"Invalid request");
  if(m.method==="initialize")return rpc({protocolVersion:"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"coneale-portfolio",version:"0.2.0"}});
  if(m.method==="notifications/initialized")return res.code(202).send();
  if(m.method==="ping")return rpc({});
  if(m.method==="tools/list")return rpc({tools:tools.filter(t=>who.scopes.has(t.scope)).map(({scope,...t})=>t)});
  if(m.method!=="tools/call")return err(-32601,"Unknown method");
  const p=obj(m.params),a=obj(p.arguments??{}),t=tools.find(t=>t.name===p.name);
  if(!t||!who.scopes.has(t.scope))return err(-32602,"Tool not allowed");
  try{
   if(t.name==="portfolio_get_draft")return rpc({content:[text(store.read("draft"))]});
   if(t.name==="portfolio_save_draft")return rpc({content:[text(store.save(a.site,Number(a.revision),who.subject))]});
   if(t.name==="portfolio_generate_resume"){const {id,pdf}=await makeResume(a.jobDescription,who);return rpc({content:[text({id}),pdfContent(id,pdf)]})}
   const pdf=store.getResume(String(a.id));if(!pdf)throw Error("Unknown resume");return rpc({content:[pdfContent(String(a.id),pdf)]});
  }catch{return rpc({isError:true,content:[text({error:"Operation rejected"})]})}
 });
 return app;
}
