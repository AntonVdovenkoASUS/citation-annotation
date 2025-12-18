export interface CitedEvidenceSnippet {
  text: string;
  path_in_input: string | null;
  start_index_in_input: number;
  end_index_in_input: number;
  found_multiple_occurrences: boolean;
  occurrence_chosen: number | null;
}

// Mapping from display position to original JSONPath and relative position
export interface PositionMapEntry {
  jsonPath: string;
  fieldStartInDisplay: number;
  fieldEndInDisplay: number;
  originalValue: string;
}

export interface InputPositionMap {
  entries: PositionMapEntry[];
}

export interface Citation {
  statement_from_analysis: string;
  statement_start_index_in_analysis: number;
  statement_end_index_in_analysis: number;
  statement_found_multiple_occurrences: boolean;
  statement_occurrence_chosen: number;
  cited_evidence_snippets: CitedEvidenceSnippet[];
  explanation: string;
}

export interface CitationsData {
  citations: Citation[];
  reasoning?: string[];
  processing_warnings?: string[];
}

export interface Message {
  role?: string;
  content?: string;
  qwen3_8b_citations?: CitationsData;
}

export interface DataRow {
  msgs: Message[];
  _instruction?: string;
  _instName?: string;
  [key: string]: any;
}

export interface SelectedTextInfo {
  start: number;
  end: number;
  text: string;
  path_in_input?: string | null;
  relativeStart?: number;
  relativeEnd?: number;
}

export interface AppState {
  data: DataRow[];
  currentIndex: number;
  editingCitation: number | null;
  selectedText: {
    input?: SelectedTextInfo;
    output?: SelectedTextInfo;
  };
  mode: 'browse' | 'edit' | 'select';
}