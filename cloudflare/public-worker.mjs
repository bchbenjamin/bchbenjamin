const ASSETS_ORIGIN="__ASSET_ORIGIN__",ADMIN_ORIGIN="__ADMIN_ORIGIN__";
const SITE="https://www.bchbenjamin.in";
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const short=s=>String(s??"").replace(/\s+/g," ").trim().slice(0,300);
const paths=["/","/about","/projects","/experience","/links","/contact"];
const response=(body,type="text/plain; charset=utf-8",status=200)=>new Response(body,{status,headers:{"Content-Type":type,"Cache-Control":"public, max-age=0, s-maxage=30, must-revalidate","X-Content-Type-Options":"nosniff"}});
async function snapshot(){
 const r=await fetch(ASSETS_ORIGIN+"/data/portfolio.json",{cf:{cacheEverything:true,cacheTtl:30}});if(!r.ok)throw Error("Snapshot unavailable");
 const x=await r.json();if(x.schema!==1||!x.site?.owner||!Array.isArray(x.site.projects))throw Error("Snapshot invalid");return x.site;
}
const worker={async fetch(request,env){
 const url=new URL(request.url);if(/\.(?:txt|rsc)$/.test(url.pathname)&&url.pathname.startsWith("/projects/"))return env.ASSETS.fetch(request);const path=url.pathname.replace(/\/$/,"")||"/";
 if(["/admin","/login","/contact/verify"].includes(path)){return Response.redirect(ADMIN_ORIGIN+(path==="/contact/verify"?path+url.search:"/developer-entry"),302);}
 if(path==="/share-image")return Response.redirect(ASSETS_ORIGIN+"/share-preview.png",302);
 if(path==="/robots.txt")return response("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /login\nSitemap: "+SITE+"/sitemap.xml\n");
 try{
  const site=await snapshot(),owner=site.owner;
  const projects=site.projects.filter(p=>/^[a-z0-9-]+$/i.test(p.slug));
  if(path==="/sitemap.xml"){return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...paths,...projects.map(p=>"/projects/"+p.slug)].map(p=>"<url><loc>"+escapeHtml(SITE+p)+"</loc></url>").join("")+"</urlset>","application/xml; charset=utf-8")}
  if(path==="/llms.txt"||path==="/ln.txt"){return response(["# "+owner.name,owner.intro||owner.headline,"## Projects",...projects.map(p=>"- ["+p.name+"]("+SITE+"/projects/"+p.slug+"): "+p.summary),"## Experience",...site.experience.map(e=>"- "+e.title+" — "+e.organization+": "+e.description),"## Achievements",...site.achievements.map(a=>"- "+a.title+": "+a.detail)].join("\n\n"));}
  const project=path.startsWith("/projects/")?projects.find(p=>path==="/projects/"+p.slug):null;
  if(path.startsWith("/projects/")&&!project)return response("Project unavailable","text/plain; charset=utf-8",404);
  const shell=project?"/projects/":path==="/"?"/":path+"/";
  const asset=await env.ASSETS.fetch(new Request(new URL(shell,url),request));
  if(!asset.ok||!asset.headers.get("content-type")?.includes("text/html"))return asset;
  const title=project?project.name+" — "+owner.name:owner.name+" — Portfolio";
  const description=short(project?(project.summary||project.description):(owner.intro||owner.headline));
  const image=ASSETS_ORIGIN+"/share-preview.png";
  const meta='<meta property="og:type" content="website"><meta property="og:title" content="'+escapeHtml(title)+'"><meta property="og:description" content="'+escapeHtml(description)+'"><meta property="og:url" content="'+escapeHtml(SITE+path)+'"><meta property="og:image" content="'+escapeHtml(image)+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escapeHtml(title)+'"><meta name="twitter:description" content="'+escapeHtml(description)+'"><meta name="twitter:image" content="'+escapeHtml(image)+'"><link rel="canonical" href="'+escapeHtml(SITE+path)+'">';
  const schema={"@context":"https://schema.org","@type":project?"CreativeWork":"ProfilePage",name:title,url:SITE+path,description,...(!project?{mainEntity:{"@type":"Person",name:owner.name,description:owner.intro,sameAs:[owner.github,owner.linkedin].filter(Boolean)}}:{})};
  // The no-JS fallback contains the same public information as the interactive launcher.
  const fallback="<noscript><main><h1>"+escapeHtml(title)+"</h1><p>"+escapeHtml(project?(project.description||project.summary):owner.intro)+"</p>"+(project?"":projects.map(p=>'<p><a href="/projects/'+escapeHtml(p.slug)+'">'+escapeHtml(p.name)+'</a> — '+escapeHtml(p.summary)+'</p>').join(""))+"</main></noscript>";
  const transformed=new HTMLRewriter().on("title",{element(e){e.setInnerContent(title)}}).on('meta[name="description"]',{element(e){e.setAttribute("content",description)}}).on("head",{element(e){e.append(meta+'<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,"\\u003c")+"</script>",{html:true})}}).on("body",{element(e){e.append(fallback,{html:true})}}).transform(asset);
  const headers=new Headers(transformed.headers);headers.set("Cache-Control","public, max-age=0, s-maxage=30, must-revalidate");headers.delete("content-length");return new Response(transformed.body,{status:transformed.status,headers});
 }catch{return response("Portfolio temporarily unavailable. Please try again.","text/plain; charset=utf-8",503);}
}};

export default worker;
