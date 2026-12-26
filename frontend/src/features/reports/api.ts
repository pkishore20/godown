export const reportPath = (key: string, period: string) => `reports/${key}?${period}`;
export const reportFileUrl = (key: string, period: string) => `/api/v1/${reportPath(key, period)}&format=csv`;
