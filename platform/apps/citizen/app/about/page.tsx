"use client";

import { ContentPage } from "@/components/PageHero";
import { useSite } from "@/lib/useSite";

export default function AboutPage() {
  const s = useSite().pages.about;
  return <ContentPage title={s.title} sub={s.sub} sections={s.sections} ids={["problem", "what", "who", "enrol", "safety"]} />;
}
