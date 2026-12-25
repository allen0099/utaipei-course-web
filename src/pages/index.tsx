import type { JSX } from "react";

import { Fragment, useState } from "react";
import clsx from "clsx";
import { useNavigate } from "react-router";
import { Button, Link, SearchField } from "@heroui/react";

import DefaultLayout from "@/layouts/default";
import { AnnounceHrefItem, AnnouncementItem } from "@/interfaces/globals.ts";
import { CourseFunctions } from "@/components/course-functions.tsx";
import { HomeDashboard } from "@/components/home-dashboard.tsx";
import { FetchError } from "@/components/fetch-error.tsx";
import { siteConfig } from "@/config/site.ts";
import { HOME_FAQ } from "@/config/home-faq.js";
import { sectionTitle, title } from "@/components/primitives.ts";
import { useFetchJson } from "@/hooks/useFetchJson.ts";
import { ExternalLinkIcon } from "@/components/icons.tsx";
import { EmptyState, LoadingState } from "@/components/states.tsx";
import { useLanguage } from "@/i18n/language.tsx";

const COLLAPSE_AFTER = 8;

const reDate = /((?:\d{3}\s年)?\s\d{1,2}\s[/\-月]\s\d{1,2}\s日?)(?!\d)/g;

// 計算縮排 class。必須是完整的字面值，Tailwind 無法從拼接字串中擷取 class 名稱。
// level=1 無縮排，level=2 pl-4，level=3 pl-8 ⋯，超出表格則沿用最深一層。
const INDENT_CLASSES = ["", "pl-4", "pl-8", "pl-12", "pl-16"];

const getIndentClass = (level: number) =>
  INDENT_CLASSES[Math.min(Math.max(level, 1), INDENT_CLASSES.length) - 1];

// 將 text 中出現 href.text 的部分轉為 Link，並在 Link 前後自動補空白（若無則補）
const renderTextWithLinks = (text: string, hrefs?: AnnounceHrefItem[]) => {
  if (!hrefs || hrefs.length === 0) return highlightDate(text); // 無連結時直接高亮日期
  // 依照 hrefs.text 長度排序，避免短字串先被分割
  const sortedHrefs = [...hrefs].sort((a, b) => b.text.length - a.text.length);
  let parts: (string | AnnounceHrefItem)[] = [text];

  sortedHrefs.forEach((href) => {
    const nextParts: (string | AnnounceHrefItem)[] = [];

    parts.forEach((part) => {
      if (typeof part === "string") {
        const split = part.split(href.text);

        for (let i = 0; i < split.length; i++) {
          if (split[i]) nextParts.push(split[i]);
          if (i < split.length - 1) nextParts.push(href);
        }
      } else {
        nextParts.push(part);
      }
    });
    parts = nextParts;
  });
  // 處理 Link 前後自動補空白
  const isPunctuation = (ch: string) =>
    /[\s.,;:!?\u0000-)\]"'、。！？：；，）】》]/.test(ch);

  return parts.map((part, idx) => {
    if (typeof part === "string") {
      // 對每個 string 部分進行日期高亮
      return <span key={idx}>{highlightDate(part)}</span>;
    } else {
      // 取得前後的字串
      const prev =
        idx > 0 && typeof parts[idx - 1] === "string"
          ? (parts[idx - 1] as string)
          : "";
      const next =
        idx < parts.length - 1 && typeof parts[idx + 1] === "string"
          ? (parts[idx + 1] as string)
          : "";
      // 判斷是否需要在 Link 前後補空白
      const needSpaceBefore = prev && !prev.match(/[\s]$/);
      const needSpaceAfter =
        next && !next.match(/^[\s]/) && !(next && isPunctuation(next[0]));

      return (
        <Fragment key={idx}>
          {needSpaceBefore && " "}
          <a
            className="text-accent underline hover:text-accent-hover inline-flex items-center gap-0.5"
            href={part.link}
            rel="noopener noreferrer"
            target="_blank"
          >
            {part.text}
            <ExternalLinkIcon className="w-3 h-3" />
          </a>
          {needSpaceAfter && " "}
        </Fragment>
      );
    }
  });
};

