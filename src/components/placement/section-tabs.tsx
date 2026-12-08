"use client";

import { SECTIONS, type Section } from "@/constants";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SectionFilterValue = "ALL" | Section;

interface SectionTabsProps {
  value: SectionFilterValue;
  onValueChange: (value: SectionFilterValue) => void;
  counts?: Partial<Record<SectionFilterValue, number>>;
}

export function SectionTabs({ value, onValueChange, counts }: SectionTabsProps) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onValueChange(next as SectionFilterValue)}
    >
      <TabsList>
        <TabsTrigger value="ALL">
          All{counts?.ALL !== undefined ? ` (${counts.ALL})` : ""}
        </TabsTrigger>
        {SECTIONS.map((section) => (
          <TabsTrigger key={section} value={section}>
            Sec {section}
            {counts?.[section] !== undefined ? ` (${counts[section]})` : ""}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
