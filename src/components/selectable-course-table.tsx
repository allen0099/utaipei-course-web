import { useMemo } from "react";
import { Checkbox, Chip, Tooltip } from "@heroui/react";
import {
  ExclamationTriangleIcon,
  StarIcon as StarOutlineIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarSolidIcon } from "@heroicons/react/24/solid";

import { DataTable, DataTableColumn } from "@/components/data-table.tsx";
import { useSelectedCourses } from "@/contexts/selected-courses-context.tsx";
import { useWishGate, useWishlist } from "@/contexts/wishlist-context.tsx";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport.ts";
import { PartialCourse } from "@/interfaces/globals.ts";
import { convertCourses } from "@/utils/convert-course.ts";
import { isCancelledCourse } from "@/utils/course-class.ts";
import { findConflictsAgainstSchedule } from "@/utils/schedule-conflict.ts";
import { useT } from "@/i18n/language.tsx";

export interface SelectableCourseTableProps {
  courses: PartialCourse[];
  /** 由呼叫端決定要顯示哪些欄位（班級課表還要帶 viewingClassCode）。 */
  columns: DataTableColumn<PartialCourse>[];
  yms: string;
  /** 這個學年期能不能加課，見 useCourseAddGate。 */
  canAdd: boolean;
  /** 見 DataTable.cardFooter。 */
  cardFooter?: (course: PartialCourse) => React.ReactNode;
  /** 見 DataTable.onRowHover。 */
  onRowHover?: (course: PartialCourse | null) => void;
  className?: string;
}

/**
 * 前面加一欄勾選框的課程表格：課程查詢與班級／教師課表共用。
 *
 * useSelectedCourses 刻意留在表格這一層而不是下放到每一列 —— 勾任何一門課都會
 * 讓整張表重繪，每列各自訂閱 context 不會比較省，只會多出上百個訂閱。
 */
