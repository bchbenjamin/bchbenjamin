"use client";
import {useEffect,useState} from "react";
import {playJellyBeanTone,stopJellyBeanTone} from "./JellyBeanSound";
const key="jb-alarm-v1";
type Alarm={at:number;enabled:boolean};
function read():Alarm|null{try{const a=JSON.parse(localStorage.getItem(key)||"null");return a&&typeof a.at==="number"&&Number.isFinite(a.at)&&typeof a.enabled==="boolean"?a:null}catch{return null}}
function save(a:Alarm|null){try{if(a)localStorage.setItem(key,JSON.stringify(a));else localStorage.removeItem(key);}catch{}window.dispatchEvent(new Event("jb-alarm-change"));}
export function JellyBeanAlarmRuntime(){
 const [ringing,setRinging]=useState(false),[blocked,setBlocked]=useState(false);
 useEffect(()=>{const tick=()=>{const a=read();if(!a?.enabled||a.at>Date.now())return;save({...a,enabled:false});if(Date.now()-a.at>5*60*1000)return;setRinging(true);void playJellyBeanTone("alarm",true).then(ok=>setBlocked(!ok))};const id=window.setInterval(tick,500);tick();return()=>{clearInterval(id);stopJellyBeanTone()}},[]);
 if(!ringing)return null;
 return <div role="alertdialog" aria-label="Alarm ringing" className="jb-overlay jb-alarm-overlay"><div className="jb-alarm-dialog"><h3>Alarm</h3><p>{blocked?"Tap Play alarm to enable sound.":"Your alarm is ringing."}</p>{blocked&&<button onClick={()=>void playJellyBeanTone("alarm",true).then(ok=>setBlocked(!ok))}>Play alarm</button>}<button onClick={()=>{stopJellyBeanTone();setRinging(false);}}>Dismiss</button><button onClick={()=>{stopJellyBeanTone();setRinging(false);save({at:Date.now()+300000,enabled:true})}}>Snooze 5 minutes</button></div></div>;
}
export default function JellyBeanClock(){
 const [alarm,setAlarm]=useState<Alarm|null>(null),[time,setTime]=useState("07:00");
 useEffect(()=>{const refresh=()=>setAlarm(read());refresh();window.addEventListener("jb-alarm-change",refresh);return()=>window.removeEventListener("jb-alarm-change",refresh)},[]);
 return <div className="jb-sound-settings"><h3>Clock</h3><section><b>Alarm</b><label>Time<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label><button onClick={()=>{const [h,m]=time.split(":").map(Number);if(!Number.isFinite(h)||!Number.isFinite(m))return;const date=new Date();date.setHours(h,m,0,0);if(date.getTime()<=Date.now())date.setDate(date.getDate()+1);save({at:date.getTime(),enabled:true});}}>Set alarm</button>{alarm?.enabled&&<><p>Next alarm: {new Date(alarm.at).toLocaleString()}</p><button onClick={()=>save(null)}>Cancel alarm</button></>}</section><small>Keep this website open. Browser autoplay and background throttling may delay or block alarms.</small></div>
}
