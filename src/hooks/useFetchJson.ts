import { useCallback, useEffect, useState } from "react";

// Module-level cache shared across all hook instances so repeatedly-fetched
// static JSON (e.g. yms.json) is only requested once per session.
const jsonCache = new Map<string, Promise<unknown>>();

// 共用同一個網址的元件要一起重試：只重跑按下「重試」的那一個，其他的會停在
// 錯誤狀態（yms.json 重試成功、選單都回來了，卻仍然說無法確認目前學期）。
const reloadListeners = new Set<(url: string) => void>();

/**
 * 伺服器上沒有這份資料（404）。資料是逐學年期發佈的，所以這代表「尚未收錄」，
 * 重試不會有結果；斷線或伺服器錯誤才值得重試。
 */
export class NotFoundError extends Error {}

const fetchJson = <T>(url: string, signal?: AbortSignal): Promise<T> => {
  return fetch(url, { signal }).then((res) => {
    if (!res.ok) {
      const message = `請求失敗（HTTP ${res.status}）：${url}`;

      throw res.status === 404
        ? new NotFoundError(message)
        : new Error(message);
    }

    return res.json() as Promise<T>;
  });
};

export interface UseFetchJsonResult<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

export interface UseFetchJsonOptions {
  /** Skip fetching entirely (e.g. dependent URL not ready yet). */
  enabled?: boolean;
  /** Share the fetched result across components via a module-level cache. */
  cache?: boolean;
}

/**
 * Fetch and parse a JSON endpoint with loading/error state, request
 * cancellation on unmount/dependency change, and an optional shared
 * in-memory cache for URLs that are fetched repeatedly (e.g. yms.json).
 */
export function useFetchJson<T>(
  url: string | null | undefined,
  options: UseFetchJsonOptions = {},
): UseFetchJsonResult<T> {
  const { enabled = true, cache = false } = options;
  const shouldFetch = !!url && enabled;

  // 結果跟它的網址一起存，換網址的那一刻舊資料就對不上、自然不會被回傳 ——
  // 否則切學期時會拿上學期的資料顯示或匯出，新的載入失敗時還會一直留著。
  const [result, setResult] = useState<{
    url: string;
    data?: T;
    error: Error | null;
  } | null>(null);
  const current = result?.url === url ? result : null;
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setResult(null);
    setReloadToken((token) => token + 1);
  }, []);

  useEffect(() => {
    if (!url || !cache) return;

    const listener = (reloadedUrl: string) => {
      if (reloadedUrl === url) reload();
    };

    reloadListeners.add(listener);

    return () => {
      reloadListeners.delete(listener);
    };
  }, [url, cache, reload]);

  const refetch = useCallback(() => {
    if (url && cache) {
      jsonCache.delete(url);
      reloadListeners.forEach((listener) => listener(url));
    } else {
      reload();
    }
  }, [url, cache, reload]);

  useEffect(() => {
    if (!shouldFetch) {
      return;
    }

    const activeUrl = url as string;
    const controller = new AbortController();

    // Cached requests intentionally don't use this consumer's AbortSignal:
    // the underlying fetch is shared across every component interested in
    // this URL, so one consumer unmounting (aborting) must not cancel the
    // in-flight request for everyone else. Non-cached requests are 1:1 with
    // a single consumer, so they can be tied to its signal as usual.
    const request = cache
      ? ((jsonCache.get(activeUrl) as Promise<T> | undefined) ??
        (() => {
          const promise = fetchJson<T>(activeUrl);

          jsonCache.set(activeUrl, promise);
          promise.catch(() => jsonCache.delete(activeUrl));

          return promise;
        })())
      : fetchJson<T>(activeUrl, controller.signal);

    request
      .then((json) => {
        if (controller.signal.aborted) return;
        setResult({ url: activeUrl, data: json, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResult({
          url: activeUrl,
          error: err instanceof Error ? err : new Error(String(err)),
        });
      });

    return () => {
      controller.abort();
    };
  }, [url, shouldFetch, cache, reloadToken]);

  return {
    data: current?.data,
    loading: shouldFetch && !current,
    error: current?.error ?? null,
    refetch,
  };
}
