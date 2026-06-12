"use client";

import { useEffect } from "react";
import { useOpenSettings } from "@/hooks/use-address";

const FALLBACK_TITLE = "\u81ea\u7528\u81ea\u5efa\u90ae\u7bb1";

export function DocumentTitle() {
  const { data } = useOpenSettings();

  useEffect(() => {
    document.title = data?.title?.trim() || FALLBACK_TITLE;
  }, [data?.title]);

  return null;
}
