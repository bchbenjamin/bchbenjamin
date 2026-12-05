export const COPY_DEFAULTS={
 welcome:"WELCOME TO MY PORTFOLIO",welcomeFallback:"Explore my projects, experience and skills.",
 projectsLink:"Projects",aboutLink:"About me",experienceLink:"Experience",welcomeHint:"Tap an app or swipe across home screens.",
 exploreApps:"Explore all apps ›",story:"MY STORY",location:"LOCATION",github:"GITHUB",
 githubDescription:"Explore public repositories and current engineering work.",githubAction:"OPEN GITHUB ↗",
 projects:"SELECTED PROJECTS",experience:"EXPERIENCE",education:"EDUCATION",skills:"SKILLS & TOOLS",
 certifications:"LICENSES & CERTIFICATIONS",achievements:"ACHIEVEMENTS",contact:"CONTACT",gallery:"GALLERY",
 links:"Links",chessDescription:"Choose a chess platform.",chess:"CHESS",birthdayTitle:"Birthday",birthdayDetail:"Annual birthday",
 birthdayMonthDay:"12-13"
};
export type CopyKey=keyof typeof COPY_DEFAULTS;
export type PortfolioCopy=Partial<Record<CopyKey,string>>;
export type CalendarEvent={date:string;title:string;detail:string};
export function normalizePortfolioCopy(v:unknown):PortfolioCopy{
 if(!v||typeof v!=="object"||Array.isArray(v))return {};
 return Object.fromEntries(Object.entries(v).filter(([key,value])=>Object.hasOwn(COPY_DEFAULTS,key)&&typeof value==="string"&&value.length<=500&&(key!=="birthdayMonthDay"||value===""||/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value))));
}
export function normalizeCalendarEvents(v:unknown):CalendarEvent[]{
 if(!Array.isArray(v))return [];
 return v.slice(0,100).filter(e=>e&&typeof e.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number.isFinite(Date.parse(e.date))&&typeof e.title==="string"&&e.title.trim()&&typeof e.detail==="string").map(e=>({date:e.date,title:e.title.slice(0,150),detail:e.detail.slice(0,1000)}));
}
export function portfolioCopy(v:unknown,key:CopyKey){return normalizePortfolioCopy(v)[key]??COPY_DEFAULTS[key]}
