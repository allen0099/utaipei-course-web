import { Button } from "@heroui/react";

import { EmptyState } from "@/components/states.tsx";
import { NotFoundError } from "@/hooks/useFetchJson.ts";
import { useT } from "@/i18n/language.tsx";

export interface FetchErrorProps {
  message?: string;
  /** 與 missingMessage 一起給：404 時改說「尚未收錄」，而且不給重試按鈕。 */
  error?: Error | null;
  missingMessage?: string;
  onRetry: () => void;
  className?: string;
}

/** Compact inline error notice with a retry button, for failed data fetches. */
export const FetchError = ({
  message,
  error,
  missingMessage,
  onRetry,
  className,
}: FetchErrorProps) => {
  const t = useT();

  if (missingMessage && error instanceof NotFoundError) {
    return <EmptyState className={className} title={missingMessage} />;
  }

  return (
    <div
      className={`flex flex-col items-center gap-2 text-center text-danger ${className ?? ""}`}
    >
      <span>
        {message ||
          t(
            "資料載入失敗，請檢查網路連線後重試。",
            "Failed to load data. Check your connection and try again.",
          )}
      </span>
      <Button size="sm" variant="ghost" onPress={onRetry}>
        {t("重試", "Retry")}
      </Button>
    </div>
  );
};

export default FetchError;
