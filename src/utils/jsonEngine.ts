export type IndentOption = '2' | '4' | 'tab';
export type OutputFormat = 'formatted' | 'minified' | 'csv' | 'yaml' | 'typescript';

export interface JsonValidationError {
  message: string;
  explanation: string;
  line: number;
  column: number;
  offset: number;
  lineText: string;
}

export interface CsvPreviewData {
  headers: string[];
  rows: string[][];
}

export interface AutoFixResult {
  fixed: string;
  changes: string[];
  valid: boolean;
}

export interface ProcessResult {
  valid: boolean;
  isEmpty: boolean;
  error?: JsonValidationError;
  output: string;
  csvPreview?: CsvPreviewData;
  parsed?: unknown;
  inputBytes: number;
  outputBytes: number;
  lineCount: number;
  charCount: number;
  nodeCount: number;
  savingsPercent?: number;
}

export function getUtf8Bytes(str: string): number {
  if (!str) return 0;
  return new TextEncoder().encode(str).length;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function countJsonNodes(value: unknown, limit = 25000): number {
  let count = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const curr = stack.pop();
    count++;
    if (count >= limit) return count;
    if (Array.isArray(curr)) {
      for (let i = 0; i < curr.length; i++) {
        stack.push(curr[i]);
      }
    } else if (curr !== null && typeof curr === 'object') {
      const vals = Object.values(curr as Record<string, unknown>);
      for (let i = 0; i < vals.length; i++) {
        stack.push(vals[i]);
      }
    }
  }
  return count;
}

/**
 * Computes 1-indexed line & column from a 0-indexed offset.
 */
function offsetToLineCol(input: string, offset: number): { line: number; column: number; lineText: string } {
  const safeOffset = Math.max(0, Math.min(offset, input.length));
  let line = 1;
  let lastLineStart = 0;
  for (let i = 0; i < safeOffset; i++) {
    if (input.charCodeAt(i) === 10) {
      line++;
      lastLineStart = i + 1;
    }
  }
  let lineEnd = input.indexOf('\n', lastLineStart);
  if (lineEnd === -1) lineEnd = input.length;
  const lineText = input.slice(lastLineStart, lineEnd).replace(/\r$/, '');
  return {
    line,
    column: safeOffset - lastLineStart + 1,
    lineText,
  };
}

/**
 * Strict RFC 8259 scanner that provides exact line, column, and plain-English explanation.
 */
