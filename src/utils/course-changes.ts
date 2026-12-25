import { PartialCourse } from "@/interfaces/globals.ts";
import { convertCourses } from "@/utils/convert-course.ts";
import { isCancelledCourse } from "@/utils/course-class.ts";

export type ChangedField =
  "name" | "time" | "classroom" | "teacher" | "credits";

export interface CourseChange {
  /** 要顯示的那一筆（查得到就是最新的，查不到就是加入時的快照）。 */
  course: PartialCourse;
  cancelled: boolean;
  /** 該學年期的課程資料裡已經沒有這個代碼。 */
  unlisted: boolean;
  /** 跟加入時不同的欄位；空字串代表未定。 */
  fields: { field: ChangedField; before: string; after: string }[];
}

/** 「教室未定」「博愛教室未定」與空白是同一件事。 */
const settledText = (value: string) =>
  value.includes("未定") ? "" : value.replace(/\s+/g, " ").trim();

/** 「(五) 6-9」與「(五) 8-9 (五) 6-7」是同一段時間，比對要看實際佔的節次。 */
const occupiedPeriods = (course: PartialCourse) =>
  [
    ...new Set(
      convertCourses([course]).flatMap((slot) =>
        Array.from(
          { length: slot.duration || 1 },
          (_, index) => `${slot.day}-${slot.period + index}`,
        ),
      ),
    ),
  ]
    .sort()
    .join();

const changedFields = (
  before: PartialCourse,
  after: PartialCourse,
): CourseChange["fields"] => {
  const fields: CourseChange["fields"] = [];
  const compare = (field: ChangedField, normalize = settledText) => {
    const from = before[field];
    const to = after[field];

    // 缺欄位代表資料來源看不到（舊分享連結與 extraCourses 只有五欄），不是異動。
    if (from === undefined || to === undefined) return;
    if (normalize(from) === normalize(to)) return;

    fields.push({ field, before: settledText(from), after: settledText(to) });
  };

  // 校方偶爾只改標點旁的空白（「專題研究 / 專題實習」）。
  compare("name", (value) => value.replace(/\s+/g, ""));
  if (occupiedPeriods(before) !== occupiedPeriods(after)) compare("time");
  compare("classroom");
  // 各來源的教師欄寫法不同（會混進「電腦教室」），只有兩邊都是 courses.json
  // 的完整資料才比得準。
  if (before.credits !== undefined && after.credits !== undefined) {
    compare("teacher");
  }
  compare("credits", (value) => String(Number.parseFloat(value)));

  return fields;
};

/**
 * 把存下來的課程快照換成最新資料，並列出哪些課跟加入時不一樣。
 *
 * 一門都不會少：查不到的課保留快照、標成 unlisted，由使用者決定要不要移除。
 */
export const refreshCourses = (
  snapshots: PartialCourse[],
  byCode: Map<string, PartialCourse>,
): { courses: PartialCourse[]; changes: CourseChange[] } => {
  const changes: CourseChange[] = [];

  const courses = snapshots.map((snapshot) => {
    const latest = byCode.get(snapshot.code);
    // 最新資料只剩五欄時，學分、教室等仍沿用快照裡有的。
    const course =
      latest && latest.credits === undefined
        ? { ...snapshot, ...latest }
        : (latest ?? snapshot);
    const change: CourseChange = {
      course,
      cancelled: isCancelledCourse(course),
      unlisted: !latest,
      fields: latest ? changedFields(snapshot, latest) : [],
    };

    if (change.cancelled || change.unlisted || change.fields.length > 0) {
      changes.push(change);
    }

    return course;
  });

  return { courses, changes };
};
