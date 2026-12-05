import {afterEach,expect,it} from "vitest";
import {Store,sanitizeSite} from "../backend/src/store";
import {buildServer} from "../backend/src/server";
import {ownerScopes} from "../backend/src/auth";
import {PDFDocument} from "pdf-lib";
const stores:Store[]=[];
const create=()=>{const store=new Store(":memory:");stores.push(store);return store};
afterEach(()=>{for(const s of stores.splice(0))s.db.close()});
it("seeds SQLite, isolates draft and evidence from publication and rejects stale writes",()=>{
 const s=create(),d=s.read("draft");const name=d.site.owner.name;d.site.owner.name="Draft Example";
 const next=s.save(d.site,d.revision,"fixture");expect(s.read("published").site.owner.name).toBe(name);
 expect(()=>s.save(d.site,d.revision,"fixture")).toThrow();
 const evidence=s.read("resume_source");evidence.site.owner.intro="PRIVATE-EVIDENCE-FIXTURE";
 s.saveResumeSource(evidence.site,evidence.revision,"fixture");
 expect(JSON.stringify(s.read("published"))).not.toContain("PRIVATE-EVIDENCE-FIXTURE");
 expect(s.publish(next.revision,"fixture").site.owner.name).toBe("Draft Example");
 expect(JSON.stringify(s.read("published"))).not.toContain("PRIVATE-EVIDENCE-FIXTURE");
 expect(s.db.prepare("PRAGMA integrity_check").get()?.integrity_check).toBe("ok");
});
it("does not allow unknown private keys or executable links into public content",()=>{
 const s=create(),d=s.read("draft").site;const v={...d,owner:{...d.owner,secret:"private"}};
 expect(JSON.stringify(sanitizeSite(v))).not.toContain('"secret"');
 expect(()=>sanitizeSite({...d,owner:{...d.owner,github:"javascript:alert(1)"}})).toThrow();
});
it("denies anonymous access and serves only the published snapshot",async()=>{
 const s=create(),app=await buildServer({store:s,env:{NODE_ENV:"test"}});try{
 expect((await app.inject({method:"GET",url:"/health"})).json().database).toBe("sqlite");
 expect((await app.inject({method:"GET",url:"/api/admin/draft"})).statusCode).toBe(401);
 expect((await app.inject({method:"GET",url:"/api/admin/resume-source"})).statusCode).toBe(401);
 expect((await app.inject({method:"POST",url:"/mcp",payload:{jsonrpc:"2.0",id:1,method:"tools/list"}})).statusCode).toBe(401);
 expect((await app.inject({method:"GET",url:"/login"})).statusCode).toBe(503);
 expect((await app.inject({method:"GET",url:"/data/portfolio.json"})).json().schema).toBe(1);
 }finally{await app.close()}
});
it("returns private PDFs to scoped MCP callers and denies insufficient scopes",async()=>{
 const s=create(),app=await buildServer({store:s,env:{NODE_ENV:"test"},identify:async req=>req.headers.authorization==="Bearer fixture-owner"?{subject:"fixture",scopes:ownerScopes}:req.headers.authorization==="Bearer fixture-read"?{subject:"fixture",scopes:new Set(["portfolio:read"])}:null});
 try{
 const request=(credential:string,name:string,args:object)=>app.inject({method:"POST",url:"/mcp",headers:{authorization:credential},payload:{jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}}});
 const denied=await request("Bearer fixture-read","portfolio_generate_resume",{});expect(denied.json().error).toBeDefined();
 const result=await request("Bearer fixture-owner","portfolio_generate_resume",{});const content=result.json().result.content;
 const id=JSON.parse(content[0].text).id;
 const pdf=Buffer.from(content[1].resource.blob,"base64");
 expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(0);
 expect((await app.inject({method:"GET",url:"/api/admin/resumes/"+id})).statusCode).toBe(401);
 expect((await app.inject({method:"GET",url:"/api/admin/resumes/"+id,headers:{authorization:"Bearer fixture-owner"}})).rawPayload.equals(pdf)).toBe(true);
 expect((await app.inject({method:"GET",url:"/data/portfolio.json"})).body).not.toContain(id);
 }finally{await app.close()}
});
