// src/layouts/app/components/sidebar/filterNavByPipeline.js
// Option B Two-Level Navigation Filter ("business" | "store"), no Work Modes

import { PIPELINE_LEVELS } from "@/contexts/routePipelinePolicy";
import { normalizeWorkLevel } from "@/utils/workAccess";

const isLevelMatch = (itemOrGroup, activeLevel) => {
  const levels = itemOrGroup?.levels;
  if (!levels || !Array.isArray(levels) || levels.length === 0) {
    return true;
  }
  if (levels.includes("all")) {
    return true;
  }
  return levels.includes(activeLevel);
};

export const filterNavByPipeline = (groups = [], activeLevel) => {
  if (!Array.isArray(groups)) return [];

  const targetLevel =
    normalizeWorkLevel(activeLevel) || PIPELINE_LEVELS.BUSINESS;

  return groups
    .filter((group) => isLevelMatch(group, targetLevel))
    .map((group) => {
      const items = (group.items || [])
        .filter((item) => isLevelMatch(item, targetLevel))
        .map((item) => {
          if (!item.children || item.children.length === 0) {
            return item;
          }
          const filteredChildren = item.children.filter((child) =>
            isLevelMatch(child, targetLevel),
          );
          if (filteredChildren.length === 0) return null;
          return { ...item, children: filteredChildren };
        })
        .filter(Boolean);

      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
};

export { filterNavForCollapsedRail } from "@/contexts/routePipelinePolicy";

export default filterNavByPipeline;
