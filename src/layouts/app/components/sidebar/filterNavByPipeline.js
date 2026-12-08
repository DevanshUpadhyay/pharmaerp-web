// src/layouts/app/components/sidebar/filterNavByPipeline.js
// Option B Two-Level Navigation Filter ("business" [workspace | company] | "store"), no Work Modes

import {
  PIPELINE_LEVELS,
  filterNavForCollapsedRail,
} from "../../../../contexts/routePipelinePolicy.js";
import { normalizeWorkLevel } from "../../../../utils/workAccess.js";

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

const isBusinessScopeMatch = (itemOrGroup, activeLevel, businessScope) => {
  if (activeLevel !== PIPELINE_LEVELS.BUSINESS || !businessScope) {
    return true;
  }
  const scopes = itemOrGroup?.scopes;
  if (!scopes || !Array.isArray(scopes) || scopes.length === 0) {
    return true;
  }
  if (scopes.includes("all")) {
    return true;
  }
  return scopes.includes(businessScope);
};

export const filterNavByPipeline = (
  groups = [],
  activeLevel,
  { hasActiveCompany = true } = {},
) => {
  if (!Array.isArray(groups)) return [];

  const targetLevel =
    normalizeWorkLevel(activeLevel) || PIPELINE_LEVELS.BUSINESS;
  const businessScope =
    targetLevel === PIPELINE_LEVELS.BUSINESS
      ? hasActiveCompany
        ? "company"
        : "workspace"
      : null;

  return groups
    .filter(
      (group) =>
        isLevelMatch(group, targetLevel) &&
        isBusinessScopeMatch(group, targetLevel, businessScope),
    )
    .map((group) => {
      const items = (group.items || [])
        .filter(
          (item) =>
            isLevelMatch(item, targetLevel) &&
            isBusinessScopeMatch(item, targetLevel, businessScope),
        )
        .map((item) => {
          if (!item.children || item.children.length === 0) {
            return item;
          }
          const filteredChildren = item.children.filter(
            (child) =>
              isLevelMatch(child, targetLevel) &&
              isBusinessScopeMatch(child, targetLevel, businessScope),
          );
          if (filteredChildren.length === 0) return null;
          return { ...item, children: filteredChildren };
        })
        .filter(Boolean);

      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
};

export { filterNavForCollapsedRail };

export default filterNavByPipeline;
