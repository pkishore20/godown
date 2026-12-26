import { api } from "@/shared/lib/api";
import type { Company, CompanySettings, FormValues } from "@/shared/types";

export const USERS = "settings/users";
export const ACTIVITY = "settings/activity";

export const updateCompany = (body: Partial<Omit<Company, "settings">> & { settings?: Partial<CompanySettings> }) =>
    api<Company>("settings/company", "PUT", body);
export const changePassword = (body: FormValues) => api<void>("auth/password", "PUT", body);

export const importFile = (kind: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return api<{ imported: number }>(`settings/import/${kind}`, "POST", body);
};
