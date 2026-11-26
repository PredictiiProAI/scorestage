import type { Metadata } from "next";
import { AdminApp } from "@/components/staff/AdminApp";

export const metadata: Metadata = { title: "Administrare" };

export default function Page() {
  return <AdminApp />;
}
