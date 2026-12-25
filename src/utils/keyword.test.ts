import { expect, test } from "vitest";

import {
  buildSearchText,
  matchesKeyword,
  parseKeyword,
} from "@/utils/keyword.ts";

const calculus = buildSearchText(
  "微積分 (一)",
  "Calculus (Part I)",
  "1872",
  "姚為成",
  "資科系一",
  "博愛 C315",
);
const search = (input: string, text = calculus) =>
  matchesKeyword(text, parseKeyword(input));

test("spacing, width and case do not matter", () => {
  for (const input of [
    "微積分(一)",
    "微積分 (一)",
    "微積分（一）",
    "博愛c315",
    "Ｃ３１５",
    "calculus(part",
    "  1872 ",
  ]) {
    expect(search(input), input).toBe(true);
  }
});

test("every term has to match, each in any field", () => {
  expect(search("姚為成 微積分")).toBe(true);
  expect(search("姚為成　c315")).toBe(true);
  expect(search("姚為成 統計")).toBe(false);
  // 一個詞不能橫跨兩個欄位。
  expect(search("1872姚為成")).toBe(false);
});

test("a copied course name stays one term", () => {
  const other = buildSearchText("微積分", "", "1833", "", "體育課程 (一)");

  expect(search("微積分 (一)", other)).toBe(false);
  expect(search("微積分 體育", other)).toBe(true);
});

test("臺 and 台 are the same", () => {
  const history = buildSearchText("臺灣史", undefined);

  expect(search("台灣", history)).toBe(true);
  expect(search("臺灣", buildSearchText("台灣文學"))).toBe(true);
});

test("a blank keyword has no terms", () => {
  expect(parseKeyword(" 　 ")).toEqual([]);
});
