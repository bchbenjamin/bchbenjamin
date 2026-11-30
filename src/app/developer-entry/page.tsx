"use client";
import {useEffect} from "react";
import {grantAdminEntry} from "@/lib/admin-entry";
import HoloAuth from "@/components/HoloAuth";
// Cosmetic launcher entry only. Google OIDC and TOTP still protect every owner API.
export default function DeveloperEntryPage(){
 useEffect(()=>{grantAdminEntry();window.location.replace("/admin")},[]);
 return <HoloAuth><p>Opening developer options…</p></HoloAuth>;
}
