import React, { useRef, useMemo, useEffect } from 'react';
import { Citation, InputPositionMap } from '../types';

interface TextPanelProps {
  text: string;
  citations: Citation[];
  panel: 'input' | 'output';
  onTextSelect: (panel: 'input' | 'output', start: number, end: number, text: string) => void;
  mode: 'browse' | 'edit' | 'select';
  editingCitation: number | null;
  editingEvidenceIndex?: number | null;
  onCitationClick?: (citationIndex: number) => void;
  scrollToPosition?: number;
  positionMap?: InputPositionMap;
}

// Helper function to convert relative indices (within a JSONPath field) to display indices
const convertRelativeToDisplayIndices = (
  pathInInput: string | null | undefined,
  relativeStart: number,
  relativeEnd: number,
  positionMap: InputPositionMap | undefined
): { displayStart: number; displayEnd: number } | null => {
  if (!pathInInput || !positionMap || positionMap.entries.length === 0) {
    // No path or no position map - assume indices are already display indices
    return { displayStart: relativeStart, displayEnd: relativeEnd };
  }

  // Find the entry matching this JSONPath
  const entry = positionMap.entries.find(e => e.jsonPath === pathInInput);
  if (!entry) {
    // Path not found in map - can't convert
    return null;
  }

  // Convert relative indices to display indices
  const displayStart = entry.fieldStartInDisplay + relativeStart;
  const displayEnd = entry.fieldStartInDisplay + relativeEnd;

  return { displayStart, displayEnd };
};

const TextPanel: React.FC<TextPanelProps> = ({
  text,
  citations,
  panel,
  onTextSelect,
  mode,
  editingCitation,
  editingEvidenceIndex,
  onCitationClick,
  scrollToPosition,
  positionMap
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle scrolling to position when requested
  useEffect(() => {
    if (panel === 'input' && typeof scrollToPosition === 'number' && containerRef.current) {
      // Find the character position in the rendered text
      const container = containerRef.current;
      
      // Walk through all text nodes to find the target position
      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_TEXT,
        null
      );
      
      let node;
      let currentPos = 0;
      let targetElement: Element | null = null;
      
      while ((node = walker.nextNode())) {
        const textContent = node.textContent || '';
        if (currentPos + textContent.length >= scrollToPosition) {
          // Found the node containing our target position
          targetElement = node.parentElement;
          break;
        }
        currentPos += textContent.length;
      }
      
      if (targetElement) {
        // Scroll the target element into view
        targetElement.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest'
        });
      }
    }
  }, [panel, scrollToPosition]);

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

            // Convert relative indices to display indices if path_in_input is present
            const displayIndices = convertRelativeToDisplayIndices(
              snippet.path_in_input,
              snippet.start_index_in_input,
              snippet.end_index_in_input,
              positionMap
            );

            if (displayIndices) {
              spans.push({
                start: displayIndices.displayStart,
                end: displayIndices.displayEnd,
                color,
                citationIndex,
                evidenceIndex,
                isEditingEvidence
              });
            }
          }
        });
      }
    });

    return spans.sort((a, b) => a.start - b.start);
  }, [citations, panel, editingCitation, editingEvidenceIndex, positionMap]);

  // Create segments with overlapping highlights
  const createSegments = () => {
    if (highlights.length === 0) {
      return [{ start: 0, end: text.length, highlights: [] }];
    }

    // Get all unique positions where highlights start or end
    const positions = new Set<number>([0, text.length]);
    highlights.forEach(highlight => {
      positions.add(highlight.start);
      positions.add(highlight.end);
    });
    
    const sortedPositions = Array.from(positions).sort((a, b) => a - b);
    
    // Create segments between positions
    const segments = [];
    for (let i = 0; i < sortedPositions.length - 1; i++) {
      const start = sortedPositions[i];
      const end = sortedPositions[i + 1];
      
      // Find all highlights that contain this segment
      const segmentHighlights = highlights.filter(highlight => 
        highlight.start <= start && highlight.end >= end
      );
      
      segments.push({ start, end, highlights: segmentHighlights });
    }
    
    return segments;
  };

  // Mix colors for overlapping highlights
  const mixColors = (segmentHighlights: Array<{ 
    start: number; 
    end: number; 
    color: string; 
    citationIndex: number;
    evidenceIndex?: number;
    isEditingEvidence?: boolean;
  }>) => {
    if (segmentHighlights.length === 0) return '';
    
    // Color mapping from CSS class to hex color
    const colorToHex: Record<string, string> = {
      'bg-yellow-200': '#fef3c7',
      'bg-green-200': '#bbf7d0', 
      'bg-blue-200': '#bfdbfe',
      'bg-pink-200': '#fbcfe8',
      'bg-purple-200': '#e9d5ff'
    };
    
    if (segmentHighlights.length === 1) {
      return colorToHex[segmentHighlights[0].color] || '#e5e7eb';
    }
    
    // Color mixing logic - blend multiple background colors
    const hexColors = segmentHighlights.map((h: { color: string }) => colorToHex[h.color] || '#e5e7eb');
    
    // Simple color mixing - average the RGB values
    const avgColor = hexColors.reduce((acc: { r: number; g: number; b: number }, color: string) => {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      return {
        r: acc.r + r,
        g: acc.g + g,
        b: acc.b + b
      };
    }, { r: 0, g: 0, b: 0 });
    
    const count = hexColors.length;
    const mixedR = Math.round(avgColor.r / count);
    const mixedG = Math.round(avgColor.g / count);
    const mixedB = Math.round(avgColor.b / count);
    
    return `rgb(${mixedR}, ${mixedG}, ${mixedB})`;
  };

  // Render text with highlights
  const renderHighlightedText = () => {
    const segments = createSegments();
    
    return segments.map((segment, index) => {
      const segmentText = text.substring(segment.start, segment.end);
      
      if (segment.highlights.length === 0) {
        return (
          <span key={`segment-${index}`} className="whitespace-pre-wrap">
            {segmentText}
          </span>
        );
      }
      
      // Check for editing states
      const isEditing = segment.highlights.some((h: { citationIndex: number }) => editingCitation === h.citationIndex);
      const isEditingEvidence = segment.highlights.some((h: { isEditingEvidence?: boolean }) => h.isEditingEvidence);
      
      // Create title text with all citations
      const titleParts = segment.highlights.map((h: { citationIndex: number; evidenceIndex?: number }) => 
        panel === 'input' && typeof h.evidenceIndex === 'number' 
          ? `Citation #${h.citationIndex + 1} - Evidence #${h.evidenceIndex + 1}` 
          : `Citation #${h.citationIndex + 1}`
      );
      const titleText = titleParts.join(', ');
      
      const backgroundColor = mixColors(segment.highlights);
      
      const handleClick = () => {
        if (panel === 'output' && onCitationClick && segment.highlights.length > 0) {
          // Click on output text - trigger navigation to source
          const citationIndex = segment.highlights[0].citationIndex;
          onCitationClick(citationIndex);
        }
      };

      return (
        <span
          key={`segment-${index}`}
          className={`${isEditing ? 'ring-2 ring-blue-500' : ''} ${isEditingEvidence ? 'ring-4 ring-red-500' : ''} cursor-pointer hover:opacity-80 whitespace-pre-wrap`}
          style={{ backgroundColor }}
          title={titleText}
          onClick={handleClick}
        >
          {segmentText}
        </span>
      );
    });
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