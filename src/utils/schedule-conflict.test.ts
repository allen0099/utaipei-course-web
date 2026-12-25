import { expect, test } from "vitest";

import { buildCourseColumns } from "@/components/course-columns.tsx";
import { convertCourses } from "@/utils/convert-course.ts";
import { findScheduleConflicts } from "@/utils/schedule-conflict.ts";

const course = (code: string, time: string) => ({
  code,
  name: code,
  class: "",
  teacher: "",
  time,
});

test("only overlapping slots of different courses conflict", () => {
  const conflicts = findScheduleConflicts(
    convertCourses([
      course("1", "(四) 2-4 (四) 4"),
      course("2", "(四) 4-5"),
      course("3", "(五) 2-4"),
    ]),
  );
  const codes = [...conflicts.values()].flatMap(
    (item) => item.conflictingCourseCodes,
  );

  expect(new Set(codes)).toEqual(new Set(["1", "2"]));
});

test("the conflict column is not treated as empty for conflicting courses", () => {
  const [column] = buildCourseColumns(["conflict"], {
    conflictNamesByCourseCode: new Map([["1", new Set(["2"])]]),
  });

  expect(column.isEmpty?.(course("1", ""))).toBe(false);
  expect(column.isEmpty?.(course("3", ""))).toBe(true);
});
