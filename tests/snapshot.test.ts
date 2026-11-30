import {expect,it} from "vitest";
import {makeSnapshot,parseSnapshot,validAsset,type PublicAsset} from "../src/lib/snapshot";
import {site} from "../src/lib/content";
const id="12345678-1234-1234-1234-123456789012",hidden="22345678-1234-1234-1234-123456789012";
const asset:PublicAsset={id,content_type:"image/jpeg",byte_size:123,revision:"1"};
const media=(id:string)=>({id,original_filename:"photo.jpg",content_type:"image/jpeg",url:"/api/v1/public/media/"+id});
it("copies only visible media and rewrites its URLs off Vercel",()=>{
 const result=makeSnapshot({...site,owner:{...site.owner,photoUrl:media(hidden).url},gallery:[media(id),media(hidden)],files:[],notifications:[]},[asset],"https://assets.example.com","2");
 expect(result.site.gallery).toHaveLength(1);
 expect(result.site.gallery[0].url).toBe("https://assets.example.com/media/"+id+".jpg");
 expect(result.site.owner.photoUrl).toBeUndefined();
 expect(JSON.stringify(result)).not.toContain(hidden);
 expect(parseSnapshot(JSON.parse(JSON.stringify(result))).revision).toBe("2");
});
it("rejects unsafe media and invalid snapshot schemas",()=>{
 expect(validAsset({...asset,content_type:"image/svg+xml"})).toBe(false);
 expect(validAsset({...asset,byte_size:12582913})).toBe(false);
 expect(()=>parseSnapshot({schema:2})).toThrow();
});
it("never publishes private API URLs as images",()=>{
 const s=makeSnapshot({...site,owner:{...site.owner,photoUrl:"https://www.bchbenjamin.in/api/v1/admin/media/"+id}},[asset],"https://assets.example.com","1");
 expect(s.site.owner.photoUrl).toBeUndefined();
});
