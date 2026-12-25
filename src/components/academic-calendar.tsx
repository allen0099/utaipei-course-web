import { Button, Card, Chip, ToggleButton } from "@heroui/react";
import clsx from "clsx";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { CalendarEvent } from "@/interfaces/globals";
import { DISCLAIMER_OFFSET_VAR } from "@/components/disclaimer.tsx";
import { cardTitle, sectionTitle } from "@/components/primitives.ts";
import { Language, useLanguage } from "@/i18n/language.tsx";

export interface AcademicCalendarProps {
  events: CalendarEvent[];
}

/** 學校用單字縮寫標示主辦單位，展開成全名才看得懂。 */
const UNIT_NAMES: Record<string, string> = {
  教: "教務處",
  學: "學務處",
  秘: "秘書室",
  人: "人事室",
  體: "體育處",
  研: "研發處",
  研發: "研發處",
  通: "通識中心",
  教育: "教育學院",
  人文: "人文藝術學院",
  理: "理學院",
  市政: "市政管理學院",
};

/** 縮寫本身是學校的資料、照原樣保留；展開成全名是本站加的，所以全名有英文版。 */
const UNIT_NAMES_EN: Record<string, string> = {
  教: "Academic Affairs",
  學: "Student Affairs",
  秘: "Secretariat",
  人: "Personnel Office",
  體: "Physical Education",
  研: "Research & Development",
  研發: "Research & Development",
  通: "General Education Center",
  教育: "College of Education",
  人文: "College of Humanities & Arts",
  理: "College of Science",
  市政: "College of City Management",
};

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** 月曆格一欄只有 1/7 張卡片寬，英文用兩個字母才放得下。 */
const WEEKDAYS_EN_NARROW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const unitLabel = (unit: string, language: Language) =>
  (language === "en" ? UNIT_NAMES_EN[unit] : UNIT_NAMES[unit]) ?? unit;

/** "YYYY-MM-DD" → 當地時區的 Date。用 new Date(iso) 會被當成 UTC 而在台灣時區差一天。 */
const parseISODate = (iso: string): Date => {
  const [year, month, day] = iso.split("-").map(Number);

  return new Date(year, month - 1, day);
};

const toISODate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

/** 事件涵蓋的每一天（含跨日區間的中間日）。 */
const datesCovered = (event: CalendarEvent): string[] => {
  if (!event.endDate) return [event.date];

  const dates: string[] = [];
  const cursor = parseISODate(event.date);
  const end = parseISODate(event.endDate);

  while (cursor <= end) {
    dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
};

interface MonthGrid {
  key: string;
  year: number;
  /** 0 = 一月。 */
  month: number;
  /** 開頭補空格，讓當月 1 號落在正確的星期欄位。 */
  cells: (string | null)[];
}

/** 依事件涵蓋範圍產生連續月份，每月補成完整的週列。 */
const buildMonths = (events: CalendarEvent[]): MonthGrid[] => {
  if (events.length === 0) return [];

  const all = events.flatMap((e) => [e.date, e.endDate ?? e.date]).sort();
  const first = parseISODate(all[0]);
  const last = parseISODate(all[all.length - 1]);

  const months: MonthGrid[] = [];
  const cursor = new Date(first.getFullYear(), first.getMonth(), 1);

  while (cursor <= last) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = Array(
      new Date(year, month, 1).getDay(),
    ).fill(null);

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(toISODate(new Date(year, month, day)));
    }
    while (cells.length % 7 !== 0) cells.push(null);

    months.push({
      key: `${year}-${month}`,
      year,
      month,
      cells,
    });
    cursor.setMonth(month + 1);
  }

  return months;
};

const monthLabel = ({ year, month }: MonthGrid, language: Language): string =>
  language === "en"
    ? `${MONTHS_EN[month]} ${year}`
    : // 民國年更貼近校內慣用說法，西元年另外附註
      `民國 ${year - 1911} 年 ${month + 1} 月（${year}）`;

