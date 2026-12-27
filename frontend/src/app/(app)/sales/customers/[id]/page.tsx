import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    redirect(`/directory/customers/${(await params).id}`);
}
