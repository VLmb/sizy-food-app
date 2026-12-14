import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const paths = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) =>
    (entry.parentPath + "/" + entry.name).replaceAll("\\", "/").slice(4),
  )
  .filter((path) =>
    /^\/(?:assets\/|_expo\/static\/js\/web\/|(?:index\.html|manifest\.webmanifest|favicon\.ico|apple-touch-icon\.png|icon-\d+\.png)$)/.test(
      path,
    ),
  )
  .sort();
if (
  !paths.includes("/index.html") ||
  !paths.some((path) => path.endsWith(".wasm")) ||
  !paths.some((path) => path.endsWith(".js"))
)
  throw Error("Incomplete web export");
const worker = await readFile("offline-worker.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const path of paths)
  hash.update(path).update(await readFile("dist" + path));
const release = hash.digest("hex").slice(0, 16);
const assets = paths.map((path) => (path === "/index.html" ? "/" : path));
await writeFile(
  "dist/sw.js",
  'const RELEASE="' +
    release +
    '", ASSETS=' +
    JSON.stringify(assets) +
    ";\n" +
    worker,
);
console.log("Offline cache", release, assets.length, "files");
