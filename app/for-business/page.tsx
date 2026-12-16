import type { Metadata } from "next";
import { connection } from "next/server";
import { features } from "@/lib/env";
import { BusinessQrStudio } from "./_components/business-qr-studio";

export const metadata: Metadata = {
  title: "For businesses",
  description: "Invite customers to share an honest review with a QR code or link.",
};

export default async function ForBusinessPage() {
  await connection();
  return (
    <main className="review-shell">
      <BusinessQrStudio lookupEnabled={features.places} signsEnabled={features.imageGeneration} />
    </main>
  );
}
