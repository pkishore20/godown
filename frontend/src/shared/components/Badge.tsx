import { label } from "@/shared/lib/format";

export const Badge = ({ value }: { value: string }) => <span className={`badge ${value}`}>{label(value)}</span>;
