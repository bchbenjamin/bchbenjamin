import type {ReactNode} from "react";
import Link from "next/link";
export default function HoloAuth({children,title="Developer workspace"}:{children:ReactNode;title?:string}){
 return <div className="kippo-auth"><header className="kippo-section-head"><p>Portfolio / Private workspace</p><h1>{title}</h1></header>{children}<Link className="button button-quiet" href="/">Return to launcher</Link></div>;
}
