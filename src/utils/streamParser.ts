export const TURN_STATE_DELIMITER = '---STATE_JSON---';

export function resolveAiThinkingDepth(
  requestedDepth: unknown,
  fallback: 'high' | 'medium' | 'low' = 'medium',
): 'high' | 'medium' | 'low' {
  if (requestedDepth === 'fast') return 'low';
  if (requestedDepth === 'balanced') return 'medium';
  if (requestedDepth === 'deep') return 'high';
  return fallback;
}

/**
 * Strips `<think>...</think>` reasoning blocks emitted by reasoning models
 * (such as DeepSeek R1 or Qwen 3). When `suppressUnclosed` is true (streaming),
 * any incomplete trailing `<think>...` section is also held back so internal reasoning
 * never leaks into the visible story prose.
 */
export function stripThinkingBlocks(raw: string, suppressUnclosed = false): string {
  if (!raw) return '';
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (suppressUnclosed) {
    const openIdx = cleaned.search(/<think>/i);
    if (openIdx !== -1) {
      cleaned = cleaned.slice(0, openIdx);
    } else {
      const thinkTag = '<think>';
      const maxCheck = Math.min(cleaned.length, thinkTag.length - 1);
      for (let len = maxCheck; len >= 1; len -= 1) {
        if (cleaned.toLowerCase().endsWith(thinkTag.slice(0, len))) {
          cleaned = cleaned.slice(0, cleaned.length - len);
          break;
        }
      }
    }
  }
  return cleaned.trimStart();
}

/**
 * Attempts lightweight structural repair on a truncated or trailing-comma JSON object string
 * (common when free/community AI streams hit output limits inside ---STATE_JSON---).
 */
