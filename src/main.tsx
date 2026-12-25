import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router";

import App from "./App.tsx";
import { Provider } from "./provider.tsx";

import { SelectedCoursesProvider } from "@/contexts/selected-courses-context.tsx";
import { WishlistProvider } from "@/contexts/wishlist-context.tsx";
import { LanguageProvider } from "@/i18n/language.tsx";
import "@/styles/globals.css";

const PRELOAD_RELOAD_KEY = "preload-error-reloaded-at";
const PRELOAD_RELOAD_COOLDOWN_MS = 5 * 60 * 1000;

// 新版部署後舊的 chunk 檔就不在了，還開著的舊分頁一點 lazy 頁面就會載入失敗。
// 重新整理就會拿到新版，而課表都在 localStorage，不會弄丟東西。
//
// 冷卻時間擋住「重整後還是失敗」的無限迴圈；sessionStorage 不能用時沒辦法記，
// 就不要重整。離線時重整只會更糟，一樣交給 ErrorBoundary。
window.addEventListener("vite:preloadError", () => {
  if (!navigator.onLine) return;

  try {
    const last = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY));

    if (Date.now() - last < PRELOAD_RELOAD_COOLDOWN_MS) return;

    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }

  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <Provider>
          <SelectedCoursesProvider>
            <WishlistProvider>
              <App />
            </WishlistProvider>
          </SelectedCoursesProvider>
        </Provider>
      </LanguageProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