// 新增：高亮日期的函數
const highlightDate = (text: string) => {
  if (!text) return text;
  const re = reDate;
  const result: (string | JSX.Element)[] = [];
  let lastIndex = 0;
  let match;

  // 使用正則全局匹配
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index));
    }
    result.push(
      <span key={match.index} className="text-danger font-bold">
        {match[0]}
      </span>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }
  // 重置正則 lastIndex，避免多次調用出錯
  re.lastIndex = 0;

  return result.length > 0 ? result : text;
};

export default function IndexPage() {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const { language, t } = useLanguage();
  const {
    data: announcements = [],
    loading,
    error,
    refetch,
  } = useFetchJson<AnnouncementItem[]>(
    `${siteConfig.links.github.api}/announcement.json`,
  );

  // 幾行以內直接全部顯示，沒有必要多一顆按鈕。
  const isLong = announcements.length > COLLAPSE_AFTER;
  // 收合時只渲染前幾則，不是整份都放進 DOM 再用 max-h 藏起來：公告是從學校
  // 原封不動抓來的，全部攤在渲染後的 DOM 裡，搜尋引擎會把首頁看成學校網站的
  // 複本。視覺上沒差——收合時本來就只看得到這幾則。
  const visibleAnnouncements =
    isExpanded || !isLong
      ? announcements
      : announcements.slice(0, COLLAPSE_AFTER);

  return (
    <DefaultLayout>
      <section className="flex flex-col items-center justify-center gap-4 py-8 md:py-10">
        <section className="w-full max-w-4xl mx-auto flex flex-col md:flex-row items-center gap-6 md:gap-10 pb-4 md:pb-8">
          <img
            alt=""
            className="w-32 h-32 md:w-40 md:h-40 object-contain shrink-0"
            src="/CatMeow.png"
          />
          <div className="flex flex-col items-center md:items-start gap-3 text-center md:text-left">
            <h1 className={title()}>
              {t(siteConfig.name, "UTaipei Course Helper")}
            </h1>
            <p className="text-muted text-lg max-w-md">
              {t(
                siteConfig.description,
                "Course search and timetable tool for the University of Taipei: look up offerings, build a schedule, catch time conflicts, plus the academic calendar, campus map and class periods.",
              )}
            </p>
            {/* 來首頁的人十之八九是要查課；讓他在這裡直接打字，而不是先點一顆
                按鈕、換一頁、再找到輸入框。 */}
            <SearchField
              aria-label={t("查詢課程", "Search courses")}
              className="mt-1 w-full max-w-md"
              onSubmit={(value) => {
                const keyword = value.trim();

                navigate(
                  keyword
                    ? `/search?q=${encodeURIComponent(keyword)}`
                    : "/search",
                );
              }}
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input
                  placeholder={t(
                    "輸入課名、教師或教室，按 Enter 查詢",
                    "Course, instructor or room, then press Enter",
                  )}
                />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
            <div className="flex gap-3 mt-2">
              <Link
                className="button button--primary button--md"
                href="/search"
              >
                {t("進階查詢", "Advanced search")}
              </Link>
              <Link
                className="button button--secondary button--md"
                href="/my-schedule"
              >
                {t("我的課表", "My Schedule")}
              </Link>
            </div>
          </div>
        </section>
        <HomeDashboard />

        {/* 公告排在功能入口之前：它是這一頁唯一會變的內容（選課時程、截止日），
            而功能入口導覽列上本來就有。寬度與表面樣式跟上面的儀表板卡片一致 ——
            原本是一張置中、比其他區塊窄一截、左邊一條黃色粗線的卡片，夾在兩個
            滿版區塊之間，看起來像是從別的頁面貼過來的。 */}
        {/* data-nosnippet：搜尋結果的摘要不該是學校的繳費公告，而是本站自己的說明。 */}
        <section
          data-nosnippet
          className="w-full max-w-4xl rounded-xl border border-border bg-surface p-5"
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className={sectionTitle({ size: "md" })}>
              {t("校園公告", "Announcements")}
            </h2>
            <a
              className="inline-flex shrink-0 items-center gap-1 text-sm text-accent hover:text-accent-hover"
              href={siteConfig.links.utaipei.sky}
              rel="noopener noreferrer"
              target="_blank"
            >
              {t("校務資訊系統", "Student information system")}
              <ExternalLinkIcon />
            </a>
          </div>
          {/* 公告內文是學校的資料，只有中文；先講清楚，免得英文讀者以為是漏翻。 */}
          {language === "en" && (
            <p className="mb-3 text-xs text-muted">
              Announcements are published by the university in Chinese only.
            </p>
          )}
          {loading ? (
            <LoadingState
              // 跟收合後的公告（max-h-56 加一顆按鈕）一樣高，載入後才不會把下面
              // 的功能入口推走。
              className="min-h-68 md:min-h-67"
              label={t("校園公告", "announcements")}
            />
          ) : error ? (
            <FetchError
              message={t(
                "校園公告載入失敗，請稍後再試。",
                "Failed to load announcements. Please try again later.",
              )}
              onRetry={refetch}
            />
          ) : announcements.length === 0 ? (
            <EmptyState
              className="py-4"
              description={t(
                "校務資訊系統目前沒有張貼中的公告。",
                "The student information system has no announcements posted right now.",
              )}
              title={t("目前沒有校園公告", "No announcements")}
            />
          ) : (
            <>
              {/* 公告動輒二三十行。全部攤開會把功能入口推到兩個螢幕之外，所以先
                  收在固定高度裡，底部淡出暗示下面還有。 */}
              <div
                className={clsx(
                  "relative overflow-hidden",
                  !isExpanded && isLong && "max-h-56",
                )}
                id="home-announcements"
              >
                <ul className="space-y-2 text-sm leading-relaxed">
                  {visibleAnnouncements.map((item, idx) => (
                    <li key={idx} className={getIndentClass(item.level)}>
                      <span className="text-foreground whitespace-pre-line">
                        {renderTextWithLinks(item.text, item.href)}
                      </span>
                    </li>
                  ))}
                </ul>
                {!isExpanded && isLong && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />
                )}
              </div>
              {isLong && (
                <Button
                  aria-controls="home-announcements"
                  aria-expanded={isExpanded}
                  className="mt-3"
                  size="sm"
                  variant="tertiary"
                  onPress={() => setIsExpanded((value) => !value)}
                >
                  {isExpanded
                    ? t("收合公告", "Collapse announcements")
                    : t("展開全部公告", "Show all announcements")}
                </Button>
              )}
            </>
          )}
        </section>

        <CourseFunctions />

        {/* 同一份問答也被 scripts/generate-static-pages.js 寫進靜態 HTML，改這裡
            的結構時兩邊都要看。用 <details>：收合的內容仍在 DOM 裡、照樣會被
            索引，首頁也不會因此多拉長一大段。 */}
        <section className="w-full max-w-4xl">
          <h2 className={clsx(sectionTitle({ size: "md" }), "mb-3")}>
            {t("常見問題", "FAQ")}
          </h2>
          <div className="divide-y divide-border rounded-xl border border-border bg-surface">
            {HOME_FAQ.map((item) => (
              <details key={item.q} className="px-5 py-3">
                <summary className="cursor-pointer font-medium text-foreground">
                  {t(item.q, item.qEn)}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {t(item.a, item.aEn)}
                </p>
              </details>
            ))}
          </div>
        </section>
      </section>
    </DefaultLayout>
  );
}
