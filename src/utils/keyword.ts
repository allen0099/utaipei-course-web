/**
 * 比對前的正規化：全形／半形、大小寫、臺／台視為相同，空白一律拿掉。
 *
 * 爬蟲會在中英文與括號之間補空格（「微積分 (一)」「博愛 C315」），使用者不會
 * 照著打，所以兩邊都不看空白。
 */
const normalize = (text: string): string =>
  text.normalize("NFKC").toLowerCase().replace(/臺/g, "台").replace(/\s+/g, "");

/**
 * 一筆資料所有可搜尋欄位合成的字串。每筆算一次存起來，不要每按一個鍵重算。
 * 用換行隔開，關鍵字裡沒有空白，就不會跨欄位誤中。
 */
export const buildSearchText = (...fields: (string | undefined)[]): string =>
  fields.map((field) => normalize(field ?? "")).join("\n");

/**
 * 輸入依空白切成多個詞；「姚為成 微積分」是兩個條件，不是一個字串。
 *
 * 括號前的空白不切：課名本身就長成「微積分 (一)」，切開的話整段複製課名來查，
 * 會連「微積分」配上別欄的「(一)」一起找出來。
 */
export const parseKeyword = (input: string): string[] =>
  input
    .replace(/\s+(?=[(（])/g, "")
    .split(/\s+/)
    .map(normalize)
    .filter(Boolean);

/** 每一個詞都要出現在某一個欄位裡。 */
export const matchesKeyword = (searchText: string, terms: string[]): boolean =>
  terms.every((term) => searchText.includes(term));
