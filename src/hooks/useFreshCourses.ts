import { useMemo } from "react";

import { PartialCourse } from "@/interfaces/globals.ts";
import { useCatalogForCodes } from "@/hooks/useCourseCatalog.ts";
import { CourseChange, refreshCourses } from "@/utils/course-changes.ts";

export interface UseFreshCoursesResult {
  /** 與傳入的快照逐筆對應，查得到的換成最新資料。 */
  courses: PartialCourse[];
  changes: CourseChange[];
  loading: boolean;
  /** 最新資料沒有（全部）載到，有些課顯示的仍是加入時的快照。 */
  failed: boolean;
  refetch: () => void;
}

/**
 * 課表與收藏存在 localStorage 的是「加入那一刻」的整筆課程，之後停開、改時間、
 * 換教室都不會反映。這裡用代碼查回該學年期的最新資料；載入中、離線或查不到時
 * 退回快照。
 */
export const useFreshCourses = (
  snapshots: PartialCourse[],
  yms: string | null,
): UseFreshCoursesResult => {
  const codes = useMemo(
    () => snapshots.map((course) => course.code),
    [snapshots],
  );
  const { catalog, loading, error, refetch } = useCatalogForCodes(
    yms ?? "",
    codes,
  );
  const { courses, changes } = useMemo(
    () => refreshCourses(snapshots, catalog.byCode),
    [snapshots, catalog],
  );
  // 資料沒到齊之前，「查不到」不代表已經下架。
  const isComplete = !!yms && !loading && !error;

  return {
    courses,
    changes: isComplete ? changes : changes.filter((item) => !item.unlisted),
    loading,
    failed: !!error,
    refetch,
  };
};
