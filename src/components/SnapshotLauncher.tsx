"use client";
import {useEffect,useState} from "react";
import Image from "next/image";
import JellyBeanExperience from "@/components/JellyBeanExperience";
import {parseSnapshot,type PublicSnapshot} from "@/lib/snapshot";
const url=(process.env.NEXT_PUBLIC_SNAPSHOT_ORIGIN||"https://assets.bchbenjamin.in").replace(/\/$/,"")+"/data/portfolio.json";
export default function SnapshotLauncher({initialApp=null}:{initialApp?:string|null}){
 const [snapshot,setSnapshot]=useState<PublicSnapshot|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[project,setProject]=useState<string|null>(null);
 useEffect(()=>{
  const abort=new AbortController();
  void fetch(url,{credentials:"omit",signal:abort.signal,cache:"no-cache"}).then(async r=>{if(!r.ok)throw Error("Snapshot unavailable");return parseSnapshot(await r.json())}).then(s=>{setSnapshot(s);setError(false);const match=location.pathname.match(/^\/projects\/([^/]+)\/?$/);if(match){try{setProject(decodeURIComponent(match[1]));}catch{setProject(null)}}}).catch(()=>{if(!abort.signal.aborted)setError(true)});
  return()=>abort.abort();
 },[attempt]);
 if(!snapshot)return <div className="jb-boot" role="status">{error?<><p>Portfolio temporarily unavailable.</p><button onClick={()=>{setError(false);setAttempt(v=>v+1)}}>Retry</button></>:<><Image src="/logo.svg" alt="" width={104} height={134} unoptimized/><p>Starting portfolio</p><span className="jb-boot-progress"><i/></span></>}</div>;
 return <JellyBeanExperience site={snapshot.site} initialApp={initialApp} initialProject={project}/>;
}
