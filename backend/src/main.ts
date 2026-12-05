import {Store} from "./store";
import {buildServer} from "./server";
async function main(){
 const path=process.env.PORTFOLIO_SQLITE_PATH;if(!path)throw Error("PORTFOLIO_SQLITE_PATH required");
 const store=new Store(path),app=await buildServer({store});
 await app.listen({host:"127.0.0.1",port:Number(process.env.PORTFOLIO_PORT||"8780")});
 console.log("Portfolio backend ready");
 for(const signal of ["SIGTERM","SIGINT"])process.once(signal,()=>{void app.close().then(()=>{store.db.close();process.exit(0)})});
}
void main().catch(e=>{console.error("Portfolio startup failed",e instanceof Error?e.message:"unknown");process.exit(1)});
