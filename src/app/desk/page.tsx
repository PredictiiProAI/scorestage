import type { Metadata } from "next";
import { DeskApp } from "@/components/staff/DeskApp";

export const metadata: Metadata = { title: "Masa tehnică" };

export default function Page() {
  return <DeskApp />;
}
