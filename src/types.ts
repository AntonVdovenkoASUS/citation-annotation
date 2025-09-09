export interface CitedEvidenceSnippet {
  text: string;
  start_index_in_input: number;
  end_index_in_input: number;
  found_multiple_occurrences: boolean;
  occurrence_chosen: number | null;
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
  [key: string]: any;
}

export interface AppState {
  data: DataRow[];
  currentIndex: number;
  editingCitation: number | null;
  selectedText: {
    input?: { start: number; end: number; text: string };
    output?: { start: number; end: number; text: string };
  };
  mode: 'browse' | 'edit' | 'select';
}