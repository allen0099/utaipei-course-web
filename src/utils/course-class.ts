import { PartialCourse } from "@/interfaces/globals.ts";

/**
 * 學校沒有停開的欄位，是直接寫在課名後面：「微積分 (停開)」，通識則寫成
 * 「臺灣壯遊 (未開課)」。
 */
export const isCancelledCourse = (course: { name: string }): boolean =>
  /停開|未開課/.test(course.name);

/**
 * 是否為「他班開課」。
 *
 * 學校把共用課程（例如體育）也掛在班級課表底下 —— 選課代碼相同，但實際開課
 * 班級不是這班。班級課表會在課名旁標示，一鍵加入我的課表時也要排除，兩邊的
 * 判定得是同一份，不然日後只改一邊就會對不起來。
 *
 * classCode 缺值（索引檔 extraCourses 那種只有五欄的殘缺資料）一律當本班，
 * 與標示的行為一致：沒標就不排除。
 *
 * 帶英文字母的代碼（XS001702）是校共同科目這類開課單位，沒有自己的班級課表。
 * 掛在這班的就是這班要修的，例如博士班必修的「博士研究專題與學術素養」。
 */
export const isOtherClassCourse = (
  course: PartialCourse,
  viewingClassCode?: string,
): boolean =>
  !!viewingClassCode &&
  /^\d+$/.test(course.classCode ?? "") &&
  course.classCode !== viewingClassCode;
