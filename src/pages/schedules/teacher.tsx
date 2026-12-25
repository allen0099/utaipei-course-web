import { Separator } from "@heroui/react";
import { useMemo } from "react";

import DefaultLayout from "@/layouts/default.tsx";
import { SelectionBar } from "@/components/selection-bar.tsx";
import { YmsSelector } from "@/components/selectors/ymsSelector.tsx";
import {
  FILTER_FIELD_CLASS,
  ItemSelector,
} from "@/components/selectors/itemSelector.tsx";
import { PartialCourse, TeacherUnit } from "@/interfaces/globals.ts";
import WeeklySchedule from "@/components/weekly-schedule.tsx";
import { convertCourses } from "@/utils/convert-course.ts";
import { SelectableCourseTable } from "@/components/selectable-course-table.tsx";
import { BulkAddCourses } from "@/components/bulk-add-courses.tsx";
import {
  buildCourseColumns,
  CourseColumnKey,
} from "@/components/course-columns.tsx";
import {
  buildCatalog,
  resolveCourses,
  useCourseCatalog,
  useCourseIndex,
} from "@/hooks/useCourseCatalog.ts";
import { useCourseAddGate } from "@/hooks/useCourseAddGate.ts";
import { FetchError } from "@/components/fetch-error.tsx";
import { PageHeader } from "@/components/page-header.tsx";
import { sectionTitle } from "@/components/primitives.ts";
import { EmptyState, LoadingState, Notice } from "@/components/states.tsx";
import { PageSection } from "@/components/panel.tsx";
import { useSelectionParams } from "@/hooks/useSelectionParams.ts";
import { useT } from "@/i18n/language.tsx";

const PARAM_KEYS = ["unit", "teacher"] as const;

const COLUMN_KEYS: CourseColumnKey[] = [
  "code",
  "name",
  "class",
  "credits",
  "required",
  "category",
  "genderLimit",
  "time",
  "classroom",
  "capacity",
  "syllabus",
];

