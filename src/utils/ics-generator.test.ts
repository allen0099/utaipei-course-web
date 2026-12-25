import { expect, test } from "vitest";

import { CampusTimeMapping } from "@/interfaces/globals.ts";
import { convertCourses } from "@/utils/convert-course.ts";
import { campusMappingOf, generateICSContent } from "@/utils/ics-generator.ts";

const mapping = (
  campus: CampusTimeMapping["campus"],
  name: string,
  startTime: string,
  endTime: string,
): CampusTimeMapping => ({
  campus,
  name,
  periods: [{ period: 11, startTime, endTime, label: "" }],
});
const boai = mapping("main", "博愛校區", "18:10", "19:00");
const tianmu = mapping("secondary", "天母校區", "18:30", "19:15");

const base = { name: "課", class: "班", teacher: "師", time: "(三) 11" };
const exportICS = (course: object, yms?: string) =>
  generateICSContent(
    convertCourses([{ ...base, code: "1938", ...course }]),
    (slot) => campusMappingOf(slot, [boai, tianmu], boai),
    "課表",
    {
      start: new Date(2026, 8, 7),
      end: new Date(2026, 11, 27),
      holidays: new Set(),
    },
    yms,
  );

test("each course uses its own campus, the switch is only a fallback", () => {
  // 教室前綴優先於開課校區：天母開的課也可能在博愛上。
  expect(exportICS({ classroom: "天母 D412" })).toContain(":20260909T183000");
  expect(exportICS({ campus: "天母", classroom: "教室未定" })).toContain(
    ":20260909T183000",
  );
  expect(exportICS({ campus: "天母", classroom: "博愛 G316" })).toContain(
    ":20260909T181000",
  );
  expect(exportICS({ class: "通識課程 (天母)" })).toContain(":20260909T183000");
  expect(exportICS({})).toContain(":20260909T181000");
});

test("UID carries the semester, timestamps and UNTIL are UTC", () => {
  const ics = exportICS({}, "115#1");

  expect(ics).toContain("UID:course-115-1-1938-2-11@utaipei-course-helper");
  expect(ics).not.toContain(exportICS({}, "114#1").match(/^UID.*$/m)![0]);
  expect(ics).toMatch(/^DTSTAMP:\d{8}T\d{6}Z\r?$/m);
  expect(ics).toContain("UNTIL=20261227T155959Z");
});
