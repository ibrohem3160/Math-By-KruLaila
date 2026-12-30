import { redirect } from "next/navigation";

export default function LegacyStudentRedirectPage() {
  redirect("/dashboard");
}
