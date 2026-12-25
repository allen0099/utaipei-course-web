import { useMemo } from "react";
import { Separator } from "@heroui/react";

import { SelectableCourseTable } from "@/components/selectable-course-table.tsx";
import { BulkAddCourses } from "@/components/bulk-add-courses.tsx";
import { buildCourseColumns } from "@/components/course-columns.tsx";
import { EmptyState, LoadingState, Notice } from "@/components/states.tsx";
import { PageSection } from "@/components/panel.tsx";
import { sectionTitle } from "@/components/primitives.ts";
import DefaultLayout from "@/layouts/default.tsx";
import { SelectionBar } from "@/components/selection-bar.tsx";
import { siteConfig } from "@/config/site.ts";
import {
  ClassCollege,
  ClassSchedule,
  PartialCourse,
} from "@/interfaces/globals.ts";
import WeeklySchedule from "@/components/weekly-schedule.tsx";
import { convertCourses } from "@/utils/convert-course.ts";
import { YmsSelector } from "@/components/selectors/ymsSelector.tsx";
import {
  FILTER_FIELD_CLASS,
  ItemSelector,
} from "@/components/selectors/itemSelector.tsx";
import {
  buildCatalog,
  resolveCourses,
  useCourseCatalog,
} from "@/hooks/useCourseCatalog.ts";
import { NotFoundError, useFetchJson } from "@/hooks/useFetchJson.ts";
import { useCourseAddGate } from "@/hooks/useCourseAddGate.ts";
import { isOtherClassCourse } from "@/utils/course-class.ts";
import { FetchError } from "@/components/fetch-error.tsx";
import { PageHeader } from "@/components/page-header.tsx";
import { useSelectionParams } from "@/hooks/useSelectionParams.ts";
import { useT } from "@/i18n/language.tsx";

const PARAM_KEYS = ["college", "dept", "class"] as const;

