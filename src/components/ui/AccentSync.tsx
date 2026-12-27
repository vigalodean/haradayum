"use client";
import { useEffect } from "react";
import { applyAccent } from "@/lib/accent";
import { useBoard } from "@/lib/queries";

/** Keeps the page colour in step with the accent saved on the board. */
export function AccentSync() {
  const { data } = useBoard();
  const accent = data?.board.accent;
  useEffect(() => {
    if (accent) applyAccent(accent);
  }, [accent]);
  return null;
}
