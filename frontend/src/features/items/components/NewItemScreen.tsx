import ItemForm from "@/features/items/components/ItemForm";
import { PageHead } from "@/shared/components/PageHead";

export default function NewItemScreen() {
    return (
        <>
            <PageHead title="New item" />
            <ItemForm />
        </>
    );
}
