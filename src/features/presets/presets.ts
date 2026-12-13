import { getRelativeDateISO } from '@/lib/date';
import type { SearchDimension } from '@/lib/github-api';

export interface PresetScenario {
  id: string;
  titleKey: string;
  descKey: string;
  dimension: SearchDimension;
  icon: 'flame' | 'sparkles' | 'coins' | 'layers' | 'users';
  sort: string;
  order: 'desc' | 'asc';
  buildQuery: () => string;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'dark-horse',
    titleKey: 'presets.darkHorse.title',
    descKey: 'presets.darkHorse.desc',
    dimension: 'repositories',
    icon: 'flame',
    sort: 'stars',
    order: 'desc',
    buildQuery: () => `created:>${getRelativeDateISO(30)} stars:>200 archived:false`,
  },
  {
    id: 'good-first-issue',
    titleKey: 'presets.goodFirstIssue.title',
    descKey: 'presets.goodFirstIssue.desc',
    dimension: 'issues',
    icon: 'sparkles',
    sort: 'created',
    order: 'desc',
    buildQuery: () =>
      `is:issue is:open label:"good first issue" -linked:pr no:assignee created:>${getRelativeDateISO(30)}`,
  },
  {
    id: 'bounty-hunt',
    titleKey: 'presets.bountyHunt.title',
    descKey: 'presets.bountyHunt.desc',
    dimension: 'issues',
    icon: 'coins',
    sort: 'created',
    order: 'desc',
    buildQuery: () =>
      `is:issue is:open no:assignee -linked:pr label:bounty created:>${getRelativeDateISO(30)}`,
  },
  {
    id: 'hot-ts-python',
    titleKey: 'presets.hotTsPython.title',
    descKey: 'presets.hotTsPython.desc',
    dimension: 'repositories',
    icon: 'layers',
    sort: 'stars',
    order: 'desc',
    buildQuery: () =>
      `language:TypeScript language:Python stars:>1000 pushed:>${getRelativeDateISO(90)} archived:false`,
  },
  {
    id: 'active-devs',
    titleKey: 'presets.activeDevs.title',
    descKey: 'presets.activeDevs.desc',
    dimension: 'users',
    icon: 'users',
    sort: 'followers',
    order: 'desc',
    buildQuery: () => `type:user followers:>500 repos:>20`,
  },
];

export function getDefaultPreset(): PresetScenario {
  return PRESET_SCENARIOS[0];
}
