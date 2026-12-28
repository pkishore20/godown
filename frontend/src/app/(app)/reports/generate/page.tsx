import { Suspense } from "react";
import GenerateReportScreen from "@/features/reports/components/GenerateReportScreen";

export default function Page() {
    return (
        <Suspense>
            <GenerateReportScreen />
        </Suspense>
    );
}