export const ClassSearchPage = () => {
  const t = useT();
  // Each selector feeds the next, so changing one has to clear everything
  // downstream — otherwise a stale 系所 or 班級 stays selected and the page
  // shows the previous class's timetable. useSelectionParams does that and
  // mirrors the whole chain to the URL.
  const { yms, initialYms, values, onYmsChange, select } =
    useSelectionParams(PARAM_KEYS);
  const {
    college: collegeCode,
    dept: departmentCode,
    class: classCode,
  } = values;

  const [year, semester] = yms.split("#");

  const {
    data: colleges = [],
    loading: indexLoading,
    error: indexError,
    refetch: refetchIndex,
  } = useFetchJson<ClassCollege[]>(
    yms
      ? `${siteConfig.links.github.api}/${year}/${semester}/classes.json`
      : null,
    { cache: true },
  );

  const {
    data: courses,
    loading: coursesLoading,
    error: coursesError,
    refetch: refetchCourses,
  } = useCourseCatalog(yms);

  const departments = useMemo(
    () =>
      colleges.find((college) => college.code === collegeCode)?.departments ??
      [],
    [colleges, collegeCode],
  );

  const classes = useMemo(
    () =>
      departments.find((department) => department.code === departmentCode)
        ?.classes ?? [],
    [departments, departmentCode],
  );

  const selectedClass = useMemo(
    () => classes.find((item) => item.code === classCode),
    [classes, classCode],
  );

  const {
    data: schedule,
    loading: scheduleLoading,
    error: scheduleError,
    refetch: refetchSchedule,
  } = useFetchJson<ClassSchedule>(
    classCode
      ? `${siteConfig.links.github.api}/${year}/${semester}/classes/${classCode}.json`
      : null,
  );

  const catalog = useMemo(() => buildCatalog(courses), [courses]);

  // 統一格式前的班級檔存的是整包 courses 而非 courseCodes。爬蟲每次只回填一個
  // 舊學年期，所以還沒輪到的學年期會一直是舊格式；當成「尚未收錄」處理，才不會
  // 顯示成「這個班級沒有課」。
  const loadError =
    scheduleError ||
    coursesError ||
    (schedule && !Array.isArray(schedule.courseCodes)
      ? new NotFoundError("pre-unification format")
      : null);

  const { courses: classCourses, missing } = useMemo(
    () => resolveCourses(catalog, schedule?.courseCodes),
    [catalog, schedule],
  );

  const { canAdd, blockedReason } = useCourseAddGate(yms);

  // 學校把共用課程也掛在這個班底下（選課代碼相同，但不是這班真的要修的課），
  // 一鍵加入時排除；使用者仍可在表格裡個別勾選加入。
  const ownClassCourses = useMemo(
    () =>
      classCourses.filter((course) => !isOtherClassCourse(course, classCode)),
    [classCourses, classCode],
  );
  const otherClassCount = classCourses.length - ownClassCourses.length;

  // viewingClassCode drives the「他班開課」marker, so it has to be rebuilt when
  // the selected class changes.
  const columns = useMemo(
    () =>
      buildCourseColumns<PartialCourse>(
        [
          "code",
          "name",
          "group",
          "credits",
          "required",
          "category",
          "genderLimit",
          "teacher",
          "time",
          "classroom",
          "capacity",
          "syllabus",
        ],
        { viewingClassCode: classCode, yms, t },
      ),
    [classCode, yms, t],
  );

  const scheduleTitle = selectedClass
    ? t(
        `${year} 學年 (${semester}) ${selectedClass.name} 的課表`,
        `AY ${year} S${semester} – ${selectedClass.name}`,
      )
    : "";

  // Gated on a selection: courses.json is fetched as soon as a 學年期 is picked,
  // so without this an uncrawled semester reports "載入失敗" down here as well
  // as the 「尚未收錄」 notice above, before the user has chosen anything.
  const loading = !!classCode && (scheduleLoading || coursesLoading);
  const failed = !!classCode && !indexError && !!loadError;

  return (
    <DefaultLayout>
      <PageSection>
        <PageHeader
          className="mb-6 max-w-5xl"
          description={t(
            "依學年期、學院、系所選擇班級，查看該班整學期的排課清單與週課表。",
            "Pick a class by semester, college and department to see its course list and weekly timetable.",
          )}
          title={t("班級課表", "Class Schedules")}
        />
        {/* 四個選擇器一列會太擠，改為兩欄網格；與標題、分隔線共用同一量測寬度。 */}
        <div className="grid w-full max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
          <YmsSelector
            className={FILTER_FIELD_CLASS}
            initialKey={initialYms || undefined}
            onChange={onYmsChange}
          />
          <ItemSelector
            className={FILTER_FIELD_CLASS}
            items={colleges}
            label={t("請選擇學院", "College")}
            selectedKey={collegeCode || null}
            onChange={(id) => select("college", id)}
          />
          <ItemSelector
            className={FILTER_FIELD_CLASS}
            items={departments}
            label={t("請選擇系所", "Department")}
            selectedKey={departmentCode || null}
            onChange={(id) => select("dept", id)}
          />
          <ItemSelector
            className={FILTER_FIELD_CLASS}
            items={classes}
            label={t("請選擇班級", "Class")}
            selectedKey={classCode || null}
            onChange={(id) => select("class", id)}
          />
        </div>
        {indexLoading && (
          <LoadingState className="mt-4" label={t("班級資料", "class list")} />
        )}
        {indexError && (
          <FetchError
            className="mt-4"
            // 舊學年期是逐次回填的，尚未輪到的學年期沒有 classes.json，
            // 這跟「載入失敗」是兩回事，訊息要講清楚。
            error={indexError}
            missingMessage={t(
              "這個學年期尚未收錄班級課表，請改選其他學年期。",
              "Class schedules are not available for this semester yet. Try another one.",
            )}
            onRetry={refetchIndex}
          />
        )}
        <Separator className="my-6 max-w-5xl w-full" />
        <div className="flex w-full max-w-5xl flex-col">
          {loading && <LoadingState label={t("班級課表", "Class Schedules")} />}
          {failed && (
            <FetchError
              error={loadError}
              missingMessage={t(
                "這個學年期尚未收錄這個班級的課表，請改選其他班級或學年期。",
                "This class's schedule is not available for this semester yet. Try another class or semester.",
              )}
              onRetry={() => {
                refetchSchedule();
                refetchCourses();
              }}
            />
          )}
          {!loading && !failed && schedule ? (
            classCourses.length === 0 ? (
              missing > 0 ? (
                <EmptyState
                  description={t(
                    `${schedule.name} 有 ${missing} 門課，但這個學年期還沒有完整的課程資料。`,
                    `${schedule.name} has ${missing} course(s), but there is no full course data for this semester yet.`,
                  )}
                  title={t(
                    "課程內容暫時無法顯示",
                    "Course details are not available yet",
                  )}
                />
              ) : (
                <EmptyState
                  description={t(
                    "該班級在此學年期沒有排課紀錄，可以換一個學年期再試。",
                    "No courses on record for this class in this semester. Try another one.",
                  )}
                  title={t(
                    `${schedule.name} 查無課程`,
                    `No courses found for ${schedule.name}`,
                  )}
                />
              )
            ) : (
              <>
                {/* scheduleTitle 已含學年期，不再另外重複一行「學期：」 */}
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
                  bulkCourses={ownClassCourses}
                  canAdd={canAdd}
                  className="mt-4"
                  courses={classCourses}
                  excludedNote={
                    otherClassCount > 0
                      ? t(
                          `已排除 ${otherClassCount} 門他班開課的課程（多為共用課程，不一定是本班要修的）；需要的話可在下方個別勾選加入。`,
                          `${otherClassCount} course(s) offered by another class were left out (mostly shared courses this class may not need). Tick them below if you want them.`,
                        )
                      : undefined
                  }
                  yms={yms}
                />
                {/* 手機上排在週課表後面：先看得到整週的課，再往下捲課程卡片。 */}
                <SelectableCourseTable
                  canAdd={canAdd}
                  className="mt-4 max-md:order-1"
                  columns={columns}
                  courses={classCourses}
                  yms={yms}
                />
                <WeeklySchedule
                  courses={convertCourses(classCourses)}
                  scheduleTitle={scheduleTitle}
                  yms={yms || undefined}
                />
              </>
            )
          ) : (
            !loading &&
            !failed &&
            !indexError && (
              <EmptyState
                description={t(
                  "依序選擇學年期、學院、系所與班級，就會顯示該班整學期的課表。",
                  "Pick a semester, college, department and class to see its full timetable.",
                )}
                title={t("尚未選擇班級", "No class selected")}
              />
            )
          )}
        </div>
      </PageSection>
      <SelectionBar />
    </DefaultLayout>
  );
};

export default ClassSearchPage;
