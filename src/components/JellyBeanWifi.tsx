"use client";
import {useEffect,useState} from "react";

type ConnectionInfo={type?:string;effectiveType?:string};
export default function JellyBeanWifi(){
 const [connection,setConnection]=useState("Checking connection…");
 useEffect(()=>{
  const info=()=>{const c=(navigator as Navigator&{connection?:ConnectionInfo}).connection;setConnection(!navigator.onLine?"Offline":c?.type==="wifi"?"Wi-Fi connected":c?.type==="cellular"?"Mobile data connected":"Internet connected · network type unavailable");};
  info();window.addEventListener("online",info);window.addEventListener("offline",info);
  return()=>{window.removeEventListener("online",info);window.removeEventListener("offline",info);};
 },[]);
 return <div className="jb-wifi-screen">
  <div className="jb-wifi-state"><span className="jb-wifi-indicator" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M2 10a23 23 0 0 1 28 0M7 16a15 15 0 0 1 18 0M12 22a7 7 0 0 1 8 0" fill="none" stroke="currentColor" strokeWidth="2.5"/><circle cx="16" cy="27" r="2" fill="currentColor"/></svg></span><div><b>Network connection</b><small>{connection}</small></div></div>
  <h3>INTERNET SPEED TEST</h3>
  <a className="jb-wifi-external" href="https://speed.cloudflare.com/" target="_blank" rel="noopener noreferrer">Start speed test ↗</a>
  <p className="jb-wifi-note">Opens the independent Cloudflare internet speed test in a new tab.</p>
 </div>;
}
