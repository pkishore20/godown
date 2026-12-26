export type ReportLink = { key: string; title: string };
/** Columns differ from report to report, so rows are read by column name. */
export type Report = { title: string; from: string; to: string; rows: Record<string, any>[] };
