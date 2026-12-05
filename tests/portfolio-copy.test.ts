import {expect,it} from "vitest";
import {normalizePortfolioCopy,normalizeCalendarEvents,portfolioCopy} from "../src/lib/portfolio-copy";
it("allows only known bounded public copy",()=>{expect(normalizePortfolioCopy({welcome:"Hello",secret:"private",birthdayMonthDay:"2004-12-13"})).toEqual({welcome:"Hello"});expect(portfolioCopy({birthdayMonthDay:""},"birthdayMonthDay")).toBe("");});
it("filters invalid dates and private calendar fields",()=>{expect(normalizeCalendarEvents([{date:"2026-12-06",title:"Event",detail:"Public",secret:"private"},{date:"bad",title:"X",detail:"X"}])).toEqual([{date:"2026-12-06",title:"Event",detail:"Public"}]);});
