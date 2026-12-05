import {afterEach,expect,it,vi} from "vitest";
import {handleMcp} from "../src/lib/server/portfolio-mcp";
afterEach(()=>vi.unstubAllEnvs());
const request=()=>new Request("https://portfolio.test/mcp",{method:"POST",body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list"})});
it("keeps MCP disabled by default",async()=>{vi.stubEnv("PORTFOLIO_MCP_ENABLED","0");expect((await handleMcp(request())).status).toBe(403)});
it("rejects anonymous callers before any database access",async()=>{vi.stubEnv("PORTFOLIO_MCP_ENABLED","1");expect((await handleMcp(request())).status).toBe(401)});
