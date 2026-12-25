import { PartialCourse, WeeklyScheduleCourse } from "@/interfaces/globals.ts";

const MIN_PERIOD = 1;
const MAX_PERIOD = 14;

const convertCourse = (course: PartialCourse): WeeklyScheduleCourse[] => {
  // Example time format: "(二) 8-9", "(一) 8-10 (二) 8-10 (四) 8-10 (五) 8-10", "(二) 3-4"
  const timePattern = /\((\S)\)\s*(\d+)(-(\d+))?/g;
  const dayMap: { [key: string]: number } = {
    一: 0,
    二: 1,
    三: 2,
    四: 3,
    五: 4,
    六: 5,
    日: 6,
  };

  // 上課時間看人在哪一間教室，所以教室前綴（「天母 D412」）優先於開課校區；
  // 有一門天母開的課其實在博愛上。通識的五欄資料兩者都沒有，校區寫在班級結尾
  // （「通識課程 (博愛)」）；都看不出來才留空。
  const campus =
    /^(博愛|天母)/.exec(course.classroom ?? "")?.[0] ??
    (course.campus || /\((博愛|天母)\)$/.exec(course.class ?? "")?.[1]);

  const courses: WeeklyScheduleCourse[] = [];
  let match;

  while ((match = timePattern.exec(course.time)) !== null) {
    const dayChar = match[1];
    const startPeriod = parseInt(match[2], 10);
    const endPeriod = match[4] ? parseInt(match[4], 10) : startPeriod;

    const day = dayMap[dayChar];
    const duration = endPeriod - startPeriod + 1;

    if (day === undefined) {
      continue; // Skip invalid day entries
    }

    if (
      startPeriod < MIN_PERIOD ||
      startPeriod > MAX_PERIOD ||
      endPeriod < MIN_PERIOD ||
      endPeriod > MAX_PERIOD ||
      endPeriod < startPeriod
    ) {
      // eslint-disable-next-line no-console
      console.warn(
        `Skipping course with invalid period range: ${course.code} ${match[0]}`,
      );
      continue; // Skip invalid period entries
    }

    courses.push({
      id: `${course.code}-${course.class}-${course.teacher}-${day}-${startPeriod}`,
      code: course.code,
      name: course.name,
      teacher: course.teacher,
      class: course.class,
      day,
      period: startPeriod,
      duration,
      classroom: course.classroom || undefined,
      campus,
    });
  }

  return courses;
};

export const convertCourses = (
  courses: PartialCourse[],
): WeeklyScheduleCourse[] => {
  return courses.flatMap(convertCourse);
};
