// cloudflare-publicar/enviar-github.mjs
import { spawnSync } from "node:child_process";

// cloudflare-publicar/recuperar-config.mjs
import { readFile, writeFile, copyFile, readdir } from "node:fs/promises";
import path from "node:path";
var WORKER = "jamal-estudio-4904fc";
var EMPTY = "00000000-0000-4000-8000-000000000000";
var uuid = (v) => typeof v === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v) && v !== EMPTY;
var account = (v) => typeof v === "string" && /^[a-f\d]{32}$/i.test(v);
var json = async (p) => JSON.parse((await readFile(p, "utf8")).replace(/^\uFEFF/, ""));
function validConfig(c) {
  return c?.name === WORKER && account(c.account_id) && uuid(c.d1_databases?.find((d) => d.binding === "DB")?.database_id);
}
async function recoverFrom(folder) {
  try {
    const c = await json(path.join(folder, "wrangler.json"));
    if (validConfig(c)) return c;
  } catch {
  }
  try {
    const r = await json(path.join(folder, ".deploy", "instalado.json")), b = await json(path.join(folder, ".deploy", "bootstrap.json"));
    if (r.name !== WORKER || b.name !== r.name || !uuid(r.database) || !account(b.account_id)) return null;
    return { name: r.name, account_id: b.account_id, d1_databases: [{ binding: "DB", database_name: r.name, database_id: r.database }] };
  } catch {
    return null;
  }
}
async function ensurePublishedConfig(root2) {
  const file = path.join(root2, "wrangler.json"), current = await json(file);
  if (validConfig(current)) return current;
  if (current.name !== WORKER && current.name !== "jamal-estudio") throw Error("Esta pasta identifica outro Worker. Nada foi alterado.");
  const candidates = [], direct = await recoverFrom(root2);
  if (direct) candidates.push(direct);
  if (!candidates.length) {
    let seen = 0;
    async function scan(dir, depth) {
      if (depth > 3 || seen++ > 1500) return;
      const found = await recoverFrom(dir);
      if (found) candidates.push(found);
      if (depth === 3) return;
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) if (e.isDirectory() && !e.isSymbolicLink() && !e.name.startsWith(".") && !["node_modules", "AppData", "Windows", "Program Files", "Program Files (x86)"].includes(e.name)) await scan(path.join(dir, e.name), depth + 1);
    }
    await scan(path.dirname(path.dirname(root2)), 0);
  }
  const unique = new Map(candidates.map((c) => [c.account_id + ":" + c.d1_databases.find((d) => d.binding === "DB").database_id, c]));
  if (unique.size === 0) throw Error("Modelo detectado. N\xE3o encontrei os registros nas pastas pr\xF3ximas. Envie .deploy/instalado.json e .deploy/bootstrap.json da pasta que publicou o painel. N\xE3o execute PUBLICAR para recuperar.");
  if (unique.size !== 1) throw Error("Encontrei bases diferentes para este Worker. Nada foi alterado; execute na pasta original.");
  const selected = [...unique.values()][0], db = selected.d1_databases.find((d) => d.binding === "DB");
  const restored = { ...current, name: WORKER, account_id: selected.account_id, d1_databases: current.d1_databases.map((d) => d.binding === "DB" ? { ...d, database_name: db.database_name, database_id: db.database_id } : d) };
  if (!validConfig(restored)) throw Error("Registros incompletos. Nada foi alterado.");
  await copyFile(file, file + ".antes-recuperacao-" + Date.now() + ".bak");
  await writeFile(file, JSON.stringify(restored, null, 2) + "\n");
  console.log("Configura\xE7\xE3o da publica\xE7\xE3o recuperada; modelo anterior guardado em backup.");
  return restored;
}

// cloudflare-publicar/enviar-github.mjs
import { readFile as readFile2, mkdir, readdir as readdir2, copyFile as copyFile2, writeFile as writeFile2, access } from "node:fs/promises";
import path2 from "node:path";
import { fileURLToPath } from "node:url";
var root = path2.dirname(fileURLToPath(import.meta.url));
var targetRepo = "https://github.com/Erivan011/jamal-controle-alcance.git";
var denied = /* @__PURE__ */ new Set(["node_modules", ".deploy", ".wrangler", ".git", "__pycache__"]);
function git(args, cwd = root) {
  const p = spawnSync("git", args, { cwd, stdio: "inherit", shell: false });
  if (p.error) throw Error("Instale o Git for Windows pelo site oficial e tente novamente.");
  if (p.status !== 0) throw Error("O Git n\xE3o concluiu a opera\xE7\xE3o. Confira a conex\xE3o e o acesso \xE0 conta Erivan011. Nenhum token deve ser enviado pelo chat.");
}
async function copySource(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir2(from, { withFileTypes: true })) {
    if (denied.has(entry.name) || entry.name.startsWith(".env") || entry.name.startsWith(".dev.vars") || /\.(log|pyc|bak)$/.test(entry.name) || entry.isSymbolicLink()) continue;
    const src = path2.join(from, entry.name), dst = path2.join(to, entry.name);
    if (entry.isDirectory()) await copySource(src, dst);
    else if (entry.isFile()) await copyFile2(src, dst);
  }
}
try {
  await ensurePublishedConfig(root);
  git(["--version"]);
  const base = path2.join(root, ".deploy", "github");
  await mkdir(base, { recursive: true });
  const checkout = path2.join(base, `envio-${Date.now()}`);
  console.log("Enviando para o reposit\xF3rio existente do Jamal. Se solicitado, autentique-se no GitHub pelo navegador.");
  git(["clone", "--single-branch", "--branch", "main", targetRepo, checkout]);
  await copySource(root, path2.join(checkout, "cloudflare"));
  let readme = await readFile2(path2.join(root, "README.md"), "utf8");
  for (const file of ["LEIA_PRIMEIRO.md", "VALIDACAO.md", "PUBLICACAO_AUTOMATICA.md", "executor-cortes/README.md"]) readme = readme.replaceAll(`](${file})`, `](cloudflare/${file})`);
  readme = "> C\xF3digo atual: pasta **cloudflare/**. Os ZIPs antigos na raiz s\xE3o backups hist\xF3ricos.\n\n" + readme;
  await writeFile2(path2.join(checkout, "README.md"), readme);
  git(["config", "user.name", "Erivan011"], checkout);
  git(["config", "user.email", "166454681+Erivan011@users.noreply.github.com"], checkout);
  git(["add", "--", "cloudflare", "README.md"], checkout);
  const staged = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: checkout });
  if (staged.status === 0) {
    console.log("Nenhuma altera\xE7\xE3o nova para enviar.");
    process.exit(0);
  }
  if (staged.status !== 1) throw Error("N\xE3o foi poss\xEDvel conferir as altera\xE7\xF5es.");
  git(["commit", "-m", "Atualiza est\xFAdio Jamal e prepara publica\xE7\xE3o autom\xE1tica"], checkout);
  git(["push", "origin", "main"], checkout);
  console.log("Envio conclu\xEDdo: https://github.com/Erivan011/jamal-controle-alcance\nAgora conecte este reposit\xF3rio no Worker existente, conforme PUBLICACAO_AUTOMATICA.md.");
} catch (e) {
  console.error("\nEnvio interrompido: " + e.message);
  process.exitCode = 1;
}