export const SelectableCourseTable = ({
  courses,
  columns,
  yms,
  canAdd,
  cardFooter,
  onRowHover,
  className,
}: SelectableCourseTableProps) => {
  const {
    isSelected: isCodeSelected,
    toggleCourse,
    selectedCourses,
    scheduleYms,
  } = useSelectedCourses();
  const {
    isWished: isCodeWished,
    toggleWish,
    removeWish,
    wishlistYms,
  } = useWishlist();
  // 選課代碼每學期重編，課表與收藏又各自只屬於一個學年期：看別的學期時，代碼
  // 相同也不是同一門課，衝堂也沒有意義。null 是空清單，或還沒有記錄學年期的舊資料。
  const scheduleApplies = scheduleYms === null || scheduleYms === yms;
  const isSelected = (item: PartialCourse) =>
    scheduleApplies && isCodeSelected(item);
  const isWished = (item: PartialCourse) =>
    (wishlistYms === null || wishlistYms === yms) && isCodeWished(item);
  const canWish = useWishGate(yms);
  const t = useT();
  const isMobile = useIsMobileViewport();
  // 英文介面優先用英文課名（與 course-columns 的科目欄一致）。
  const nameOf = (item: PartialCourse) =>
    t(item.name, item.nameEn || item.name);

  // 衝堂 used to surface only on 我的課表, i.e. after the user had left this
  // page -- so picking courses meant committing first and finding out later.
  // Annotate the row itself instead, at the moment the decision is made.
  const conflictNames = useMemo(
    () =>
      findConflictsAgainstSchedule(
        convertCourses(courses),
        scheduleApplies ? convertCourses(selectedCourses) : [],
      ),
    [courses, selectedCourses, scheduleApplies],
  );

  const conflictLabel = (item: PartialCourse) => {
    const names = conflictNames.get(item.code);

    if (!names || names.size === 0) return null;

    return t(
      `與 ${Array.from(names).join("、")} 衝堂`,
      `Conflicts with ${Array.from(names).join(", ")}`,
    );
  };

  const renderConflictWarning = (item: PartialCourse) => {
    const label = conflictLabel(item);

    // 手機卡片把整句寫在課名下面：觸控沒有 hover，圖示點了也不會說跟誰衝堂。
    if (!label || isMobile) return null;

    return (
      <Tooltip>
        <Tooltip.Trigger>
          <span aria-label={label} className="text-danger" title={label}>
            <ExclamationTriangleIcon width={16} />
          </span>
        </Tooltip.Trigger>
        <Tooltip.Content>{label}</Tooltip.Content>
      </Tooltip>
    );
  };

  return (
    <DataTable
      cardFooter={cardFooter}
      cardSubtitle={(item) => item.code}
      cardTitle={(item) => {
        const label = conflictLabel(item);

        return (
          <>
            {nameOf(item)}
            {label && (
              <span className="flex items-start gap-1 text-xs font-normal text-danger">
                <ExclamationTriangleIcon className="shrink-0" width={16} />
                {label}
              </span>
            )}
          </>
        );
      }}
      className={className}
      columns={columns}
      leading={{
        label: t("加入", "Add"),
        // 勾選框 + 星號 + 衝堂圖示，預設的 w-14 放不下；觸控裝置的間距又更大。
        width: "w-24 pointer-coarse:w-32",
        render: (item) => {
          // 停開的課沒有東西可以勾；已經在課表或收藏裡的要留著原本的控制項，
          // 不然沒辦法移除。
          if (isCancelledCourse(item) && !isSelected(item) && !isWished(item)) {
            return (
              <Chip color="danger" size="sm" variant="soft">
                {t("停開", "Cancelled")}
              </Chip>
            );
          }

          return (
            // 觸控時 gap-6 讓勾選框與星號的中心剛好相距 44px，兩個 44px 的觸控
            // 區相接而不重疊（見 globals.css）。
            <div className="flex items-center gap-1 pointer-coarse:gap-6">
              <Checkbox
                aria-label={t(
                  `將 ${item.name} (${item.class}) 加入我的課表`,
                  `Add ${nameOf(item)} (${item.class}) to My Schedule`,
                )}
                // The column stays rendered (just disabled) when the 學年期 can't
                // be added to, so switching semesters doesn't reflow the table.
                isDisabled={
                  !isSelected(item) && (!canAdd || isCancelledCourse(item))
                }
                isSelected={isSelected(item)}
                onChange={() => {
                  const wasSelected = isSelected(item);

                  // 收藏是候選名單；課一旦進了課表就不再是「候選」，留著只會讓
                  // 同一門課在兩個清單各出現一次。
                  if (toggleCourse(item, yms) && !wasSelected) removeWish(item);
                }}
              >
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
              {/* 已經在課表裡的課不需要收藏；位置留著，整欄才不會左右跳。 */}
              <button
                aria-label={
                  isWished(item)
                    ? t(`取消收藏 ${item.name}`, `Unsave ${nameOf(item)}`)
                    : t(`收藏 ${item.name}`, `Save ${nameOf(item)}`)
                }
                aria-pressed={isWished(item)}
                className={
                  isSelected(item)
                    ? "invisible size-6"
                    : "touch-target grid size-6 place-items-center rounded text-muted hover:text-amber-500 disabled:opacity-30 aria-pressed:text-amber-500"
                }
                disabled={isSelected(item) || (!canWish && !isWished(item))}
                type="button"
                onClick={() => toggleWish(item, yms)}
              >
                {isWished(item) ? (
                  <StarSolidIcon width={18} />
                ) : (
                  <StarOutlineIcon width={18} />
                )}
              </button>
              {renderConflictWarning(item)}
            </div>
          );
        },
      }}
      rowKey={(item, index) => `${item.code}-${item.class}-${index}`}
      rows={courses}
      onRowHover={onRowHover}
    />
  );
};

export default SelectableCourseTable;
