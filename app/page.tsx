import { connection } from "next/server";
import { features } from "@/lib/env";
import { Landing } from "./_components/landing";

export default async function Home() {
  await connection();
  return <Landing lookupEnabled={features.places} />;
}
