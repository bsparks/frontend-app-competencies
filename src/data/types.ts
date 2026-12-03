// Raw shapes of the two LMS responses, in the snake_case the server sends.

export interface RawTaxonomy {
  id: number; name: string;
}

/** One tag on a competency's lineage: the tag's id and its name. */
export interface RawLineageEntry {
  id: number;
  name: string;
}

/**
 * A tag with criteria in the course. `lineage` lists the tag and its ancestors, the top of the
 * taxonomy first and the tag itself last, so the last entry's `id` equals the competency's `id`.
 */
export interface RawCompetency {
  id: number;
  name: string;
  external_id: string | null;
  lineage: RawLineageEntry[];
  taxonomy_id: number;
}

export interface RawGroup {
  id: number;
  tag_id: number;
  parent_id: number | null;
  name: string;
  logic_operator: 'AND' | 'OR' | null;
  ordering: number;
}

export interface RawCriterion {
  id: number;
  group_id: number;
  object_id: string;
  rule_type: string;
  rule_payload: Record<string, unknown>;
}

export interface CourseCriteriaResponse {
  taxonomies: RawTaxonomy[];
  competencies: RawCompetency[];
  groups: RawGroup[];
  criteria: RawCriterion[];
}

export interface CourseOutline {
  sections: { id: string; title: string; sequence_ids: string[] }[];
  sequences: Record<string, { title: string }>;
}

// View model built from the raw responses.

export interface EffectiveRule {
  ruleType: string; rulePayload: Record<string, unknown>;
}
export interface Subsection {
  criterionId: number; usageKey: string; title: string;
}
export interface RuleBox {
  key: string; rule: EffectiveRule; subsections: Subsection[]; hiddenCount: number;
}
export interface CriteriaGroup {
  id: number; requires: 'all' | 'any'; ruleBoxes: RuleBox[];
}
export interface TagGroups {
  separator: 'AND' | 'OR'; groups: CriteriaGroup[];
}
/**
 * A tag in a card. `path` holds the tag names from the top of the taxonomy down to the tag and
 * `name` is the last of them. `tagId` is the tag's id, whether or not the tag has criteria.
 * `hasCriteria` is true when the tag itself is one of the response's competencies. `groups` is
 * `null` when the tag has no criteria or no course-level group.
 */
export interface CardNode {
  path: string[];
  name: string;
  tagId: number;
  hasCriteria: boolean;
  groups: TagGroups | null;
  children: CardNode[];
}
export interface CompetencyCardData {
  breadcrumb: string[]; heading: CardNode;
}
export interface TaxonomySection {
  taxonomyId: number; name: string; cards: CompetencyCardData[];
}
