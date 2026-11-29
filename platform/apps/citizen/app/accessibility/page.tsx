"use client";

import { ContentPage } from "@/components/PageHero";
import { useSite } from "@/lib/useSite";

export default function AccessibilityPage() {
  const s = useSite().pages.access;
  return <ContentPage title={s.title} sub={s.sub} sections={s.sections} />;
}
