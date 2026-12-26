import { api } from "@/shared/lib/api";
import type { DayClose, Mission, NewDayClose } from "./types";

export const MISSIONS = "missions";

export const answerDecision = (key: string, state: "done" | "dismissed") => api<void>("decisions", "POST", { key, state });
export const setMissionProgress = (id: number, progress: number) => api<Mission>(`${MISSIONS}/${id}`, "PUT", { progress });
export const closeDay = (body: NewDayClose) => api<DayClose>("day-close", "POST", body);
