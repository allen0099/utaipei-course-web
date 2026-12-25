import { expect, test } from "vitest";

import { PartialCourse } from "@/interfaces/globals.ts";
import { isCancelledCourse, isOtherClassCourse } from "@/utils/course-class.ts";

test.each([
  ["微積分 (停開)", true],
  ["臺灣壯遊 (未開課)", true],
  ["開課實務", false],
])("%s cancelled: %s", (name, expected) => {
  expect(isCancelledCourse({ name })).toBe(expected);
});

test.each([
  ["71001811", false], // 本班
  ["19071411", true], // 體育課程，有自己的班級課表
  ["XS001702", false], // 校共同科目開的博士班必修
  [undefined, false],
])("offered by %s, seen from 71001811: %s", (classCode, expected) => {
  const course = { name: "課", classCode } as PartialCourse;

  expect(isOtherClassCourse(course, "71001811")).toBe(expected);
  expect(isOtherClassCourse(course)).toBe(false);
});
