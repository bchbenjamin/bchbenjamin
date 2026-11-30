export function publicContactOrigin(value:string|null,admin=process.env.FRONTEND_URL||"https://www.bchbenjamin.in",publicSite=process.env.PUBLIC_FRONTEND_ORIGIN||""){
 return !!value&&[admin,publicSite].filter(Boolean).map(x=>x.replace(/\/$/,"")).includes(value);
}
export function publicCors(request:Request):Record<string,string>{
 const origin=request.headers.get("origin");
 if(!publicContactOrigin(origin))return {};
 return {"Access-Control-Allow-Origin":origin!,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
}
