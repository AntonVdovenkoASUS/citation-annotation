/**
 * JSONPath utilities for parsing and formatting JSONPath keys.
 *
 * This implements a TypeScript version of the SourceLocator architecture
 * for handling JSONPath keys in structured input data.
 *
 * Key Principle: Parse JSONPath keys ONCE at input time, store the metadata,
 * and use it throughout processing.
 */

export type IndexType = 'direct' | 'single' | 'wildcard' | 'list';

/**
 * Represents a parsed JSONPath key with its components.
 */
export interface SourceLocator {
  basePath: string;      // e.g., "$.admissionNote"
  indexType: IndexType;  // "direct", "single", "wildcard", or "list"
  indices: number[];     // e.g., [0, 1, 8, 20] for list type
  originalKey: string;   // Original key for reference
}

// Regex to match JSONPath keys: $.fieldName or $.fieldName[...]
const JSONPATH_KEY_PATTERN = /^\$\.(\w+)(?:\[([^\]]*)\])?$/;

/**
 * Parse a key and return a SourceLocator, or null for regular text keys.
 */
export function parseSourceLocator(key: string): SourceLocator | null {
  if (!key.startsWith('$.')) {
    return null; // Regular text key, not a JSONPath
  }

  const match = key.match(JSONPATH_KEY_PATTERN);
  if (!match) {
    // Invalid JSONPath format, treat as regular key
    console.warn(`Invalid JSONPath key format: ${key}`);
    return null;
  }

  const fieldName = match[1];
  const bracketContent = match[2];
  const basePath = `$.${fieldName}`;

  if (bracketContent === undefined) {
    // No brackets: direct access (e.g., $.summary)
    return {
      basePath,
      indexType: 'direct',
      indices: [],
      originalKey: key
    };
  }

  if (bracketContent === '*') {
    // Wildcard: $.field[*]
    return {
      basePath,
      indexType: 'wildcard',
      indices: [],
      originalKey: key
    };
  }

  // Check if it's a single index or list of indices
  const indexParts = bracketContent.split(',').map(s => s.trim());
  const parsedIndices: number[] = [];

  for (const part of indexParts) {
    const parsed = parseInt(part, 10);
    if (isNaN(parsed)) {
      console.warn(`Invalid index in JSONPath key: ${key}`);
      return null;
    }
    parsedIndices.push(parsed);
  }

  if (parsedIndices.length === 1) {
    // Single index: $.field[0]
    return {
      basePath,
      indexType: 'single',
      indices: parsedIndices,
      originalKey: key
    };
  }

  // List of indices: $.field[0,1,8,20]
  return {
    basePath,
    indexType: 'list',
    indices: parsedIndices,
    originalKey: key
  };
}

/**
 * Maps internal array position to output index based on the index type.
 */
export function getOutputIndex(locator: SourceLocator, position: number): number | null {
  switch (locator.indexType) {
    case 'direct':
      // For direct type, position is the index (when value is a list)
      return position;
    case 'single':
      // Single index: position must be 0, return the stored index
      if (position !== 0) {
        console.warn(`Position ${position} out of range for single index`);
        return null;
      }
      return locator.indices[0];
    case 'wildcard':
      // Wildcard: position equals index
      return position;
    case 'list':
      // List: map position to corresponding index
      if (position < 0 || position >= locator.indices.length) {
        console.warn(`Position ${position} out of range for index list`);
        return null;
      }
      return locator.indices[position];
    default:
      return null;
  }
}

/**
 * Check if a key contains special characters requiring bracket notation.
 */
function needsBracketNotation(key: string): boolean {
  // Needs brackets if contains anything other than word characters
  return !/^\w+$/.test(key);
}

/**
 * Format a single key for JSONPath (either .key or ["key"]).
 */
function formatJsonPathKey(key: string): string {
  if (needsBracketNotation(key)) {
    return `["${key}"]`;
  }
  return `.${key}`;
}

/**
 * Generate clean output JSONPath from a SourceLocator.
 *
 * @param locator - The parsed SourceLocator (null for regular text keys)
 * @param originalKey - The original key (used when locator is null)
 * @param position - Position in the source array
 * @param subPath - Path within item, e.g., ".details.value" or "details.value"
 * @param valueIsList - True if direct-type key had list value
 */
export function formatOutputPath(
  locator: SourceLocator | null,
  originalKey: string,
  position: number,
  subPath: string,
  valueIsList: boolean = false
): string {
  // Normalize subPath - remove leading dot if present
  const normalizedSubPath = subPath.startsWith('.') ? subPath.slice(1) : subPath;

  if (locator === null) {
    // Regular text key - build full JSONPath from original_key + sub_path
    let path = '$' + formatJsonPathKey(originalKey);

    if (normalizedSubPath) {
      // Add sub path components
      const parts = normalizedSubPath.split('.');
      for (const part of parts) {
        // Check if part contains array accessor
        const arrayMatch = part.match(/^(\w+)\[(\d+)\]$/);
        if (arrayMatch) {
          path += formatJsonPathKey(arrayMatch[1]) + `[${arrayMatch[2]}]`;
        } else {
          path += formatJsonPathKey(part);
        }
      }
    }

    return path;
  }

  // JSONPath key with locator
  let path = locator.basePath;

  switch (locator.indexType) {
    case 'direct':
      // For direct type, add index only if value is a list
      if (valueIsList) {
        path += `[${position}]`;
      }
      break;
    case 'single':
      // Single index: use the stored index
      path += `[${locator.indices[0]}]`;
      break;
    case 'wildcard':
      // Wildcard: position equals index
      path += `[${position}]`;
      break;
    case 'list':
      // List: map position to corresponding index
      const outputIndex = getOutputIndex(locator, position);
      if (outputIndex !== null) {
        path += `[${outputIndex}]`;
      }
      break;
  }

  // Add sub path
  if (normalizedSubPath) {
    path += '.' + normalizedSubPath;
  }

  return path;
}
