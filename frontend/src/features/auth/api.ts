import { api } from "@/shared/lib/api";
import type { FormValues, Session } from "@/shared/types";

export const signIn = (body: FormValues) => api<Session>("auth/login", "POST", body);
export const signUp = (body: FormValues) => api<Session>("auth/register", "POST", body);
export const signOut = () => api<void>("auth/logout", "POST");
