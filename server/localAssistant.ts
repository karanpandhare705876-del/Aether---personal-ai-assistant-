import type { WebSearchResult } from "./webSearch.ts";

// Safe recursive-descent arithmetic evaluator (no eval / Function)
function evaluateMathExpression(expr: string): number | null {
  const cleaned = expr
    .toLowerCase()
    .replace(/\bpi\b/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E))
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");

  if (!/^[0-9+\-*/().^%,a-z]+$/.test(cleaned)) return null;

  let pos = 0;

  function peek(): string {
    return cleaned[pos] ?? "";
  }
  function consume(): string {
    return cleaned[pos++] ?? "";
  }

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      val = op === "+" ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePower();
      if (op === "*") val *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        val /= right;
      } else {
        val %= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === "^") {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === "(") {
      consume();
      const val = parseExpression();
      if (consume() !== ")") throw new Error("Mismatched parentheses");
      return val;
    }

    if (/[a-z]/.test(peek())) {
      let fn = "";
      while (/[a-z]/.test(peek())) fn += consume();
      if (consume() !== "(") throw new Error("Expected '(' after function");
      const arg = parseExpression();
      if (consume() !== ")") throw new Error("Expected ')'");
      const map: Record<string, (n: number) => number> = {
        sqrt: Math.sqrt,
        abs: Math.abs,
        round: Math.round,
        floor: Math.floor,
        ceil: Math.ceil,
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        log: Math.log10,
        ln: Math.log,
      };
      if (!map[fn]) throw new Error(`Unknown function: ${fn}`);
      return map[fn](arg);
    }

    let numStr = "";
    while (/[0-9.]/.test(peek())) numStr += consume();
    if (!numStr) throw new Error("Unexpected token");
    const parsed = Number(numStr);
    if (!Number.isFinite(parsed)) throw new Error("Invalid number");
    return parsed;
  }

  try {
    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return Number(result.toPrecision(12));
  } catch {
    return null;
  }
}

function tryUnitConversion(input: string): string | null {
  const m = input
    .trim()
    .toLowerCase()
    .match(
      /^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|miles?|mi|m|cm|kg|lbs?|pounds?|c|celsius|f|fahrenheit|gb|mb)\s+(?:to|in)\s+(km|miles?|mi|m|cm|kg|lbs?|pounds?|c|celsius|f|fahrenheit|gb|mb)\??$/i
    );
  if (!m) return null;
  const val = Number(m[1]);
  const from = m[2].toLowerCase();
  const to = m[3].toLowerCase();

  const norm = (u: string) => {
    if (u === "mile" || u === "miles") return "mi";
    if (u === "lb" || u === "lbs" || u === "pound" || u === "pounds") return "lb";
    if (u === "celsius") return "c";
    if (u === "fahrenheit") return "f";
    return u;
  };
  const f = norm(from);
  const t = norm(to);

  let out: number | null = null;
  if (f === "km" && t === "mi") out = val * 0.621371;
  else if (f === "mi" && t === "km") out = val * 1.60934;
  else if (f === "m" && t === "cm") out = val * 100;
  else if (f === "cm" && t === "m") out = val / 100;
  else if (f === "kg" && t === "lb") out = val * 2.20462;
  else if (f === "lb" && t === "kg") out = val / 2.20462;
  else if (f === "c" && t === "f") out = (val * 9) / 5 + 32;
  else if (f === "f" && t === "c") out = ((val - 32) * 5) / 9;
  else if (f === "gb" && t === "mb") out = val * 1024;
  else if (f === "mb" && t === "gb") out = val / 1024;

  if (out === null) return null;
  return `\`${val} ${f}\` = **${Number(out.toFixed(4))} ${t}**`;
}

export function tryDeterministicLocalUtility(
  rawPrompt: string,
  webResults?: WebSearchResult[]
): { content: string; kind: "web" | "utility" | "greeting" } | null {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();

  // 1. Unit conversion
  const conv = tryUnitConversion(prompt);
  if (conv) return { kind: "utility", content: conv };

  // 2. Mathematical calculation
  const mathCandidate = prompt
    .replace(/^(?:what is|calculate|compute|solve|eval)\s+/i, "")
    .replace(/\?+$/, "")
    .trim();
  if (/[0-9]/.test(mathCandidate) && /[+\-*/^%()]/.test(mathCandidate)) {
    const result = evaluateMathExpression(mathCandidate);
    if (result !== null) {
      return { kind: "utility", content: `\`${mathCandidate}\` = **${result}**` };
    }
  }

  // 3. Live web search synthesis when web results are available
  if (webResults && webResults.length > 0) {
    const lines = webResults.slice(0, 5).map(
      (r, idx) =>
        `${idx + 1}. **[${r.title}](${r.url})**\n   ${r.snippet}`
    );
    return {
      kind: "web",
      content: [
        `Here are live web search results for **${prompt}**:`,
        "",
        ...lines,
      ].join("\n"),
    };
  }

  // 4. Date / Time
  if (/\b(date|time|today|day of week|current year)\b/i.test(lower) && prompt.length < 70) {
    const now = new Date();
    return {
      kind: "utility",
      content: [
        `**Date:** ${now.toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}`,
        `**UTC Time:** ${now.toUTCString()}`,
      ].join("\n"),
    };
  }

  // 5. Text summarization / formatting request
  if (/^(summarize|bullets|bullet points|format json|word count)\b/i.test(lower)) {
    const body = prompt
      .replace(/^(summarize|bullets|bullet points|format json|word count)[:\s-]*/i, "")
      .trim();
    if (lower.startsWith("format json")) {
      try {
        const parsed = JSON.parse(body);
        return {
          kind: "utility",
          content: "```json\n" + JSON.stringify(parsed, null, 2) + "\n```",
        };
      } catch (err) {
        return {
          kind: "utility",
          content: `Invalid JSON input: ${err instanceof Error ? err.message : "parse error"}`,
        };
      }
    }
    if (lower.startsWith("word count")) {
      const words = body ? body.split(/\s+/).length : 0;
      return {
        kind: "utility",
        content: `${words} words · ${body.length} characters · ${body.split(/\n+/).length} line(s).`,
      };
    }
    const sentences = body
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length > 0) {
      return {
        kind: "utility",
        content: sentences.slice(0, 5).map((s) => `- ${s}`).join("\n"),
      };
    }
  }

  // 6. Simple greeting
  if (/^(hi|hello|hey|who are you|what can you do)[!.\s]*$/i.test(lower)) {
    return {
      kind: "greeting",
      content: "Hello! I'm AETHER. How can I help you today?",
    };
  }

  return null;
}

export function generateBuiltinResponse(
  rawPrompt: string,
  webResults?: WebSearchResult[]
): string {
  const utility = tryDeterministicLocalUtility(rawPrompt, webResults);
  if (utility) return utility.content;
  return "No online AI model provider is connected yet. Local utilities available right now: calculations, unit conversions, JSON formatting, word count, and live web search.";
}
