import * as prettier from "prettier/standalone";
import * as parserBabel from "prettier/plugins/babel";
import * as parserEstree from "prettier/plugins/estree";
import * as parserTypeScript from "prettier/plugins/typescript";
import * as parserHtml from "prettier/plugins/html";
import * as parserPostcss from "prettier/plugins/postcss";
import * as parserMarkdown from "prettier/plugins/markdown";

export async function formatCodeFile(
  filePath: string,
  content: string
): Promise<{ formatted: string; changed: boolean; error?: string }> {
  const lower = filePath.toLowerCase();

  try {
    if (lower.endsWith(".json")) {
      const parsed = JSON.parse(content);
      const formatted = JSON.stringify(parsed, null, 2) + "\n";
      return { formatted, changed: formatted !== content };
    }

    let parser: string | null = null;
    if (lower.endsWith(".ts") || lower.endsWith(".tsx")) {
      parser = "typescript";
    } else if (
      lower.endsWith(".js") ||
      lower.endsWith(".jsx") ||
      lower.endsWith(".mjs")
    ) {
      parser = "babel";
    } else if (lower.endsWith(".html")) {
      parser = "html";
    } else if (lower.endsWith(".css")) {
      parser = "css";
    } else if (lower.endsWith(".md")) {
      parser = "markdown";
    }

    if (!parser) {
      return { formatted: content, changed: false };
    }

    const formatted = await prettier.format(content, {
      parser,
      plugins: [
        parserBabel,
        parserEstree,
        parserTypeScript,
        parserHtml,
        parserPostcss,
        parserMarkdown,
      ],
      tabWidth: 2,
      semi: true,
      singleQuote: false,
    });

    return { formatted, changed: formatted !== content };
  } catch (err) {
    return {
      formatted: content,
      changed: false,
      error: err instanceof Error ? err.message : "Formatting failed.",
    };
  }
}
