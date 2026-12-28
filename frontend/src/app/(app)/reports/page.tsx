import { redirect } from "next/navigation";

/** The report boxes live on the Generate report page. */
export default function Page() {
    redirect("/reports/generate");
}