export function diagnoseJsonError(input: string): JsonValidationError {
  const len = input.length;
  let pos = 0;

  const makeErr = (offset: number, message: string, explanation: string): JsonValidationError => {
    const loc = offsetToLineCol(input, offset);
    return {
      message,
      explanation,
      line: loc.line,
      column: loc.column,
      offset,
      lineText: loc.lineText,
    };
  };

  const skipWhitespace = (): JsonValidationError | null => {
    while (pos < len) {
      const ch = input[pos];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        pos++;
      } else if (ch === '/' && input[pos + 1] === '/') {
        const loc = offsetToLineCol(input, pos);
        return makeErr(
          pos,
          `Unexpected comment on Line ${loc.line}`,
          `JavaScript-style "//" comment found on Line ${loc.line}, Column ${loc.column}. Standard RFC 8259 JSON does not support comments.`
        );
      } else if (ch === '/' && input[pos + 1] === '*') {
        const loc = offsetToLineCol(input, pos);
        return makeErr(
          pos,
          `Unexpected block comment on Line ${loc.line}`,
          `Block comment "/*" found on Line ${loc.line}, Column ${loc.column}. Standard RFC 8259 JSON does not allow comments.`
        );
      } else {
        break;
      }
    }
    return null;
  };

  const parseString = (isKey = false): JsonValidationError | null => {
    const startPos = pos;
    const quote = input[pos];
    if (quote === "'") {
      const loc = offsetToLineCol(input, pos);
      return makeErr(
        pos,
        `Single quotes used on Line ${loc.line}`,
        `Single-quoted ${isKey ? 'key' : 'string'} found on Line ${loc.line}, Column ${loc.column}. JSON strictly requires double quotes (").`
      );
    }
    pos++; // skip opening "
    while (pos < len) {
      const ch = input[pos];
      const code = ch.charCodeAt(0);
      if (ch === '"') {
        pos++;
        return null;
      }
      if (ch === '\\') {
        pos++;
        if (pos >= len) {
          const loc = offsetToLineCol(input, startPos);
          return makeErr(
            startPos,
            `Unterminated string escape on Line ${loc.line}`,
            `String opened on Line ${loc.line}, Column ${loc.column} ends unexpectedly after a backslash.`
          );
        }
        const esc = input[pos];
        if (!'"\\/bfnrtu'.includes(esc)) {
          const loc = offsetToLineCol(input, pos - 1);
          return makeErr(
            pos - 1,
            `Invalid escape sequence '\\${esc}' on Line ${loc.line}`,
            `Invalid escape sequence "\\${esc}" found on Line ${loc.line}, Column ${loc.column}. Valid JSON escapes are \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t, and \\uXXXX.`
          );
        }
        if (esc === 'u') {
          const hex = input.slice(pos + 1, pos + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            const loc = offsetToLineCol(input, pos - 1);
            return makeErr(
              pos - 1,
              `Invalid Unicode escape on Line ${loc.line}`,
              `Invalid \\uXXXX Unicode escape sequence on Line ${loc.line}, Column ${loc.column}. Expected 4 hexadecimal digits.`
            );
          }
          pos += 4;
        }
        pos++;
        continue;
      }
      if (code < 0x20) {
        const loc = offsetToLineCol(input, pos);
        const charDesc = ch === '\n' || ch === '\r' ? 'unescaped newline' : 'unescaped control character';
        return makeErr(
          pos,
          `Unescaped control character in string on Line ${loc.line}`,
          `Found ${charDesc} inside a string on Line ${loc.line}, Column ${loc.column}. Use \\n or \\t instead of literal line breaks or tabs.`
        );
      }
      pos++;
    }
    const loc = offsetToLineCol(input, startPos);
    return makeErr(
      startPos,
      `Unterminated string on Line ${loc.line}`,
      `String opened with '"' on Line ${loc.line}, Column ${loc.column} is missing its closing double quote.`
    );
  };

  const parseNumber = (): JsonValidationError | null => {
    const startPos = pos;
    if (input[pos] === '+') {
      const loc = offsetToLineCol(input, pos);
      return makeErr(
        pos,
        `Leading '+' sign in number on Line ${loc.line}`,
        `Unexpected '+' before number on Line ${loc.line}, Column ${loc.column}. JSON numbers do not allow a leading '+' sign.`
      );
    }
    if (input[pos] === '-') pos++;
    if (pos >= len || input[pos] < '0' || input[pos] > '9') {
      const loc = offsetToLineCol(input, startPos);
      return makeErr(
        startPos,
        `Invalid number format on Line ${loc.line}`,
        `Malformed number on Line ${loc.line}, Column ${loc.column}. Expected digits after '-'.`
      );
    }
    if (input[pos] === '0') {
      pos++;
      if (pos < len && input[pos] >= '0' && input[pos] <= '9') {
        const loc = offsetToLineCol(input, startPos);
        return makeErr(
          startPos,
          `Leading zero in number on Line ${loc.line}`,
          `Number on Line ${loc.line}, Column ${loc.column} starts with a leading zero (e.g., 012), which is invalid in JSON.`
        );
      }
    } else {
      while (pos < len && input[pos] >= '0' && input[pos] <= '9') pos++;
    }
    if (pos < len && input[pos] === '.') {
      pos++;
      if (pos >= len || input[pos] < '0' || input[pos] > '9') {
        const loc = offsetToLineCol(input, pos - 1);
        return makeErr(
          pos - 1,
          `Trailing decimal point on Line ${loc.line}`,
          `Decimal point on Line ${loc.line}, Column ${loc.column} must be followed by at least one digit.`
        );
      }
      while (pos < len && input[pos] >= '0' && input[pos] <= '9') pos++;
    }
    if (pos < len && (input[pos] === 'e' || input[pos] === 'E')) {
      pos++;
      if (pos < len && (input[pos] === '+' || input[pos] === '-')) pos++;
      if (pos >= len || input[pos] < '0' || input[pos] > '9') {
        const loc = offsetToLineCol(input, pos - 1);
        return makeErr(
          pos - 1,
          `Invalid exponent on Line ${loc.line}`,
          `Exponent in number on Line ${loc.line}, Column ${loc.column} is missing digits.`
        );
      }
      while (pos < len && input[pos] >= '0' && input[pos] <= '9') pos++;
    }
    return null;
  };

  const parseValue = (): JsonValidationError | null => {
    const wsErr = skipWhitespace();
    if (wsErr) return wsErr;

    if (pos >= len) {
      const loc = offsetToLineCol(input, pos);
      return makeErr(
        pos,
        `Unexpected end of JSON input on Line ${loc.line}`,
        `Reached the end of input on Line ${loc.line} while expecting a value.`
      );
    }

    const ch = input[pos];

    if (ch === '"' || ch === "'") {
      return parseString(false);
    }
    if (ch === '{') {
      return parseObject();
    }
    if (ch === '[') {
      return parseArray();
    }
    if (ch === '-' || ch === '+' || (ch >= '0' && ch <= '9')) {
      return parseNumber();
    }

    // Check keywords or invalid identifiers
    const wordMatch = /^[a-zA-Z_$][a-zA-Z0-9_$]*/.exec(input.slice(pos));
    if (wordMatch) {
      const word = wordMatch[0];
      if (word === 'true' || word === 'false' || word === 'null') {
        pos += word.length;
        return null;
      }
      const loc = offsetToLineCol(input, pos);
      if (word === 'True' || word === 'False' || word === 'None' || word === 'undefined' || word === 'NaN' || word === 'Infinity') {
        return makeErr(
          pos,
          `Invalid literal '${word}' on Line ${loc.line}`,
          `Found non-JSON literal '${word}' on Line ${loc.line}, Column ${loc.column}. JSON only accepts lowercase true, false, or null.`
        );
      }
      return makeErr(
        pos,
        `Unexpected token '${word}' on Line ${loc.line}`,
        `Unrecognized token '${word}' on Line ${loc.line}, Column ${loc.column}. If this is a string, wrap it in double quotes (").`
      );
    }

    const loc = offsetToLineCol(input, pos);
    return makeErr(
      pos,
      `Unexpected character '${ch}' on Line ${loc.line}`,
      `Unexpected character '${ch}' found on Line ${loc.line}, Column ${loc.column} where a JSON value was expected.`
    );
  };

  const parseObject = (): JsonValidationError | null => {
    const openPos = pos;
    const openLoc = offsetToLineCol(input, openPos);
    pos++; // skip {
    let wsErr = skipWhitespace();
    if (wsErr) return wsErr;

    if (pos < len && input[pos] === '}') {
      pos++;
      return null;
    }

    while (pos < len) {
      wsErr = skipWhitespace();
      if (wsErr) return wsErr;

      if (pos >= len) {
        return makeErr(
          pos,
          `Missing closing brace '}'`,
          `Reached end of input while object opened on Line ${openLoc.line}, Column ${openLoc.column} is still unclosed.`
        );
      }

      const ch = input[pos];
      if (ch === '}') {
        const loc = offsetToLineCol(input, pos);
        return makeErr(
          pos,
          `Trailing comma on Line ${loc.line}`,
          `Trailing comma found before '}' on Line ${loc.line}, Column ${loc.column}. Remove the comma after the previous property.`
        );
      }

      if (ch === '"' || ch === "'") {
        const keyErr = parseString(true);
        if (keyErr) return keyErr;
      } else {
        const keyMatch = /^[a-zA-Z_$][a-zA-Z0-9_$-]*/.exec(input.slice(pos));
        const loc = offsetToLineCol(input, pos);
        if (keyMatch) {
          return makeErr(
            pos,
            `Unquoted key '${keyMatch[0]}' on Line ${loc.line}`,
            `Unquoted object key '${keyMatch[0]}' found on Line ${loc.line}, Column ${loc.column}. Wrap property names in double quotes (").`
          );
        }
        return makeErr(
          pos,
          `Expected property name on Line ${loc.line}`,
          `Expected a double-quoted property name on Line ${loc.line}, Column ${loc.column}, found '${ch}'.`
        );
      }

      wsErr = skipWhitespace();
      if (wsErr) return wsErr;

      if (pos >= len || input[pos] !== ':') {
        const loc = offsetToLineCol(input, pos);
        return makeErr(
          pos,
          `Missing ':' after object key on Line ${loc.line}`,
          `Expected a colon ':' after the object key on Line ${loc.line}, Column ${loc.column}.`
        );
      }
      pos++; // skip :

      const valErr = parseValue();
      if (valErr) return valErr;

      wsErr = skipWhitespace();
      if (wsErr) return wsErr;

      if (pos >= len) {
        return makeErr(
          pos,
          `Missing closing brace '}'`,
          `Reached end of input while object opened on Line ${openLoc.line}, Column ${openLoc.column} is still unclosed.`
        );
      }

      if (input[pos] === ',') {
        const commaPos = pos;
        pos++;
        wsErr = skipWhitespace();
        if (wsErr) return wsErr;
        if (pos < len && input[pos] === '}') {
          const commaLoc = offsetToLineCol(input, commaPos);
          return makeErr(
            commaPos,
            `Trailing comma found on Line ${commaLoc.line}`,
            `Trailing comma found on Line ${commaLoc.line}, Column ${commaLoc.column} — remove the comma before '}'.`
          );
        }
        continue;
      }

      if (input[pos] === '}') {
        pos++;
        return null;
      }

      const loc = offsetToLineCol(input, pos);
      return makeErr(
        pos,
        `Missing comma or '}' on Line ${loc.line}`,
        `Expected ',' or '}' after property value on Line ${loc.line}, Column ${loc.column}, found '${input[pos]}'.`
      );
    }

    return makeErr(
      pos,
      `Missing closing brace '}'`,
      `Object opened on Line ${openLoc.line}, Column ${openLoc.column} was never closed with '}'.`
    );
  };

  const parseArray = (): JsonValidationError | null => {
    const openPos = pos;
    const openLoc = offsetToLineCol(input, openPos);
    pos++; // skip [
    let wsErr = skipWhitespace();
    if (wsErr) return wsErr;

    if (pos < len && input[pos] === ']') {
      pos++;
      return null;
    }

    while (pos < len) {
      wsErr = skipWhitespace();
      if (wsErr) return wsErr;

      if (pos >= len) {
        return makeErr(
          pos,
          `Missing closing bracket ']'`,
          `Reached end of input while array opened on Line ${openLoc.line}, Column ${openLoc.column} is still unclosed.`
        );
      }

      if (input[pos] === ']') {
        const loc = offsetToLineCol(input, pos);
        return makeErr(
          pos,
          `Trailing comma on Line ${loc.line}`,
          `Trailing comma found before ']' on Line ${loc.line}, Column ${loc.column}. Remove the extra comma.`
        );
      }

      const valErr = parseValue();
      if (valErr) return valErr;

      wsErr = skipWhitespace();
      if (wsErr) return wsErr;

      if (pos >= len) {
        return makeErr(
          pos,
          `Missing closing bracket ']'`,
          `Reached end of input while array opened on Line ${openLoc.line}, Column ${openLoc.column} is still unclosed.`
        );
      }

      if (input[pos] === ',') {
        const commaPos = pos;
        pos++;
        wsErr = skipWhitespace();
        if (wsErr) return wsErr;
        if (pos < len && input[pos] === ']') {
          const commaLoc = offsetToLineCol(input, commaPos);
          return makeErr(
            commaPos,
            `Trailing comma found on Line ${commaLoc.line}`,
            `Trailing comma found on Line ${commaLoc.line}, Column ${commaLoc.column} — remove the comma before ']'.`
          );
        }
        continue;
      }

      if (input[pos] === ']') {
        pos++;
        return null;
      }

      const loc = offsetToLineCol(input, pos);
      return makeErr(
        pos,
        `Missing comma or ']' on Line ${loc.line}`,
        `Expected ',' or ']' after array element on Line ${loc.line}, Column ${loc.column}, found '${input[pos]}'.`
      );
    }

    return makeErr(
      pos,
      `Missing closing bracket ']'`,
      `Array opened on Line ${openLoc.line}, Column ${openLoc.column} was never closed with ']'.`
    );
  };

  // Strip BOM check
  if (input.charCodeAt(0) === 0xfeff) {
    return makeErr(
      0,
      'UTF-8 BOM detected on Line 1',
      'Unexpected Byte Order Mark (BOM) at the start of the file. Remove invisible BOM character.'
    );
  }

  const rootErr = parseValue();
  if (rootErr) return rootErr;

  const tailWsErr = skipWhitespace();
  if (tailWsErr) return tailWsErr;

  if (pos < len) {
    const loc = offsetToLineCol(input, pos);
    return makeErr(
      pos,
      `Unexpected trailing content on Line ${loc.line}`,
      `Unexpected character '${input[pos]}' after root JSON value on Line ${loc.line}, Column ${loc.column}.`
    );
  }

  return makeErr(0, 'Invalid JSON syntax', 'Unable to parse JSON input.');
}

