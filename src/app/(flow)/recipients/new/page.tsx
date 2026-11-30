import { Suspense } from "react";
import { AddRecipientFlow } from "./add-recipient-flow";

export default function AddRecipientPage() {
  return (
    <Suspense>
      <AddRecipientFlow />
    </Suspense>
  );
}
