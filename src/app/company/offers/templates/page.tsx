import { redirect } from "next/navigation";

/** Offer letter templates moved to Templates. */
export default function OfferTemplatesPage() {
  redirect("/company/templates?tab=offers");
}
