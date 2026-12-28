import { requirePortal } from "@/lib/auth/current";
import { createResumeStart } from "@/lib/services/student";
import { CreateResume } from "./create-resume";

export default async function CreateResumePage() {
  const actor = await requirePortal("STUDENT");
  // Plain copies: the profile's entries go to the same editors as on My Profile.
  return <CreateResume {...JSON.parse(JSON.stringify(await createResumeStart(actor)))} />;
}