const formatDateLabel = (event: CalendarEvent, language: Language): string => {
  const day = (date: Date) =>
    language === "en"
      ? `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAYS_EN[date.getDay()]})`
      : `${date.getMonth() + 1}/${date.getDate()}（${WEEKDAYS[date.getDay()]}）`;
  const startLabel = day(parseISODate(event.date));

  if (!event.endDate) return startLabel;

  return `${startLabel} – ${day(parseISODate(event.endDate))}`;
};

interface MonthCarouselProps {
  months: MonthGrid[];
  /** "YYYY-MM-DD" */
  today: string;
  eventsByDate: Map<string, CalendarEvent[]>;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

/**
 * 桌機把整學期的月份並排成格狀；手機一次只放得下一個月，改用 scroll-snap 輪播，
 * 直接沿用原生觸控左右滑動。
 *
 * 一開始停在今天所在的月份，今天不在這個學期裡就是第一個月。換學期時要重來一次，
 * 作法是由父層以 key 讓本元件重新掛載，不必在 effect 裡 setState。
 */
const MonthCarousel = ({
  months,
  today,
  eventsByDate,
  selectedDate,
  onSelectDate,
}: MonthCarouselProps) => {
  const [initialMonth] = useState(() =>
    Math.max(
      0,
      months.findIndex((month) => month.cells.includes(today)),
    ),
  );
  const [activeMonth, setActiveMonth] = useState(initialMonth);
  const { language, t } = useLanguage();
  const weekdays = language === "en" ? WEEKDAYS_EN_NARROW : WEEKDAYS;
  const carouselRef = useRef<HTMLDivElement>(null);

  // 在繪製前就捲到定位，畫面才不會先閃過第一個月。桌機沒有水平捲動，不受影響。
  useLayoutEffect(() => {
    const carousel = carouselRef.current;

    if (carousel) carousel.scrollLeft = initialMonth * carousel.clientWidth;
  }, [initialMonth]);

  /**
   * 由捲動位置回推目前停在第幾個月。每張卡片剛好等於容器寬度且無間距，
   * 所以四捨五入即是索引；桌機是格狀排列不會觸發水平捲動。
   */
  const handleScroll = () => {
    const carousel = carouselRef.current;

    if (!carousel || carousel.clientWidth === 0) return;

    setActiveMonth(Math.round(carousel.scrollLeft / carousel.clientWidth));
  };

  const goToMonth = (index: number) => {
    const carousel = carouselRef.current;

    if (!carousel) return;

    carousel.scrollTo({
      left: index * carousel.clientWidth,
      behavior: "smooth",
    });
  };

  return (
    <div>
      {/* 手機：一次一個月的 scroll-snap 輪播。sm 以上回到並排格狀並關掉水平捲動。 */}
      <div
        ref={carouselRef}
        aria-label={t("每月行事曆", "Monthly calendar")}
        className="flex snap-x snap-mandatory overflow-x-auto sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-x-visible xl:grid-cols-3"
        role="group"
        onScroll={handleScroll}
      >
        {months.map((month) => (
          <Card
            key={month.key}
            className="w-full shrink-0 snap-center p-3 sm:w-auto"
          >
            <h3
              className={cardTitle({ size: "sm", class: "mb-2 text-center" })}
            >
              {monthLabel(month, language)}
            </h3>
            <div className="grid grid-cols-7 gap-px text-center text-xs">
              {weekdays.map((weekday, index) => (
                <div
                  key={weekday}
                  className={clsx(
                    "py-1 font-medium",
                    index === 0 || index === 6 ? "text-danger" : "text-muted",
                  )}
                >
                  {weekday}
                </div>
              ))}
              {month.cells.map((date, index) => {
                if (!date) return <div key={`blank-${index}`} />;

                const dayEvents = eventsByDate.get(date) ?? [];
                const holiday = dayEvents.some((e) => e.isHoliday);
                const selected = selectedDate === date;
                const isToday = date === today;
                const dateLabel = isToday
                  ? t(`${date}（今天）`, `${date} (today)`)
                  : date;

                return (
                  <button
                    key={date}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={
                      dayEvents.length > 0
                        ? t(
                            `${dateLabel}，${dayEvents.length} 個事件`,
                            `${dateLabel}, ${dayEvents.length} ${dayEvents.length === 1 ? "event" : "events"}`,
                          )
                        : dateLabel
                    }
                    aria-pressed={selected}
                    className={clsx(
                      "aspect-square rounded-sm p-1 leading-tight transition-colors",
                      selected && "ring-2 ring-blue-500 dark:ring-blue-400",
                      dayEvents.length === 0 && "text-muted/60",
                      dayEvents.length > 0 &&
                        !holiday &&
                        "bg-blue-100 font-medium text-blue-800 hover:bg-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:hover:bg-blue-900/70",
                      holiday &&
                        "bg-red-100 font-medium text-red-800 hover:bg-red-200 dark:bg-red-900/40 dark:text-red-200 dark:hover:bg-red-900/70",
                    )}
                    disabled={dayEvents.length === 0}
                    type="button"
                    onClick={() => onSelectDate(selected ? null : date)}
                  >
                    <span
                      className={clsx(
                        isToday &&
                          "inline-grid size-6 place-items-center rounded-full bg-accent font-semibold text-accent-foreground",
                      )}
                    >
                      {parseISODate(date).getDate()}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      {/* 輪播沒有捲軸，用圓點交代總共幾個月、目前在哪一個，也提供不靠滑動的切換方式 */}
      {months.length > 1 && (
        <div className="mt-1 flex justify-center sm:hidden">
          {months.map((month, index) => (
            <button
              key={month.key}
              aria-current={index === activeMonth}
              aria-label={t(
                `跳至 ${monthLabel(month, "zh")}`,
                `Go to ${monthLabel(month, "en")}`,
              )}
              // 圓點只有 8px，按鈕留 24px 才點得準（WCAG 2.5.8）。
              className="grid size-6 place-items-center"
              type="button"
              onClick={() => goToMonth(index)}
            >
              <span
                className={clsx(
                  "size-2 rounded-full transition-colors",
                  index === activeMonth
                    ? "bg-blue-500 dark:bg-blue-400"
                    : "bg-muted/40",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * 學期行事曆：上方月曆標出有事件的日期，下方依時間順序列出事件。
 * 資料來自 crawler 解析 PDF 後發布的 calendar/<year>/<semester>.json。
 *
 * 手機把單位篩選移到月曆下方，讓一進畫面就看得到月曆。
 */
export const AcademicCalendar = ({ events }: AcademicCalendarProps) => {
  const [activeUnits, setActiveUnits] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  // 掛載當下的日期，取一次就好：render 必須是純的。
  const [today] = useState(() => toISODate(new Date()));
  const eventListRef = useRef<HTMLDivElement>(null);
  const { language, t } = useLanguage();

  // 事件清單在月曆與單位篩選下面，手機上點了日期多半看不到它變了。
  useEffect(() => {
    if (selectedDate) {
      eventListRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [selectedDate]);

  const units = useMemo(() => {
    const seen = new Map<string, number>();

    for (const event of events) {
      if (event.unit) seen.set(event.unit, (seen.get(event.unit) ?? 0) + 1);
    }

    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([unit]) => unit);
  }, [events]);

  const visibleEvents = useMemo(
    () =>
      activeUnits.length === 0
        ? events
        : events.filter((e) => e.unit && activeUnits.includes(e.unit)),
    [events, activeUnits],
  );

  const months = useMemo(() => buildMonths(events), [events]);

  /** 每個日期對應到當天的事件，供月曆格標記與點選日期後篩選使用。 */
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();

    for (const event of visibleEvents) {
      for (const date of datesCovered(event)) {
        const list = map.get(date);

        if (list) list.push(event);
        else map.set(date, [event]);
      }
    }

    return map;
  }, [visibleEvents]);

  const listedEvents = selectedDate
    ? (eventsByDate.get(selectedDate) ?? [])
    : visibleEvents;

  // 改變單位篩選時一併取消已選日期：原本選的那天在新篩選下可能一件事都沒有，
  // 留著只會顯示空清單，看不出來是被日期還是被單位篩掉的。
  const toggleUnit = (unit: string) => {
    setActiveUnits((current) =>
      current.includes(unit)
        ? current.filter((u) => u !== unit)
        : [...current, unit],
    );
    setSelectedDate(null);
  };

  const clearUnits = () => {
    setActiveUnits([]);
    setSelectedDate(null);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      {units.length > 0 && (
        <div className="order-2 flex flex-wrap items-center gap-2 sm:order-1">
          <span className="text-sm text-muted">
            {t("篩選單位：", "Filter by office:")}
          </span>
          {units.map((unit) => (
            <ToggleButton
              key={unit}
              isSelected={activeUnits.includes(unit)}
              size="sm"
              onChange={() => toggleUnit(unit)}
            >
              {unitLabel(unit, language)}
            </ToggleButton>
          ))}
          {activeUnits.length > 0 && (
            <Button size="sm" variant="ghost" onPress={clearUnits}>
              {t("清除篩選", "Clear filter")}
            </Button>
          )}
        </div>
      )}

      <div className="order-1 sm:order-2">
        {/* key 讓換學期時整個輪播重新掛載，重新決定要停在哪個月 */}
        <MonthCarousel
          key={months[0]?.key ?? "empty"}
          eventsByDate={eventsByDate}
          months={months}
          selectedDate={selectedDate}
          today={today}
          onSelectDate={setSelectedDate}
        />
      </div>

      <div
        ref={eventListRef}
        className="order-3 flex scroll-mt-20 flex-col gap-2"
        // 免責橫幅還在的時候會蓋住畫面底部。
        style={{
          scrollMarginBottom: `calc(1rem + var(${DISCLAIMER_OFFSET_VAR}, 0px))`,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={sectionTitle({ size: "sm" })}>
            {selectedDate
              ? t(`${selectedDate} 的事件`, `Events on ${selectedDate}`)
              : t("本學期事件", "Events this semester")}
          </h2>
          <span className="text-sm text-muted">
            {t(
              `共 ${listedEvents.length} 筆`,
              `${listedEvents.length} ${listedEvents.length === 1 ? "event" : "events"}`,
            )}
          </span>
          {selectedDate && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setSelectedDate(null)}
            >
              {t("顯示全部", "Show all")}
            </Button>
          )}
        </div>

        {listedEvents.length === 0 ? (
          <p className="py-6 text-center text-muted">
            {t("沒有符合條件的事件。", "No events match.")}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {listedEvents.map((event, index) => (
              <li
                key={`${event.date}-${index}-${event.title}`}
                className={clsx(
                  "flex flex-col gap-1 rounded-md border-l-4 px-3 py-2 sm:flex-row sm:items-center sm:gap-3",
                  event.isHoliday
                    ? "border-red-500 bg-red-50 dark:border-red-400 dark:bg-red-900/20"
                    : "border-blue-500 bg-background-secondary dark:border-blue-400",
                )}
              >
                <span className="shrink-0 font-mono text-sm text-muted sm:w-48">
                  {formatDateLabel(event, language)}
                </span>
                {event.unit && (
                  <Chip className="shrink-0" size="sm" variant="soft">
                    {unitLabel(event.unit, language)}
                  </Chip>
                )}
                <span className="grow">{event.title}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AcademicCalendar;
