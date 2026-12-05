import {PDFDocument,rgb} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {readFile} from "node:fs/promises";
import type {SiteContent} from "../../src/lib/content";
const tokens=(s:string)=>new Set(s.toLowerCase().match(/[a-z][a-z0-9+#.]{2,}/g)||[]);
export async function generateResume(site:SiteContent,jd:string|null,fontPath:string){
 const terms=tokens(jd??"");
 const score=(s:string)=>[...tokens(s)].filter(x=>terms.has(x)).length;
 const choose=<T,>(xs:T[],n:number)=>jd?xs.map((x,i)=>({x,i,score:score(JSON.stringify(x))})).sort((a,b)=>b.score-a.score||a.i-b.i).filter(x=>x.score>0).slice(0,n).map(x=>x.x):xs;
 const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
 const font=await doc.embedFont(await readFile(fontPath),{subset:true});
 let page=doc.addPage([595,842]),y=800;
 function line(s:unknown,size=10){const v=String(s??"").replace(/[\u0000-\u001f]/g," ").trim();if(!v)return;let row="";function flush(){if(!row)return;if(y<50){page=doc.addPage([595,842]);y=800}page.drawText(row,{font,size,x:44,y:y-size,color:rgb(.12,.14,.17)});y-=size+5;row=""}
 for(const word of v.split(/\s+/)){if(font.widthOfTextAtSize(row+" "+word,size)>507)flush();if(font.widthOfTextAtSize(word,size)>507){for(const c of word){if(font.widthOfTextAtSize(row+c,size)>507)flush();row+=c}}else row+=(row?" ":"")+word;}flush()}
 function heading(s:string){y-=10;line(s.toUpperCase(),12)}
 line(site.owner.name,22);line(site.owner.headline||site.owner.role,12);line([site.owner.email,site.owner.website,site.owner.github,site.owner.linkedin].filter(Boolean).join(" · "),9);
 heading("Profile");line(site.owner.intro);
 const exp=choose(site.experience,6);if(exp.length){heading("Experience");for(const x of exp){line(x.title+" — "+x.organization,12);line(x.period,9);line(x.description)}}
 heading("Education");for(const x of site.education){line(x.qualification+" — "+x.institution,12);line([x.fieldOfStudy,x.period,x.grade].filter(Boolean).join(" · "),9);line(x.description)}
 const skills=choose(site.skillGroups,8);if(skills.length){heading("Skills");for(const x of skills)line(x.name+": "+x.skills.join(", "))}
 const projects=choose(site.projects,6);if(projects.length){heading("Projects");for(const x of projects){line(x.name,12);line(x.summary||x.description);line(x.stack.join(", "),9)}}
 const achievements=choose(site.achievements,6);if(achievements.length){heading("Achievements");for(const x of achievements){line(x.title,12);line(x.detail)}}
 return doc.save();
}
