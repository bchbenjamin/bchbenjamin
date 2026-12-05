import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {expect,it} from "vitest";
it("ships original sound files matching the pinned source manifest",()=>{
 const root="public/jellybean/sounds/";
 const manifest=JSON.parse(readFileSync(root+"sources.json","utf8")) as {path:string;sha256:string;bytes:number}[];
 expect(manifest).toHaveLength(21);
 for(const entry of manifest){const data=readFileSync(root+entry.path);expect(data.subarray(0,4).toString()).toBe("OggS");expect(data.length).toBe(entry.bytes);expect(createHash("sha256").update(data).digest("hex")).toBe(entry.sha256);}
});
