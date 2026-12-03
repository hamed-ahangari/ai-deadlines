export interface Deadline {
  type: string;
  label: string;
  date: string;
  timezone?: string;
}

export interface Conference {
  id: string;
  title: string;
  full_name?: string;
  year: number;
  link?: string;
  deadline?: string; // Legacy single-deadline field (used by older entries)
  deadlines?: Deadline[];
  timezone?: string;
  date: string;
  city?: string;
  country?: string;
  venue?: string;
  tags?: string[];
  note?: string;
  start?: string | Date;
  end?: string | Date;
  rankings?: string;
  hindex?: number;
  era_rating?: string; // ERA rating (e.g., 'a', 'b', 'c')
  // Legacy milestone fields retained for cvpr25/cvpr26 backward compatibility
  abstract_deadline?: string;
  rebuttal_period_end?: string;
  final_decision_date?: string;
  review_release_date?: string;
}