/**
 * 1-Click Auto-Fix Engine:
 * Repairs comments, smart quotes, single quotes, unquoted keys, trailing commas,
 * missing commas between lines, non-standard literals (True/False/None/undefined),
 * unescaped string newlines, and missing closing brackets/braces.
 */
export function autoFixJson(raw: string, indent: IndentOption = '2'): AutoFixResult {
  const changes = new Set<string>();
  let src = raw.replace(/^\uFEFF/, '');
  if (src !== raw) changes.add('Removed UTF-8 BOM');

  // Step 1: Character state-machine pass to normalize comments, quotes, unquoted keys, and literals
  let out = '';
  let i = 0;
  const len = src.length;

  const isIdentStart = (ch: string) => /[a-zA-Z_$]/.test(ch);
  const isIdentPart = (ch: string) => /[a-zA-Z0-9_$-]/.test(ch);

  while (i < len) {
    const ch = src[i];

    // Line comment
    if (ch === '/' && src[i + 1] === '/') {
      changes.add('Removed // line comments');
      i += 2;
      while (i < len && src[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && src[i + 1] === '*') {
      changes.add('Removed /* */ block comments');
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    // Double-quoted or smart double-quoted string
    if (ch === '"' || ch === '\u201C' || ch === '\u201D') {
      if (ch !== '"') changes.add('Normalized smart quotes');
      out += '"';
      i++;
      while (i < len) {
        const sc = src[i];
        if (sc === '\\') {
          out += sc;
          i++;
          if (i < len) {
            out += src[i];
            i++;
          }
          continue;
        }
        if (sc === '"' || sc === '\u201D') {
          if (sc !== '"') changes.add('Normalized smart quotes');
          out += '"';
          i++;
          break;
        }
        if (sc === '\n') {
          changes.add('Escaped raw newline inside string');
          out += '\\n';
          i++;
          continue;
        }
        if (sc === '\r') {
          i++;
          continue;
        }
        if (sc === '\t') {
          changes.add('Escaped raw tab inside string');
          out += '\\t';
          i++;
          continue;
        }
        out += sc;
        i++;
      }
      // If unclosed string at EOF, close it
      if (i >= len && !out.endsWith('"')) {
        changes.add('Closed unterminated string');
        out += '"';
      }
      continue;
    }

    // Single-quoted or smart single-quoted string -> convert to double quotes
    if (ch === "'" || ch === '\u2018' || ch === '\u2019') {
      changes.add('Converted single quotes to double quotes');
      out += '"';
      i++;
      while (i < len) {
        const sc = src[i];
        if (sc === '\\') {
          const next = src[i + 1];
          if (next === "'") {
            out += "'";
            i += 2;
            continue;
          }
          out += sc;
          i++;
          if (i < len) {
            out += src[i];
            i++;
          }
          continue;
        }
        if (sc === "'" || sc === '\u2019') {
          out += '"';
          i++;
          break;
        }
        if (sc === '"') {
          out += '\\"';
          i++;
          continue;
        }
        if (sc === '\n') {
          changes.add('Escaped raw newline inside string');
          out += '\\n';
          i++;
          continue;
        }
        if (sc === '\r') {
          i++;
          continue;
        }
        out += sc;
        i++;
      }
      if (i >= len && !out.endsWith('"')) {
        changes.add('Closed unterminated string');
        out += '"';
      }
      continue;
    }

    // Identifiers: either unquoted keys or literals
    if (isIdentStart(ch)) {
      let word = ch;
      let j = i + 1;
      while (j < len && isIdentPart(src[j])) {
        word += src[j];
        j++;
      }
      // Look ahead past whitespace for ':' -> unquoted object key
      let k = j;
      while (k < len && (src[k] === ' ' || src[k] === '\t' || src[k] === '\n' || src[k] === '\r')) k++;

      if (src[k] === ':') {
        changes.add('Added quotes around unquoted object keys');
        out += `"${word}"`;
        i = j;
        continue;
      }

      if (word === 'True') {
        changes.add('Normalized Python True/False/None literals');
        out += 'true';
      } else if (word === 'False') {
        changes.add('Normalized Python True/False/None literals');
        out += 'false';
      } else if (word === 'None' || word === 'undefined' || word === 'NaN' || word === 'Infinity') {
        changes.add('Replaced non-standard null/undefined/NaN literals');
        out += 'null';
      } else if (word === 'true' || word === 'false' || word === 'null') {
        out += word;
      } else {
        // Bare unquoted string value
        changes.add('Wrapped bare identifier value in double quotes');
        out += `"${word}"`;
      }
      i = j;
      continue;
    }

    // Leading '+' on numbers
    if (ch === '+' && i + 1 < len && /[0-9]/.test(src[i + 1])) {
      changes.add('Removed invalid leading + on number');
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  // Step 2: Token-level pass to remove trailing commas, insert missing commas, and balance brackets
  type TokType = 'brace_open' | 'brace_close' | 'bracket_open' | 'bracket_close' | 'colon' | 'comma' | 'value';
  interface Tok {
    type: TokType;
    text: string;
    hadNewlineBefore: boolean;
  }

  const tokens: Tok[] = [];
  let p = 0;
  let sawNewline = false;
  while (p < out.length) {
    const ch = out[p];
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      p++;
      continue;
    }
    if (ch === '\n') {
      sawNewline = true;
      p++;
      continue;
    }
    if (ch === '{') {
      tokens.push({ type: 'brace_open', text: '{', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === '}') {
      tokens.push({ type: 'brace_close', text: '}', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === '[') {
      tokens.push({ type: 'bracket_open', text: '[', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === ']') {
      tokens.push({ type: 'bracket_close', text: ']', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === ':') {
      tokens.push({ type: 'colon', text: ':', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === ',') {
      tokens.push({ type: 'comma', text: ',', hadNewlineBefore: sawNewline });
      sawNewline = false;
      p++;
    } else if (ch === '"') {
      let s = '"';
      p++;
      while (p < out.length) {
        const sc = out[p];
        s += sc;
        if (sc === '\\' && p + 1 < out.length) {
          p++;
          s += out[p];
        } else if (sc === '"') {
          p++;
          break;
        }
        p++;
      }
      tokens.push({ type: 'value', text: s, hadNewlineBefore: sawNewline });
      sawNewline = false;
    } else {
      let v = '';
      while (p < out.length && !' \t\r\n{}[],:"'.includes(out[p])) {
        v += out[p];
        p++;
      }
      if (v) {
        // Fix leading zeros like 012 -> 12 or trailing decimal 12. -> 12.0
        if (/^-?0\d+$/.test(v)) {
          changes.add('Removed invalid leading zeros in numbers');
          v = v.replace(/^(-?)0+(\d+)$/, '$1$2');
        }
        if (/^-?\d+\.$/.test(v)) {
          changes.add('Fixed trailing decimal point in numbers');
          v = `${v}0`;
        }
        tokens.push({ type: 'value', text: v, hadNewlineBefore: sawNewline });
        sawNewline = false;
      }
    }
  }

  // Filter trailing / duplicate commas, insert missing commas, and balance brackets
  const stack: Array<'brace' | 'bracket'> = [];
  const repaired: string[] = [];

  const isValueEnd = (t: TokType) => t === 'value' || t === 'brace_close' || t === 'bracket_close';
  const isValueStart = (t: TokType) => t === 'value' || t === 'brace_open' || t === 'bracket_open';

  let prevType: TokType | null = null;
  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    const next = tokens[idx + 1];

    // Skip duplicate or leading commas
    if (tok.type === 'comma') {
      if (prevType === null || prevType === 'comma' || prevType === 'brace_open' || prevType === 'bracket_open' || prevType === 'colon') {
        changes.add('Removed stray comma');
        continue;
      }
      if (next && (next.type === 'brace_close' || next.type === 'bracket_close')) {
        changes.add('Removed trailing commas');
        continue;
      }
      repaired.push(',');
      prevType = 'comma';
      continue;
    }

    // Insert missing comma between adjacent value/closing-bracket and next value/key
    if (prevType && isValueEnd(prevType) && isValueStart(tok.type)) {
      changes.add('Inserted missing commas');
      repaired.push(',');
    }

    if (tok.type === 'brace_open') {
      stack.push('brace');
      repaired.push('{');
      prevType = 'brace_open';
    } else if (tok.type === 'bracket_open') {
      stack.push('bracket');
      repaired.push('[');
      prevType = 'bracket_open';
    } else if (tok.type === 'brace_close') {
      if (stack.length > 0 && stack[stack.length - 1] === 'brace') {
        stack.pop();
        repaired.push('}');
        prevType = 'brace_close';
      } else if (stack.length > 0 && stack[stack.length - 1] === 'bracket') {
        // Mismatched closer: close the bracket instead
        changes.add('Fixed mismatched closing bracket');
        stack.pop();
        repaired.push(']');
        prevType = 'bracket_close';
      } else {
        changes.add('Removed extra closing brace');
      }
    } else if (tok.type === 'bracket_close') {
      if (stack.length > 0 && stack[stack.length - 1] === 'bracket') {
        stack.pop();
        repaired.push(']');
        prevType = 'bracket_close';
      } else if (stack.length > 0 && stack[stack.length - 1] === 'brace') {
        changes.add('Fixed mismatched closing brace');
        stack.pop();
        repaired.push('}');
        prevType = 'brace_close';
      } else {
        changes.add('Removed extra closing bracket');
      }
    } else {
      repaired.push(tok.text);
      prevType = tok.type;
    }
  }

  // Close any unclosed containers at EOF
  while (stack.length > 0) {
    const top = stack.pop();
    changes.add('Added missing closing brackets/braces');
    repaired.push(top === 'brace' ? '}' : ']');
  }

  const candidate = repaired.join(' ');
  try {
    const parsed = JSON.parse(candidate);
    const space = indent === 'tab' ? '\t' : Number(indent);
    return {
      fixed: JSON.stringify(parsed, null, space),
      changes: Array.from(changes),
      valid: true,
    };
  } catch {
    // Fallback if token assembly wasn't valid: return cleaned string
    return {
      fixed: candidate || out,
      changes: Array.from(changes),
      valid: false,
    };
  }
}

export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort((a, b) => a.localeCompare(b));
    for (const k of keys) {
      sorted[k] = sortKeysDeep((value as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return value;
}

/**
 * Flatten an object for CSV conversion.
 */
function flattenObject(obj: Record<string, unknown>, prefix = '', result: Record<string, string> = {}): Record<string, string> {
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (val === null || val === undefined) {
      result[path] = '';
    } else if (Array.isArray(val)) {
      const allPrimitives = val.every((v) => v === null || typeof v !== 'object');
      result[path] = allPrimitives ? val.map((v) => String(v ?? '')).join('; ') : JSON.stringify(val);
    } else if (typeof val === 'object') {
      flattenObject(val as Record<string, unknown>, path, result);
    } else {
      result[path] = String(val);
    }
  }
  return result;
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function jsonToCsv(data: unknown): { csv: string; preview: CsvPreviewData } {
  let headers: string[] = [];
  let rows: string[][] = [];

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return { csv: '', preview: { headers: [], rows: [] } };
    }
    const allObjects = data.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item));
    if (allObjects) {
      const headerSet = new Set<string>();
      const flattenedRows = data.map((item) => {
        const flat = flattenObject(item as Record<string, unknown>);
        Object.keys(flat).forEach((k) => headerSet.add(k));
        return flat;
      });
      headers = Array.from(headerSet);
      rows = flattenedRows.map((flat) => headers.map((h) => flat[h] ?? ''));
    } else if (data.every((item) => Array.isArray(item))) {
      const maxCols = Math.max(...data.map((r) => (r as unknown[]).length));
      headers = Array.from({ length: maxCols }, (_, idx) => `column_${idx + 1}`);
      rows = data.map((r) =>
        headers.map((_, idx) => {
          const cell = (r as unknown[])[idx];
          if (cell === null || cell === undefined) return '';
          return typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
        })
      );
    } else {
      headers = ['index', 'value'];
      rows = data.map((item, idx) => [
        String(idx),
        item === null || item === undefined ? '' : typeof item === 'object' ? JSON.stringify(item) : String(item),
      ]);
    }
  } else if (data !== null && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    // Check if there is a single top-level array of objects wrapper (common API response pattern like { users: [...] })
    const arrayEntries = Object.entries(obj).filter(
      ([, v]) => Array.isArray(v) && v.length > 0 && v.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x))
    );
    if (Object.keys(obj).length <= 3 && arrayEntries.length === 1) {
      return jsonToCsv(arrayEntries[0][1]);
    }
    const flat = flattenObject(obj);
    headers = Object.keys(flat);
    rows = [headers.map((h) => flat[h] ?? '')];
  } else {
    headers = ['value'];
    rows = [[data === null || data === undefined ? '' : String(data)]];
  }

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  return {
    csv: csvLines.join('\n'),
    preview: { headers, rows },
  };
}

function formatYamlScalar(val: unknown, indentLevel: number): string {
  if (val === null) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  const str = String(val);
  if (str === '') return '""';
  if (str.includes('\n')) {
    const pad = '  '.repeat(indentLevel + 1);
    const lines = str.split('\n').map((line) => `${pad}${line}`);
    return `|\n${lines.join('\n')}`;
  }
  const needsQuotes =
    /^[\s\-?:,\[\]{}#&*!|>'"%@`]/.test(str) ||
    /[:#]/.test(str) ||
    /\s$/.test(str) ||
    /^(true|false|null|yes|no|on|off|~)$/i.test(str) ||
    /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(str);
  if (needsQuotes) {
    return JSON.stringify(str);
  }
  return str;
}

export function jsonToYaml(data: unknown, indentLevel = 0): string {
  const pad = '  '.repeat(indentLevel);

  if (data === null || typeof data !== 'object') {
    return formatYamlScalar(data, indentLevel);
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return '[]';
    return data
      .map((item) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          const entries = Object.entries(item as Record<string, unknown>);
          if (entries.length === 0) return `${pad}- {}`;
          const [firstKey, firstVal] = entries[0];
          const safeFirstKey = /^[a-zA-Z0-9_-]+$/.test(firstKey) ? firstKey : JSON.stringify(firstKey);
          const firstIsNested = firstVal !== null && typeof firstVal === 'object' && (Array.isArray(firstVal) ? firstVal.length > 0 : Object.keys(firstVal).length > 0);
          const firstLine = firstIsNested
            ? `${pad}- ${safeFirstKey}:\n${jsonToYaml(firstVal, indentLevel + 2)}`
            : `${pad}- ${safeFirstKey}: ${formatYamlScalar(firstVal, indentLevel + 1)}`;
          const rest = entries.slice(1).map(([k, v]) => {
            const safeK = /^[a-zA-Z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
            const isNested = v !== null && typeof v === 'object' && (Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0);
            if (isNested) {
              return `${pad}  ${safeK}:\n${jsonToYaml(v, indentLevel + 2)}`;
            }
            return `${pad}  ${safeK}: ${formatYamlScalar(v, indentLevel + 1)}`;
          });
          return [firstLine, ...rest].join('\n');
        }
        if (Array.isArray(item)) {
          if (item.length === 0) return `${pad}- []`;
          return `${pad}-\n${jsonToYaml(item, indentLevel + 1)}`;
        }
        return `${pad}- ${formatYamlScalar(item, indentLevel)}`;
      })
      .join('\n');
  }

  const entries = Object.entries(data as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([key, val]) => {
      const safeKey = /^[a-zA-Z0-9_-]+$/.test(key) ? key : JSON.stringify(key);
      const isNested = val !== null && typeof val === 'object' && (Array.isArray(val) ? val.length > 0 : Object.keys(val).length > 0);
      if (isNested) {
        return `${pad}${safeKey}:\n${jsonToYaml(val, indentLevel + 1)}`;
      }
      return `${pad}${safeKey}: ${formatYamlScalar(val, indentLevel)}`;
    })
    .join('\n');
}

function toPascalCase(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (!cleaned) return 'Item';
  return /^[0-9]/.test(cleaned) ? `Type${cleaned}` : cleaned;
}

export function jsonToTypeScript(data: unknown, rootName = 'RootObject'): string {
  const interfaces = new Map<string, string>();
  const usedNames = new Set<string>();

  const uniqueInterfaceName = (desired: string): string => {
    const base = toPascalCase(desired);
    if (!usedNames.has(base)) {
      usedNames.add(base);
      return base;
    }
    let idx = 2;
    while (usedNames.has(`${base}${idx}`)) idx++;
    const next = `${base}${idx}`;
    usedNames.add(next);
    return next;
  };

  const inferType = (val: unknown, hintName: string): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'unknown';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';

    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      const allObjects = val.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item));
      if (allObjects) {
        const singularHint = hintName.endsWith('s') && hintName.length > 2 ? hintName.slice(0, -1) : `${hintName}Item`;
        const ifaceName = buildObjectInterface(val as Record<string, unknown>[], singularHint);
        return `${ifaceName}[]`;
      }
      const elemTypes = Array.from(new Set(val.map((item) => inferType(item, `${hintName}Item`))));
      if (elemTypes.length === 1) return `${elemTypes[0]}[]`;
      return `(${elemTypes.join(' | ')})[]`;
    }

    if (typeof val === 'object') {
      return buildObjectInterface([val as Record<string, unknown>], hintName);
    }

    return 'unknown';
  };

  const buildObjectInterface = (objects: Record<string, unknown>[], hintName: string): string => {
    const ifaceName = uniqueInterfaceName(hintName);
    const keySet = new Set<string>();
    for (const obj of objects) {
      Object.keys(obj).forEach((k) => keySet.add(k));
    }
    const keys = Array.from(keySet);
    if (keys.length === 0) {
      interfaces.set(ifaceName, `export interface ${ifaceName} {\n  [key: string]: unknown;\n}`);
      return ifaceName;
    }

    const lines: string[] = [];
    for (const key of keys) {
      let presentCount = 0;
      const types = new Set<string>();
      for (const obj of objects) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          presentCount++;
          types.add(inferType(obj[key], key));
        }
      }
      const optional = presentCount < objects.length ? '?' : '';
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
      const typeExpr = Array.from(types).join(' | ') || 'unknown';
      lines.push(`  ${safeKey}${optional}: ${typeExpr};`);
    }

    interfaces.set(ifaceName, `export interface ${ifaceName} {\n${lines.join('\n')}\n}`);
    return ifaceName;
  };

  if (Array.isArray(data)) {
    const rootType = inferType(data, 'Item');
    const blocks = Array.from(interfaces.values()).reverse();
    return [...blocks, `export type ${rootName} = ${rootType};`].join('\n\n');
  }

  if (data !== null && typeof data === 'object') {
    inferType(data, rootName);
    const blocks = Array.from(interfaces.values()).reverse();
    return blocks.join('\n\n');
  }

  return `export type ${rootName} = ${inferType(data, rootName)};`;
}

export function processJsonInput(
  raw: string,
  options: {
    format: OutputFormat;
    indent: IndentOption;
    sortKeys: boolean;
  }
): ProcessResult {
  const inputBytes = getUtf8Bytes(raw);
  const charCount = raw.length;
  const lineCount = raw ? raw.split(/\r\n|\r|\n/).length : 0;

  if (!raw.trim()) {
    return {
      valid: true,
      isEmpty: true,
      output: '',
      inputBytes: 0,
      outputBytes: 0,
      lineCount: 0,
      charCount: 0,
      nodeCount: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const err = diagnoseJsonError(raw);
    return {
      valid: false,
      isEmpty: false,
      error: err,
      output: '',
      inputBytes,
      outputBytes: 0,
      lineCount,
      charCount,
      nodeCount: 0,
    };
  }

  const transformed = options.sortKeys ? sortKeysDeep(parsed) : parsed;
  const nodeCount = countJsonNodes(transformed);

  let output = '';
  let csvPreview: CsvPreviewData | undefined;

  if (options.format === 'formatted') {
    const space = options.indent === 'tab' ? '\t' : Number(options.indent);
    output = JSON.stringify(transformed, null, space);
  } else if (options.format === 'minified') {
    output = JSON.stringify(transformed);
  } else if (options.format === 'csv') {
    const res = jsonToCsv(transformed);
    output = res.csv;
    csvPreview = res.preview;
  } else if (options.format === 'yaml') {
    output = jsonToYaml(transformed);
  } else if (options.format === 'typescript') {
    output = jsonToTypeScript(transformed);
  }

  const outputBytes = getUtf8Bytes(output);
  const savingsPercent =
    inputBytes > 0 && options.format === 'minified'
      ? Math.max(0, Math.round(((inputBytes - outputBytes) / inputBytes) * 100))
      : undefined;

  return {
    valid: true,
    isEmpty: false,
    output,
    csvPreview,
    parsed: transformed,
    inputBytes,
    outputBytes,
    lineCount,
    charCount,
    nodeCount,
    savingsPercent,
  };
}
