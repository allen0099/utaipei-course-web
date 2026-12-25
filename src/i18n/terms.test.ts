import { expect, it } from "vitest";

import { Translate } from "@/i18n/language.tsx";
import { courseTime } from "@/i18n/terms.ts";

const en: Translate = (_, text) => text;
const zh: Translate = (text) => text;

it("translates every weekday in a course time and leaves the rest alone", () => {
  expect(courseTime("(一) 8-10 (日) 3", en)).toBe("(Mon) 8-10 (Sun) 3");
  expect(courseTime("時間未定", en)).toBe("時間未定");
  expect(courseTime("(二) 2-4", zh)).toBe("(二) 2-4");
});
