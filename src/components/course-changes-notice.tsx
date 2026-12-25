import { Button } from "@heroui/react";
import {
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

import { Notice } from "@/components/states.tsx";
import { UseFreshCoursesResult } from "@/hooks/useFreshCourses.ts";
import { useT } from "@/i18n/language.tsx";
import { courseTime } from "@/i18n/terms.ts";
import { ChangedField, CourseChange } from "@/utils/course-changes.ts";

export interface CourseChangesNoticeProps {
  fresh: UseFreshCoursesResult;
  /** 按「知道了」：把最新資料存回去，之後就不再提示同一筆異動。 */
  onAcknowledge: () => void;
}

/** 課表／收藏上方的提示：哪些課跟加入時不一樣、停開了、或已經查不到。 */
export const CourseChangesNotice = ({
  fresh: { changes, failed, refetch },
  onAcknowledge,
}: CourseChangesNoticeProps) => {
  const t = useT();
  const fieldLabels: Record<ChangedField, string> = {
    name: t("課名", "Name"),
    time: t("時間", "Time"),
    classroom: t("教室", "Room"),
    teacher: t("教師", "Instructor"),
    credits: t("學分", "Credits"),
  };

  const valueOf = (field: ChangedField, value: string) =>
    (field === "time" ? courseTime(value, t) : value) || t("未定", "TBD");

  const describe = ({ cancelled, unlisted, fields }: CourseChange) =>
    [
      cancelled && t("已停開", "Cancelled"),
      unlisted &&
        t(
          "目前的課程資料已查不到，顯示的是加入時的內容",
          "No longer in the course data; showing what it was when you added it",
        ),
      ...fields
        // 停開就是寫在課名裡，不必再列一次「課名 A → A (停開)」。
        .filter(({ field }) => !(cancelled && field === "name"))
        .map(
          ({ field, before, after }) =>
            `${fieldLabels[field]} ${valueOf(field, before)} → ${valueOf(field, after)}`,
        ),
    ]
      .filter(Boolean)
      .join(t("；", "; "));

  return (
    <>
      {failed && (
        <Notice icon={<InformationCircleIcon width={20} />} tone="info">
          <p>
            {t(
              "無法取得最新的課程資料，部分課程顯示的是加入時的內容，可能已有異動。",
              "Couldn't get the latest course data. Some courses show what they were when you added them and may have changed.",
            )}
          </p>
          <Button
            className="mt-2"
            size="sm"
            variant="secondary"
            onPress={refetch}
          >
            {t("重試", "Retry")}
          </Button>
        </Notice>
      )}
      {changes.length > 0 && (
        <Notice icon={<ExclamationTriangleIcon width={20} />}>
          <p>
            {t(
              `有 ${changes.length} 門課需要留意：`,
              `${changes.length} course(s) need your attention:`,
            )}
          </p>
          <ul className="mt-1 list-disc pl-5 text-foreground">
            {changes.map((change) => (
              <li key={change.course.code}>
                <span className="font-medium">
                  {change.course.code}{" "}
                  {t(
                    change.course.name,
                    change.course.nameEn || change.course.name,
                  )}
                </span>
                {t("：", ": ")}
                {describe(change)}
              </li>
            ))}
          </ul>
          {changes.some((change) => change.cancelled || change.unlisted) && (
            <p className="mt-1">
              {t(
                "停開或查不到的課不會自動移除，不需要的話請自行移除。",
                "Cancelled or missing courses are not removed automatically. Remove them yourself if you no longer need them.",
              )}
            </p>
          )}
          {changes.some((change) => change.fields.length > 0) && (
            <>
              <p className="mt-1">
                {t(
                  "課程列表、衝堂與匯出都已改用最新資料。",
                  "The course list, conflicts and exports already use the latest data.",
                )}
              </p>
              <Button
                className="mt-2"
                size="sm"
                variant="secondary"
                onPress={onAcknowledge}
              >
                {t("知道了", "Got it")}
              </Button>
            </>
          )}
        </Notice>
      )}
    </>
  );
};

export default CourseChangesNotice;