export const TeacherSchedulePage = () => {
  const t = useT();
  // Each selector feeds the next, so changing one clears everything
  // downstream; useSelectionParams does that and mirrors it all to the URL.
  const { yms, initialYms, values, onYmsChange, select } =
    useSelectionParams(PARAM_KEYS);
  const { unit: unitCode, teacher: teacherCode } = values;

  const [year, semester] = yms.split("#");

  const {
    data: index,
    loading: indexLoading,
    error: indexError,
    refetch: refetchIndex,
  } = useCourseIndex<TeacherUnit>(yms, "teachers.json");

  const {
    data: courses,
    loading: coursesLoading,
    error: coursesError,
    refetch: refetchCourses,
  } = useCourseCatalog(yms);

  // Data input is reversed to show latest first
  const units = useMemo(
    () => (index?.entries ? [...index.entries].reverse() : []),
    [index],
  );

  const teachers = useMemo(
    () => units.find((unit) => unit.code === unitCode)?.teachers ?? [],
    [units, unitCode],
  );

  const teacher = useMemo(
    () => teachers.find((item) => item.code === teacherCode),
    [teachers, teacherCode],
  );

  const catalog = useMemo(
    () => buildCatalog(courses, index?.extraCourses),
    [courses, index],
  );

  const { courses: teacherCourses, missing } = useMemo(
    () => resolveCourses(catalog, teacher?.courseCodes),
    [catalog, teacher],
  );

  const { canAdd, blockedReason } = useCourseAddGate(yms);

  const columns = useMemo(
    () => buildCourseColumns<PartialCourse>(COLUMN_KEYS, { yms, t }),
    [yms, t],
  );

  const scheduleTitle = teacher
    ? t(
        `${year} 學年 (${semester}) ${teacher.name} 教師的課表`,
        `AY ${year} S${semester} – ${teacher.name}`,
      )
    : "";

  return (
    <DefaultLayout>
      <PageSection>
        <PageHeader
          className="mb-6 max-w-5xl"
          description={t(
            "查詢個別教師在該學期的授課課表。",
            "See what an instructor teaches in a given semester.",
          )}
          title={t("教師課表", "Teacher Schedules")}
        />
        {/* 與標題、分隔線、課表共用同一個量測寬度並靠左，整頁才有一條連續左緣；
            選擇器平分該寬度，右側才不會空出一整條。 */}
        <div className="flex w-full max-w-5xl flex-col gap-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <YmsSelector
              className={FILTER_FIELD_CLASS}
              initialKey={initialYms || undefined}
              onChange={onYmsChange}
            />
            <ItemSelector
              className={FILTER_FIELD_CLASS}
              items={units}
              label={t("請選擇系級", "Department")}
              selectedKey={unitCode || null}
              onChange={(id) => select("unit", id)}
            />
            <ItemSelector
              className={FILTER_FIELD_CLASS}
              items={teachers}
              label={t("請選擇教師", "Instructor")}
              selectedKey={teacherCode || null}
              onChange={(id) => select("teacher", id)}
            />
          </div>
          {(indexLoading || (!!teacherCode && coursesLoading)) && (
            <LoadingState label={t("課程資料", "course data")} />
          )}
          {(indexError || (!!teacherCode && coursesError)) && (
            <FetchError
              error={indexError || coursesError}
              missingMessage={t(
                "這個學年期尚未收錄教師課表，請改選其他學年期。",
                "Teacher schedules are not available for this semester yet. Try another one.",
              )}
              onRetry={() => {
                refetchIndex();
                refetchCourses();
              }}
            />
          )}
        </div>
        <Separator className="my-6 max-w-5xl w-full" />
        <div className="flex w-full max-w-5xl flex-col">
          {teacher ? (
            teacherCourses.length === 0 ? (
              <EmptyState
                description={t(
                  "該教師在此學年期沒有開課紀錄，可以換一個學年期再試。",
                  "No courses on record for this instructor in this semester. Try another one.",
                )}
                title={t(
                  `${teacher.name} 教師查無課程`,
                  `No courses found for ${teacher.name}`,
                )}
              />
            ) : (
              <>
                <h2 className={sectionTitle({ size: "sm", align: "center" })}>
                  {scheduleTitle}
                </h2>
                {/* 索引檔與 courses.json 各有排程，索引可能比課程資料新。
                    這不是錯誤，但少掉的課要講出來，不能靜默不顯示。 */}
                {missing > 0 && (
                  <Notice className="mt-4">
                    {t(
                      `有 ${missing} 筆課程的資料尚未更新，暫時無法顯示。`,
                      `${missing} course(s) have no data yet and cannot be shown for now.`,
                    )}
                  </Notice>
                )}
                <BulkAddCourses
                  blockedReason={blockedReason}
                  canAdd={canAdd}
                  className="mt-4"
                  courses={teacherCourses}
                  yms={yms}
                />
                {/* 手機上排在週課表後面：先看得到整週的課，再往下捲課程卡片。 */}
                <SelectableCourseTable
                  canAdd={canAdd}
                  className="mt-4 max-md:order-1"
                  columns={columns}
                  courses={teacherCourses}
                  yms={yms}
                />
                <WeeklySchedule
                  courses={convertCourses(teacherCourses)}
                  scheduleTitle={scheduleTitle}
                  yms={yms || undefined}
                />
              </>
            )
          ) : indexError ? null : (
            <EmptyState
              description={t(
                "依序選擇學年期、系級與教師，就會顯示該教師整學期的課表。",
                "Pick a semester, a department and an instructor to see their full timetable.",
              )}
              title={t(
                "請選擇系級與教師以查看課程",
                "Pick a department and an instructor",
              )}
            />
          )}
        </div>
      </PageSection>
      <SelectionBar />
    </DefaultLayout>
  );
};

export default TeacherSchedulePage;