export function repairTruncatedJsonObject(raw: string): string | null {
  const start = raw.indexOf('{');
  if (start === -1) return null;
  let candidate = raw.slice(start).trim();
  if (!candidate) return null;

  // Strip trailing incomplete code fence if present
  candidate = candidate.replace(/\s*```[\s\S]*$/i, '').trim();

  const stack: Array<'{' | '['> = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < candidate.length; i += 1) {
    const ch = candidate[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      stack.push(ch);
    } else if (ch === '}') {
      if (stack[stack.length - 1] === '{') stack.pop();
    } else if (ch === ']') {
      if (stack[stack.length - 1] === '[') stack.pop();
    }
  }

  // Remove dangling trailing escape before closing an open string
  if (inString) {
    if (escaped) {
      candidate = candidate.slice(0, -1);
    }
    candidate += '"';
  }

  // If truncated right after a colon (e.g. `"xpDelta":`), supply `null`
  if (/:\s*$/.test(candidate)) {
    candidate += 'null';
  }

  // Remove dangling property key without colon at the tail (`,"foo"`) inside an object
  candidate = candidate.replace(/,\s*"[^"]*"\s*$/, '');

  // Strip trailing commas before closing containers
  candidate = candidate.replace(/,\s*$/, '');

  // Close remaining open containers in LIFO order
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    candidate += stack[i] === '{' ? '}' : ']';
  }

  // Also clean up any trailing commas right before `}` or `]` inside existing body
  candidate = candidate.replace(/,\s*([}\]])/g, '$1');

  return candidate;
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  if (!raw) return null;
  const trimmed = stripThinkingBlocks(raw)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParseObject = (text: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParseObject(trimmed);
  if (direct) return direct;

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const sliced = trimmed.slice(start, end + 1);
    const parsedSlice = tryParseObject(sliced);
    if (parsedSlice) return parsedSlice;

    // Clean trailing commas (e.g. `{"a": 1,}`)
    const cleanedSlice = sliced.replace(/,\s*([}\]])/g, '$1');
    const parsedCleaned = tryParseObject(cleanedSlice);
    if (parsedCleaned) return parsedCleaned;
  }

  // Repair truncated JSON object
  const repaired = repairTruncatedJsonObject(trimmed);
  if (repaired) {
    const parsedRepaired = tryParseObject(repaired);
    if (parsedRepaired) return parsedRepaired;
  }

  return null;
}

/**
 * Extracts partial string value of `"narration": "..."` if the model accidentally
 * started streaming raw JSON instead of the delimited narration-first format.
 */
function extractPartialJsonNarration(raw: string): string {
  const keyMatch = raw.match(/"narration"\s*:\s*"/);
  if (!keyMatch || keyMatch.index === undefined) return '';
  let i = keyMatch.index + keyMatch[0].length;
  let out = '';
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\\') {
      if (i + 1 >= raw.length) break; // incomplete escape sequence
      const next = raw[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === '"' || next === '\\' || next === '/') out += next;
      else if (next === 'u') {
        if (i + 5 < raw.length) {
          const hex = raw.slice(i + 2, i + 6);
          const code = Number.parseInt(hex, 16);
          if (!Number.isNaN(code)) out += String.fromCharCode(code);
          i += 4;
        } else {
          break;
        }
      } else {
        out += next;
      }
      i += 2;
      continue;
    }
    if (ch === '"') {
      break;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Safely computes the incremental visible narration from raw accumulated stream text,
 * holding back trailing partial delimiter prefixes (like `\n---STA`) so raw delimiter
 * tokens or trailing JSON metadata never flash in the UI.
 */
export function extractStreamableNarration(accumulatedRaw: string): {
  visibleNarration: string;
  delimiterDetected: boolean;
} {
  if (!accumulatedRaw) {
    return { visibleNarration: '', delimiterDetected: false };
  }

  const sanitizedRaw = stripThinkingBlocks(accumulatedRaw, true);
  if (!sanitizedRaw) {
    return { visibleNarration: '', delimiterDetected: false };
  }

  const trimmedStart = sanitizedRaw.trimStart();
  if (trimmedStart.startsWith('{') || trimmedStart.startsWith('```')) {
    return {
      visibleNarration: extractPartialJsonNarration(sanitizedRaw),
      delimiterDetected: false,
    };
  }

  const delimiterIdx = sanitizedRaw.indexOf(TURN_STATE_DELIMITER);
  if (delimiterIdx !== -1) {
    return {
      visibleNarration: sanitizedRaw.slice(0, delimiterIdx).trimEnd(),
      delimiterDetected: true,
    };
  }

  // Hold back trailing partial prefixes of "\n---STATE_JSON---" or "---STATE_JSON---"
  const candidates = [`\n${TURN_STATE_DELIMITER}`, `\r\n${TURN_STATE_DELIMITER}`, TURN_STATE_DELIMITER];
  let holdBackChars = 0;

  for (const token of candidates) {
    const maxCheck = Math.min(sanitizedRaw.length, token.length - 1);
    for (let len = maxCheck; len >= 1; len -= 1) {
      if (sanitizedRaw.endsWith(token.slice(0, len))) {
        holdBackChars = Math.max(holdBackChars, len);
        break;
      }
    }
  }

  const safeEnd = sanitizedRaw.length - holdBackChars;
  return {
    visibleNarration: safeEnd > 0 ? sanitizedRaw.slice(0, safeEnd) : '',
    delimiterDetected: false,
  };
}

/**
 * Parses either delimited turn output (`<Thai narration>\n---STATE_JSON---\n{...}`)
 * or pure JSON turn output (`{ "narration": "...", ... }`).
 */
export function parseDelimitedTurnOutput(raw: string): Record<string, unknown> | null {
  const withoutThink = stripThinkingBlocks(raw);
  if (!withoutThink || !withoutThink.trim()) return null;

  const delimiterMatch = withoutThink.match(/---\s*STATE_JSON\s*---/i);
  if (delimiterMatch && delimiterMatch.index !== undefined) {
    const prosePart = withoutThink.slice(0, delimiterMatch.index).trim();
    const metaPart = withoutThink
      .slice(delimiterMatch.index + delimiterMatch[0].length)
      .trim();
    const meta = extractJsonObject(metaPart) || {};
    const narration =
      prosePart || (typeof meta.narration === 'string' ? meta.narration.trim() : '');
    if (!narration) return null;
    return {
      ...meta,
      narration,
    };
  }

  const jsonParsed = extractJsonObject(withoutThink);
  if (jsonParsed && typeof jsonParsed.narration === 'string' && jsonParsed.narration.trim()) {
    return jsonParsed;
  }

  // Graceful fallback if the stream finished pure Thai prose without delimiter/JSON
  const cleaned = withoutThink.trim();
  if (
    cleaned.length >= 20 &&
    !/^\s*[{[<]/.test(cleaned) &&
    !/^\s*```/i.test(cleaned)
  ) {
    return {
      narration: cleaned,
    };
  }

  return null;
}
