import type { Metadata } from "next";
import { RegisterForm } from "./form";
export const metadata: Metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  return <RegisterForm initialType={type === "COMPANY" || type === "COLLEGE" ? type : "STUDENT"} />;
}
