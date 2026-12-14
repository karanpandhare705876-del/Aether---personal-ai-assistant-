import { WorkspaceFile } from "../types/aether";

function normalizeRef(rawRef: string): string {
  return rawRef.replace(/^\.\//, "").replace(/^\/+/, "").trim();
}

const BRIDGE_SCRIPT = `<script>
(function() {
  function send(level, text) {
    try {
      window.parent.postMessage({ source: "aether-preview", level: level, text: String(text) }, "*");
    } catch (e) {}
  }
  var origLog = console.log;
  var origWarn = console.warn;
  var origErr = console.error;
  console.log = function() {
    send("log", Array.prototype.slice.call(arguments).map(function(a) {
      return typeof a === "object" ? JSON.stringify(a) : String(a);
    }).join(" "));
    origLog.apply(console, arguments);
  };
  console.warn = function() {
    send("warn", Array.prototype.slice.call(arguments).map(String).join(" "));
    origWarn.apply(console, arguments);
  };
  console.error = function() {
    send("error", Array.prototype.slice.call(arguments).map(String).join(" "));
    origErr.apply(console, arguments);
  };
  window.addEventListener("error", function(ev) {
    send("runtime-error", (ev.message || "Script error") + (ev.lineno ? " (line " + ev.lineno + ")" : ""));
  });
  window.addEventListener("unhandledrejection", function(ev) {
    send("runtime-error", "Unhandled promise rejection: " + (ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason)));
  });
})();
</script>`;

export function buildPreviewDocument(files: WorkspaceFile[]): {
  html: string;
  hasHtmlEntry: boolean;
} {
  const fileMap = new Map<string, string>();
  for (const f of files) {
    fileMap.set(f.path, f.content);
  }

  const htmlFile =
    files.find((f) => f.path === "index.html") ||
    files.find((f) => f.path.endsWith(".html"));

  if (!htmlFile) {
    return {
      hasHtmlEntry: false,
      html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body {
    margin: 0;
    font-family: system-ui, -apple-system, sans-serif;
    background: #070b14;
    color: #cbd5e1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    padding: 24px;
    text-align: center;
  }
  .box {
    max-width: 420px;
    border: 1px solid rgba(148,163,184,0.18);
    background: #0b1120;
    border-radius: 12px;
    padding: 24px;
  }
  h2 { margin: 0 0 8px; font-size: 1rem; color: #f8fafc; }
  p { margin: 0; font-size: 0.86rem; line-height: 1.5; color: #94a3b8; }
</style>
</head>
<body>
  <div class="box">
    <h2>CLI / Non-Browser Project Active</h2>
    <p>This workspace does not have an <code>index.html</code> entry point. Use the <strong>Run</strong> button or Integrated Terminal (e.g. <code>npx tsx src/main.ts</code> or <code>test</code>) to execute and inspect output.</p>
  </div>
</body>
</html>`,
    };
  }

  let output = htmlFile.content;

  // Inline local <link rel="stylesheet" href="...">
  output = output.replace(
    /<link\s+[^>]*href=["']([^"']+)["'][^>]*>/gi,
    (fullMatch, href: string) => {
      if (/^https?:\/\//i.test(href)) return fullMatch;
      const key = normalizeRef(href);
      const css = fileMap.get(key);
      if (css !== undefined) {
        return `<style data-source="${key}">\n${css}\n</style>`;
      }
      return fullMatch;
    }
  );

  // Inline local <script src="..."></script>
  output = output.replace(
    /<script([^>]*)\ssrc=["']([^"']+)["']([^>]*)><\/script>/gi,
    (fullMatch, beforeAttr: string, src: string, afterAttr: string) => {
      if (/^https?:\/\//i.test(src)) return fullMatch;
      const key = normalizeRef(src);
      const code = fileMap.get(key);
      if (code !== undefined) {
        const attrs = `${beforeAttr} ${afterAttr}`.trim();
        const safeCode = code.replace(/<\/script>/gi, "<\\/script>");
        return `<script ${attrs} data-source="${key}">\n${safeCode}\n</script>`;
      }
      return fullMatch;
    }
  );

  // Inject runtime bridge right inside <head> or start of document
  if (/<head[^>]*>/i.test(output)) {
    output = output.replace(/<head[^>]*>/i, (m) => `${m}\n${BRIDGE_SCRIPT}`);
  } else {
    output = `${BRIDGE_SCRIPT}\n${output}`;
  }

  return { html: output, hasHtmlEntry: true };
}
