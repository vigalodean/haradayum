import { createEvents, type EventAttributes } from "ics";
import type { ActionItem, Cell } from "./types";

/** One calendar file with a reminder for each action item that has a time. */
export function reminderFile(cell: Cell, items: ActionItem[]) {
  const timed = items.filter((i) => i.remind_at);
  if (!timed.length) return { error: "Give at least one action item a reminder time first." };
  const events: EventAttributes[] = timed.map((i) => {
    const d = new Date(i.remind_at!);
    return {
      uid: `${i.id}@sidequest`,
      title: i.text,
      description: `${cell.text}${cell.rationale ? `\n\n${cell.rationale}` : ""}`,
      start: [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()],
      startInputType: "local",
      duration: { minutes: 15 },
      recurrenceRule: i.repeat === "daily" ? "FREQ=DAILY" : i.repeat === "weekly" ? "FREQ=WEEKLY" : undefined,
      alarms: [{ action: "display", description: i.text, trigger: { minutes: 0, before: true } }],
      calName: "Side quest",
    };
  });
  const { error, value } = createEvents(events, { productId: "sidequest/board", calName: "Side quest" });
  if (error || !value) return { error: "The calendar file could not be made. Check the reminder times." };
  return { value };
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
