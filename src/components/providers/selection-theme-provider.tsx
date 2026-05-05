"use client";

import { useEffect } from "react";
import { useUIStore } from "@/store/ui.store";

export function SelectionThemeHandler() {
  const selectionModeActive = useUIStore((state) => state.selectionModeActive);

  useEffect(() => {
    if (selectionModeActive) {
      document.body.classList.add("selection-active");
    } else {
      document.body.classList.remove("selection-active");
    }
  }, [selectionModeActive]);

  return null;
}
