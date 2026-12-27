import PartyFormScreen from "@/features/parties/components/PartyFormScreen";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    return <PartyFormScreen type="customer" id={(await params).id} />;
}
