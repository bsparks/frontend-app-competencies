// Raw shapes of the two LMS responses, in the snake_case the server sends.

export interface RawTaxonomy {
  id: number; name: string;
}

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
  sequences: Record<string, { title: string; effective_start?: string | null }>;
}

/**
 * A learner's recorded status for a competency tag. `demonstrated_in_course` is the other course
 * run where the learner demonstrated it, or null.
 */
export interface RawTagStatus {
  tag_id: number;
  status: string;
  demonstrated_in_course: { course_key: string; title: string } | null;
}

export interface CompetencyStatusesResponse {
  student_competency_statuses: RawTagStatus[];
  student_competency_criteria_statuses: { criterion_id: number; status: string }[];
}

export interface ProgressScoresResponse {
  section_scores: { subsections: { block_key: string; percent_graded: number; show_grades: boolean; show_correctness: string }[] }[];
}

// View model built from the raw responses.

export interface EffectiveRule {
  ruleType: string; rulePayload: Record<string, unknown>;
}
export interface Subsection {
  criterionId: number; usageKey: string; title: string;
}
export interface RuleBox {
  key: string; rule: EffectiveRule; subsections: Subsection[]; hiddenCriterionIds: number[];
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

/** The status an oval shows. `Available` is display-only: the server never stores it. */
export type DisplayStatus = 'Available' | 'PartiallyAttempted' | 'AttemptedNotDemonstrated' | 'Demonstrated';
/** What a named subsection row shows; `percentGraded` is null unless the row shows a score. */
export interface CriterionStatus {
  status: DisplayStatus; percentGraded: number | null;
}
/** The statuses a competency tag can show. */
export type TagDisplayStatus = 'Available' | 'PartiallyAttempted' | 'Demonstrated';
/** What a tag shows: its status, and the other course it was demonstrated in, if any. */
export interface TagStatus {
  status: TagDisplayStatus;
  demonstratedInCourse: { courseKey: string; title: string } | null;
}
export interface CompetencyStatuses {
  criteria: Map<number, CriterionStatus>;
  tags: Map<number, TagStatus>;
}

/**
 * One segment of the sunburst. `id` is `tag-<tagId>` or `criterion-<criterionId>`. Angles are in
 * radians, 0 at 12 o'clock, growing in reading order.
 */
export type SunburstNode = SunburstTagNode | SunburstSubsectionNode;
interface SunburstNodeBase {
  id: string;
  status: DisplayStatus;
  startAngle: number;
  endAngle: number;
  /** The ids of the node's ancestor tags, outermost first; empty for a card heading. */
  ancestorIds: string[];
}
/**
 * A tag's `ring` is 0 for a card heading and grows by one per nesting depth. Its own span runs
 * from `startAngle` to `ownEndAngle` and covers its own subsections, or all of its span when it
 * has no subsections and no child rows. `card` is the tag's card node, and `entry` is the tag's
 * recorded status, or `null` when the learner has none (`status` is then `Available`).
 */
export interface SunburstTagNode extends SunburstNodeBase {
  kind: 'tag'; ring: number; ownEndAngle: number; card: CardNode; entry: TagStatus | null;
}
/**
 * A subsection has no ring and no own span. `title` is its outline title and `entry` is its
 * recorded status, or `null` when it has none. A hidden subsection has `null` for both.
 */
export interface SunburstSubsectionNode extends SunburstNodeBase {
  kind: 'subsection'; title: string | null; entry: CriterionStatus | null;
}
/** The nodes of one taxonomy in reading order, and how many tag rings they use. */
export interface SunburstTree {
  nodes: SunburstNode[]; tagRingCount: number;
}

/**
 * What a sunburst tooltip shows for one segment. `count` is the number of subsections under a
 * competency, hidden ones included. `rule` is set only for a competency whose whole requirement is
 * one rule; `iconStatuses` is `null` when there are too many subsections to show as icons.
 */
export type SunburstTooltipContent =
  | {
    kind: 'competency'; name: string; status: TagDisplayStatus | null; count: number;
    rule: { requires: 'all' | 'any'; rule: EffectiveRule } | null;
    iconStatuses: DisplayStatus[] | null;
  }
  | { kind: 'subsection'; name: string; status: CriterionStatus | null }
  | { kind: 'hidden' };
