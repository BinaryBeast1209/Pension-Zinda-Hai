"use client";

import { ContentPage } from "@/components/PageHero";
import { useSite } from "@/lib/useSite";

export default function PoliciesPage() {
  const s = useSite().pages.policies;
  return <ContentPage title={s.title} sub={s.sub} sections={s.sections} ids={["privacy", "terms", "links", "copyright"]} />;
}
