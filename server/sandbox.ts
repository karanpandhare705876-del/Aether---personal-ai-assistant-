import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import * as esbuild from "esbuild";

const execFileAsync = promisify(execFile);

export interface SandboxFile {
  path: string;
  content: string;
}

export interface DiagnosticItem {
  file: string;
  line: number;
  column: number;
  severity: "error" | "warning";
  message: string;
  source: string;
}

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
}

function normalizeRelativePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!cleaned || cleaned.includes("..") || path.isAbsolute(cleaned)) {
    throw new Error(`Invalid relative workspace path: ${rawPath}`);
  }
  return cleaned;
}

async function withTempSandbox<T>(
  files: SandboxFile[],
  fn: (sandboxDir: string) => Promise<T>
): Promise<T> {
  const sandboxDir = fs.mkdtempSync(path.join(os.tmpdir(), "aether-sandbox-"));
  try {
    for (const file of files) {
      const rel = normalizeRelativePath(file.path);
      const targetPath = path.resolve(sandboxDir, rel);
      if (!targetPath.startsWith(sandboxDir + path.sep)) {
        throw new Error(`Path escapes sandbox: ${file.path}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, file.content, "utf8");
    }
    return await fn(sandboxDir);
  } finally {
    fs.rmSync(sandboxDir, { recursive: true, force: true });
  }
}

export async function checkWorkspaceDiagnostics(
  files: SandboxFile[]
): Promise<DiagnosticItem[]> {
  const diagnostics: DiagnosticItem[] = [];

  for (const file of files) {
    const p = file.path;
    const ext = path.extname(p).toLowerCase();

    if (ext === ".json") {
      try {
        JSON.parse(file.content);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Invalid JSON";
        diagnostics.push({
          file: p,
          line: 1,
          column: 1,
          severity: "error",
          message: msg,
          source: "json",
        });
      }
    } else if ([".js", ".jsx", ".ts", ".tsx", ".mjs"].includes(ext)) {
      const loaderMap: Record<string, esbuild.Loader> = {
        ".js": "js",
        ".mjs": "js",
        ".jsx": "jsx",
        ".ts": "ts",
        ".tsx": "tsx",
      };
      try {
        await esbuild.transform(file.content, {
          loader: loaderMap[ext] ?? "ts",
          sourcefile: p,
        });
      } catch (err: unknown) {
        const esErr = err as {
          errors?: Array<{
            text: string;
            location?: { line?: number; column?: number };
          }>;
          message?: string;
        };
        if (Array.isArray(esErr.errors) && esErr.errors.length > 0) {
          for (const item of esErr.errors) {
            diagnostics.push({
              file: p,
              line: item.location?.line ?? 1,
              column: (item.location?.column ?? 0) + 1,
              severity: "error",
              message: item.text,
              source: "esbuild",
            });
          }
        } else {
          diagnostics.push({
            file: p,
            line: 1,
            column: 1,
            severity: "error",
            message: esErr.message ?? "Syntax error",
            source: "esbuild",
          });
        }
      }
    } else if (ext === ".html") {
      const hasHtml = file.content.trim().length > 0;
      if (!hasHtml) {
        diagnostics.push({
          file: p,
          line: 1,
          column: 1,
          severity: "warning",
          message: "HTML file is empty.",
          source: "html",
        });
      }
      const scriptMatches = [...file.content.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
      for (const m of scriptMatches) {
        const scriptBody = m[1] ?? "";
        if (scriptBody.trim()) {
          try {
            await esbuild.transform(scriptBody, { loader: "js", sourcefile: p });
          } catch (err: unknown) {
            const esErr = err as {
              errors?: Array<{ text: string; location?: { line?: number } }>;
            };
            const first = esErr.errors?.[0];
            if (first) {
              const beforeText = file.content.slice(0, m.index ?? 0);
              const baseLine = beforeText.split("\n").length;
              diagnostics.push({
                file: p,
                line: baseLine + (first.location?.line ?? 1) - 1,
                column: 1,
                severity: "error",
                message: `Inline script: ${first.text}`,
                source: "html-js",
              });
            }
          }
        }
      }
    }
  }

  // Python syntax compilation check if any .py files exist
  const pyFiles = files.filter((f) => f.path.toLowerCase().endsWith(".py"));
  if (pyFiles.length > 0) {
    await withTempSandbox(pyFiles, async (sandboxDir) => {
      for (const py of pyFiles) {
        const rel = normalizeRelativePath(py.path);
        const abs = path.resolve(sandboxDir, rel);
        try {
          await execFileAsync("python3", ["-m", "py_compile", abs], {
            cwd: sandboxDir,
            timeout: 5000,
          });
        } catch (err: unknown) {
          const e = err as { stderr?: string; message?: string };
          const stderr = (e.stderr ?? e.message ?? "Python syntax error").trim();
          const lineMatch = stderr.match(/line (\d+)/i);
          diagnostics.push({
            file: py.path,
            line: lineMatch ? Number(lineMatch[1]) : 1,
            column: 1,
            severity: "error",
            message: stderr,
            source: "python3",
          });
        }
      }
    });
  }

  return diagnostics;
}

function tokenizeCommand(raw: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

export async function executeSandboxCommand(
  command: string,
  files: SandboxFile[]
): Promise<ExecResult> {
  const start = Date.now();
  const trimmed = command.trim();
  if (!trimmed) {
    return { stdout: "", stderr: "Empty command.", exitCode: 1, durationMs: 0 };
  }

  const tokens = tokenizeCommand(trimmed);
  const cmd = tokens[0];
  const args = tokens.slice(1);

  if (cmd === "ls") {
    const list = files.map((f) => f.path).sort().join("\n");
    return {
      stdout: list || "(empty workspace)",
      stderr: "",
      exitCode: 0,
      durationMs: Date.now() - start,
    };
  }

  if (cmd === "cat") {
    const target = args[0]?.replace(/^\/+/, "");
    const found = files.find((f) => f.path === target);
    if (!found) {
      return {
        stdout: "",
        stderr: `cat: ${args[0] ?? ""}: No such file in workspace`,
        exitCode: 1,
        durationMs: Date.now() - start,
      };
    }
    return {
      stdout: found.content,
      stderr: "",
      exitCode: 0,
      durationMs: Date.now() - start,
    };
  }

  if (cmd === "lint" || cmd === "check") {
    const diags = await checkWorkspaceDiagnostics(files);
    if (diags.length === 0) {
      return {
        stdout: `Checked ${files.length} workspace file(s): 0 errors found.`,
        stderr: "",
        exitCode: 0,
        durationMs: Date.now() - start,
      };
    }
    const report = diags
      .map((d) => `${d.file}:${d.line}:${d.column} [${d.severity}] ${d.message}`)
      .join("\n");
    return {
      stdout: "",
      stderr: report,
      exitCode: 1,
      durationMs: Date.now() - start,
    };
  }

  if (cmd === "test") {
    const testFiles = files.filter((f) =>
      /\.(test|spec)\.(js|mjs|ts)$/i.test(f.path)
    );
    if (testFiles.length === 0) {
      const diags = await checkWorkspaceDiagnostics(files);
      return {
        stdout:
          diags.length === 0
            ? `No *.test.* files present. Static verification passed across ${files.length} file(s).`
            : "",
        stderr: diags
          .map((d) => `${d.file}:${d.line}:${d.column} ${d.message}`)
          .join("\n"),
        exitCode: diags.length === 0 ? 0 : 1,
        durationMs: Date.now() - start,
      };
    }
    return await withTempSandbox(files, async (sandboxDir) => {
      const resolvedTests = testFiles.map((tf) => {
        const rel = normalizeRelativePath(tf.path);
        const abs = path.resolve(sandboxDir, rel);
        if (!abs.startsWith(sandboxDir + path.sep)) {
          throw new Error("Path escape blocked");
        }
        return abs;
      });
      const tsxBin = path.resolve(process.cwd(), "node_modules/.bin/tsx");
      const hasTsTests = testFiles.some((f) => f.path.endsWith(".ts"));
      try {
        const execBin = hasTsTests && fs.existsSync(tsxBin) ? tsxBin : "node";
        const execArgs =
          execBin === tsxBin
            ? ["--test", ...resolvedTests]
            : ["--test", ...resolvedTests];
        const { stdout, stderr } = await execFileAsync(execBin, execArgs, {
          cwd: sandboxDir,
          timeout: 10000,
          maxBuffer: 512 * 1024,
        });
        return {
          stdout,
          stderr,
          exitCode: 0,
          durationMs: Date.now() - start,
        };
      } catch (err: unknown) {
        const e = err as { stdout?: string; stderr?: string; code?: number; message?: string };
        return {
          stdout: e.stdout ?? "",
          stderr: e.stderr ?? e.message ?? "Test run failed",
          exitCode: typeof e.code === "number" ? e.code : 1,
          durationMs: Date.now() - start,
        };
      }
    });
  }

  // Allowed executable runtimes in sandbox
  const allowedBinaries = new Set(["node", "tsx", "python3", "python"]);
  let targetBin = cmd;
  let targetArgs = args;

  if (cmd === "npx" && (args[0] === "tsx" || args[0] === "tsc")) {
    const localBin = path.resolve(process.cwd(), "node_modules/.bin", args[0]);
    if (!fs.existsSync(localBin)) {
      return {
        stdout: "",
        stderr: `Tool '${args[0]}' is unavailable in this environment.`,
        exitCode: 1,
        durationMs: Date.now() - start,
      };
    }
    targetBin = localBin;
    targetArgs = args.slice(1);
  } else if (cmd === "tsx") {
    const localBin = path.resolve(process.cwd(), "node_modules/.bin/tsx");
    targetBin = fs.existsSync(localBin) ? localBin : "node";
  } else if (cmd === "python") {
    targetBin = "python3";
  } else if (!allowedBinaries.has(cmd)) {
    return {
      stdout: "",
      stderr: `Unsupported sandbox command '${cmd}'. Supported: ls, cat, lint, check, test, node <file>, tsx <file>, python3 <file>.`,
      exitCode: 1,
      durationMs: Date.now() - start,
    };
  }

  return await withTempSandbox(files, async (sandboxDir) => {
    const safeArgs = targetArgs.map((arg) => {
      if (arg.startsWith("-")) {
        return arg;
      }
      const rel = normalizeRelativePath(arg);
      const resolved = path.resolve(sandboxDir, rel);
      if (!resolved.startsWith(sandboxDir + path.sep)) {
        throw new Error(`Argument path escapes sandbox: ${arg}`);
      }
      return rel;
    });

    try {
      const { stdout, stderr } = await execFileAsync(targetBin, safeArgs, {
        cwd: sandboxDir,
        timeout: 10000,
        maxBuffer: 512 * 1024,
        env: {
          PATH: process.env.PATH,
          HOME: sandboxDir,
          NODE_ENV: "development",
        },
      });
      return {
        stdout,
        stderr,
        exitCode: 0,
        durationMs: Date.now() - start,
      };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; code?: number; message?: string };
      return {
        stdout: e.stdout ?? "",
        stderr: e.stderr ?? e.message ?? "Execution failed",
        exitCode: typeof e.code === "number" ? e.code : 1,
        durationMs: Date.now() - start,
      };
    }
  });
}
