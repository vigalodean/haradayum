import { DEMO } from "../config";
import { localRepo } from "./local";
import { supabaseRepo } from "./supabase";

export const repo = DEMO ? localRepo : supabaseRepo;
export type { Repo, NewMedia } from "./types";
