import type { Metadata } from "next";
import Homepage from "@/components/home/Homepage";
import HomepageExplore from "@/components/home/HomepageExplore";
import { connection } from "next/server";
import { readPublicHomepageSlides } from "@/lib/homepage-slides/server";

export const metadata: Metadata = {
  title: "Robot Mowers, Installation & Service | Integrity Distribution Systems",
  description:
    "Shop Lymow, Yarbo and Pandag robot mowers with lower-48 shipping. IDS offers nationwide remote assistance and regional demos, installation and repair.",
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function Page() {
  await connection();
  const heroSnapshot = await readPublicHomepageSlides();
  return (
    <Homepage key={heroSnapshot.serverTime} heroSnapshot={heroSnapshot}>
      <HomepageExplore />
    </Homepage>
  );
}
