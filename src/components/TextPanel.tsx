import React, { useRef, useMemo } from 'react';
import { Citation } from '../types';

interface TextPanelProps {
  text: string;
  citations: Citation[];
  panel: 'input' | 'output';
  onTextSelect: (panel: 'input' | 'output', start: number, end: number, text: string) => void;
  mode: 'browse' | 'edit' | 'select';
  editingCitation: number | null;
  editingEvidenceIndex?: number | null;
}

const TextPanel: React.FC<TextPanelProps> = ({
  text,
  citations,
  panel,
  onTextSelect,
  mode,
  editingCitation,
  editingEvidenceIndex
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Get all spans that need highlighting
  const highlights = useMemo(() => {
    const colors = ['bg-yellow-200', 'bg-green-200', 'bg-blue-200', 'bg-pink-200', 'bg-purple-200'];
    const spans: Array<{ 
      start: number; 
      end: number; 
      color: string; 
      citationIndex: number;
      evidenceIndex?: number;
      isEditingEvidence?: boolean;
    }> = [];
    
    citations.forEach((citation, citationIndex) => {
      const color = colors[citationIndex % colors.length];
      
      if (panel === 'output') {
        spans.push({
          start: citation.statement_start_index_in_analysis,
          end: citation.statement_end_index_in_analysis,
          color,
          citationIndex
        });
      } else {
        citation.cited_evidence_snippets.forEach((snippet, evidenceIndex) => {
          if (snippet.start_index_in_input >= 0 && snippet.end_index_in_input >= 0) {
            const isEditingEvidence = editingCitation === citationIndex && editingEvidenceIndex === evidenceIndex;
            spans.push({
              start: snippet.start_index_in_input,
              end: snippet.end_index_in_input,
              color,
              citationIndex,
              evidenceIndex,
              isEditingEvidence
            });
          }
        });
      }
    });
    
    return spans.sort((a, b) => a.start - b.start);
  }, [citations, panel, editingCitation, editingEvidenceIndex]);

  // Render text with highlights
  const renderHighlightedText = () => {
    if (highlights.length === 0) {
      return <span className="whitespace-pre-wrap">{text}</span>;
    }

    const elements: React.ReactElement[] = [];
    let lastIndex = 0;

    highlights.forEach((highlight, index) => {
      // Add normal text before highlight
      if (lastIndex < highlight.start) {
        elements.push(
          <span key={`text-${index}`} className="whitespace-pre-wrap">
            {text.substring(lastIndex, highlight.start)}
          </span>
        );
      }

      // Add highlighted text
      const isEditing = editingCitation === highlight.citationIndex;
      const isEditingThisEvidence = highlight.isEditingEvidence;
      const titleText = panel === 'input' && typeof highlight.evidenceIndex === 'number' 
        ? `Citation #${highlight.citationIndex + 1} - Evidence #${highlight.evidenceIndex + 1}` 
        : `Citation #${highlight.citationIndex + 1}`;
      
      elements.push(
        <span
          key={`highlight-${index}`}
          className={`${highlight.color} ${isEditing ? 'ring-2 ring-blue-500' : ''} ${isEditingThisEvidence ? 'ring-4 ring-red-500' : ''} cursor-pointer hover:opacity-80 whitespace-pre-wrap`}
          title={titleText}
        >
          {text.substring(highlight.start, highlight.end)}
        </span>
      );

      lastIndex = highlight.end;
    });

    // Add final normal text
    if (lastIndex < text.length) {
      elements.push(
        <span key="text-last" className="whitespace-pre-wrap">
          {text.substring(lastIndex)}
        </span>
      );
    }

    return elements;
  };

  const handleMouseUp = () => {
    if (mode !== 'edit' && mode !== 'select') return;

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const selectedText = selection.toString();
    const range = selection.getRangeAt(0);

    // Get selected text position in original text
    const preSelectionRange = range.cloneRange();
    preSelectionRange.selectNodeContents(containerRef.current!);
    preSelectionRange.setEnd(range.startContainer, range.startOffset);
    const start = preSelectionRange.toString().length;
    const end = start + selectedText.length;

    onTextSelect(panel, start, end, selectedText);
    
    // Clear selection
    selection.removeAllRanges();
  };

  return (
    <div
      ref={containerRef}
      className="text-sm leading-relaxed select-text"
      onMouseUp={handleMouseUp}
      style={{ fontFamily: 'monospace' }}
    >
      {renderHighlightedText()}
    </div>
  );
};

export default TextPanel;