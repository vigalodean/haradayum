export type GridMode = "3x3" | "9x9";
export type Fill = "dark" | "black" | "accent" | "light";
export type TextPosition = "top" | "middle" | "bottom";
export type TextSize = "small" | "medium" | "large";
export type ImageStyle = "tint" | "units" | "original";
export type Corner = "square" | "soft" | "round";

export type Board = {
  id: string;
  year: number;
  accent: string;
  grid_mode: GridMode;
  box_size: number;
};

export type Cell = {
  id: string;
  board_id: string;
  block: number;
  slot: number;
  text: string;
  rationale: string | null;
  starting_point: string | null;
  is_habit: boolean;
  col_span: 1 | 2;
  row_span: 1 | 2;
  fill: Fill;
  corner: Corner;
  text_position: TextPosition | null;
  text_size: TextSize;
  image_path: string | null;
  image_alt: string | null;
  image_style: ImageStyle;
  image_zoom: number;
  image_x: number;
  image_y: number;
  image_source: "upload" | "pixabay" | null;
  image_credit: string | null;
  image_page_url: string | null;
};

export type CellPatch = Partial<Omit<Cell, "id" | "board_id">>;

export type ActionItem = {
  id: string;
  cell_id: string;
  text: string;
  remind_at: string | null;
  repeat: "daily" | "weekly" | null;
  done: boolean;
};

export type HabitLog = { cell_id: string; day: string };

export type JournalMedia = { id: string; path: string; kind: "photo" | "voice" };

export type JournalEntry = {
  id: string;
  day: string;
  body: string;
  created_at: string;
  goals: string[];
  media: JournalMedia[];
};

export type BoardData = { board: Board; cells: Cell[] };

/** `thumb` is Pixabay's small preview: light enough for the result list and the instant box picture. */
export type Picture = { id: number; alt: string; credit: string; page: string; src: string; thumb: string };
