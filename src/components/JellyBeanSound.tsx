"use client";
import {useEffect,useRef,useState} from "react";
const tones={
 notification:["Aldebaran","Beat_Box_Android","Cricket","Doink","Pixiedust","Tinkerbell"],
 alarm:["Alarm_Beep_01","Alarm_Beep_02","Alarm_Buzzer","Alarm_Classic","Cesium"],
 ringtone:["ANDROMEDA","Aquila","Carina","FreeFlight","Orion","Ring_Classic_01"]
} as const;
type Kind=keyof typeof tones;
type Settings={notification:string;alarm:string;ringtone:string;effects:boolean;volume:number};
const defaults:Settings={notification:"Aldebaran",alarm:"Alarm_Classic",ringtone:"Orion",effects:false,volume:0.45};
const key="jb-sound-settings-v1";
export function readSettings():Settings{
 try{const s=JSON.parse(localStorage.getItem(key)||"{}");return {
 notification:tones.notification.includes(s.notification)?s.notification:defaults.notification,
 alarm:tones.alarm.includes(s.alarm)?s.alarm:defaults.alarm,
 ringtone:tones.ringtone.includes(s.ringtone)?s.ringtone:defaults.ringtone,
 effects:s.effects===true,volume:typeof s.volume==="number"&&Number.isFinite(s.volume)?Math.max(0,Math.min(1,s.volume)):defaults.volume
 };}catch{return {...defaults};}
}
let currentTone:HTMLAudioElement|null=null;
export function stopJellyBeanTone(){currentTone?.pause();currentTone=null;}
export async function playJellyBeanTone(kind:Kind,loop=false){
 const s=readSettings();stopJellyBeanTone();if(s.volume===0)return false;
 const a=new Audio("/jellybean/sounds/"+kind+"/"+s[kind]+".ogg");currentTone=a;a.volume=s.volume;a.loop=loop;
 try{await a.play();return true;}catch{if(currentTone===a)currentTone=null;return false;}
}
export function playJellyBeanEffect(name:"Effect_Tick"|"camera_click"|"KeypressStandard"|"Unlock"){
 const s=readSettings();if(!s.effects||s.volume===0)return;
 const a=new Audio("/jellybean/sounds/effects/"+name+".ogg");a.volume=s.volume;void a.play().catch(()=>{});
}
export default function JellyBeanSound(){
 const [settings,setSettings]=useState(defaults),[status,setStatus]=useState("");
 const audio=useRef<HTMLAudioElement|null>(null);
 useEffect(()=>{setSettings(readSettings());return()=>{audio.current?.pause();};},[]);
 function update(p:Partial<Settings>){const next={...settings,...p};setSettings(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{setStatus("Preferences cannot be saved in this browser.");}if(audio.current)audio.current.volume=next.volume;}
 function preview(kind:Kind,name:string){
 audio.current?.pause();const a=new Audio("/jellybean/sounds/"+kind+"/"+name+".ogg");audio.current=a;a.volume=settings.volume;
 setStatus("");void a.play().catch(()=>setStatus("Unable to play this sound in your browser."));
 }
 return <div className="jb-sound-settings"><h3>Sound</h3><section><b>General</b><label className="jb-settings-row"><span>Volume</span><input aria-label="Preview volume" type="range" min="0" max="1" step="0.05" value={settings.volume} onChange={e=>update({volume:Number(e.target.value)})}/></label><label className="jb-settings-row"><span>Touch sounds</span><input type="checkbox" checked={settings.effects} onChange={e=>update({effects:e.target.checked})}/></label></section><section><b>Ringtones &amp; notifications</b>{(["ringtone","notification","alarm"] as const).map(kind=><div key={kind} className="jb-sound-row"><label><span>{kind==="ringtone"?"Phone ringtone":kind==="alarm"?"Default alarm sound":"Default notification sound"}</span><select value={settings[kind]} onChange={e=>{update({[kind]:e.target.value});preview(kind,e.target.value);}}>{tones[kind].map(name=><option key={name} value={name}>{name.replaceAll("_"," ")}</option>)}</select></label><button type="button" onClick={()=>preview(kind,settings[kind])}>Preview</button></div>)}<button type="button" onClick={()=>{audio.current?.pause();}}>Stop preview</button><button type="button" onClick={()=>{audio.current?.pause();void playJellyBeanTone("ringtone").then(ok=>setStatus(ok?"Simulated incoming call":"Sound blocked by browser."));}}>Simulate incoming call</button><button type="button" onClick={stopJellyBeanTone}>Stop ringing</button></section><p role="status">{status}</p><small>These settings are stored only in this browser. They do not change your real device. Alarms run only while this portfolio is open.</small></div>;
}
