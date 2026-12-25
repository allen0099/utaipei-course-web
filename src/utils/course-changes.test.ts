import { expect, test } from "vitest";

import { PartialCourse } from "@/interfaces/globals.ts";
import { refreshCourses } from "@/utils/course-changes.ts";

const snapshot: PartialCourse = {
  code: "2860",
  name: "專題研究 / 專題實習",
  class: "班",
  teacher: "王小明",
  time: "(五) 6-9",
  classroom: "博愛教室未定",
  credits: "3.0",
};
const refresh = (
  latest: PartialCourse | null,
  from: PartialCourse = snapshot,
) => refreshCourses([from], new Map(latest ? [[latest.code, latest]] : []));

test("harmless differences are not reported", () => {
  const { changes } = refresh({
    ...snapshot,
    name: "專題研究/專題實習",
    time: "(五) 8-9 (五) 6-7",
    classroom: "教室未定",
    credits: "3",
    nameEn: "Special Project",
  });

  expect(changes).toEqual([]);
});

test("a five-field record keeps what the snapshot knew and is not a change", () => {
  const { code, name, time, teacher } = snapshot;
  const partial = { code, name, time, teacher: `${teacher}, 電腦教室` };
  const { courses, changes } = refresh({ ...partial, class: "班" });

  expect(changes).toEqual([]);
  expect(courses[0].credits).toBe("3.0");
  // 反過來：舊分享連結匯入的五欄快照，補上完整資料也不算異動。
  expect(refresh(snapshot, { ...partial, class: "班" }).changes).toEqual([]);
});

test("time, room and cancellation are reported and the latest data wins", () => {
  const latest = {
    ...snapshot,
    name: `${snapshot.name} (停開)`,
    time: "(四) 6-9",
    classroom: "博愛 G406",
  };
  const { courses, changes } = refresh(latest);

  expect(courses).toEqual([latest]);
  expect(changes[0].cancelled).toBe(true);
  expect(changes[0].fields.map(({ field }) => field)).toEqual([
    "name",
    "time",
    "classroom",
  ]);
  // 存回最新資料之後不再有「異動」，但停開仍要提醒。
  expect(refresh(latest, latest).changes).toMatchObject([
    { cancelled: true, fields: [] },
  ]);
});

test("a course missing from the catalogue is kept and flagged", () => {
  const { courses, changes } = refresh(null);

  expect(courses).toEqual([snapshot]);
  expect(changes).toMatchObject([{ unlisted: true, fields: [] }]);
});
