"use client";

import * as React from "react";
import { useLocaleStore } from "@/stores/localeStore";

export function LocaleProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const locale = useLocaleStore((s) => s.locale);
  const hydrate = useLocaleStore((s) => s.hydrate);

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  return <>{children}</>;
}
