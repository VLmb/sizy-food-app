const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const source = readFileSync(__dirname + "/offline-worker.js", "utf8");

const origin = "https://food.example";
const bundle = "/_expo/static/js/web/index-current.js";

function worker(match) {
  const handlers = {};
  const env = {
    self: {
      location: { origin },
      addEventListener: (name, handler) => {
        handlers[name] = handler;
      },
      skipWaiting: () => {
        env.activated = true;
      },
    },
    RELEASE: "current",
    ASSETS: ["/", bundle],
    URL,
    Request: class extends Request {
      constructor(path, init) {
        super(origin + path, init);
      }
    },
    caches: { open: async () => ({ addAll: async () => {}, match }) },
    fetch: async () => new Response("network"),
  };
  runInNewContext(source, env);
  return {
    async install() {
      let pending;
      handlers.install({
        waitUntil: (p) => {
          pending = p;
        },
      });
      await pending;
      assert.equal(env.activated, true);
    },
    fetch(path, headers) {
      let result;
      handlers.fetch({
        request: new Request(origin + path, { headers }),
        respondWith: (p) => {
          result = p;
        },
      });
      return result;
    },
  };
}

test("the offline shell cannot activate with a script from a different release", async () => {
  const sw = worker(() => new Response('<script src="/other.js"></script>'));
  await assert.rejects(sw.install(), /Inconsistent offline release/);
});

test("launch uses the installed page and script together even when online", async () => {
  const html = '<script src="' + bundle + '"></script>';
  const sw = worker((path) => new Response(path === "/" ? html : "installed"));
  await sw.install();
  assert.equal(await (await sw.fetch("/")).text(), html);
  assert.equal(await (await sw.fetch(bundle)).text(), "installed");
  assert.equal(sw.fetch("/?code=callback"), undefined);
  assert.equal(sw.fetch("/?food-retry=1"), undefined);
  assert.equal(sw.fetch("/api/v2/mcp/sync"), undefined);
  assert.equal(sw.fetch("/", { Authorization: "Bearer test" }), undefined);
});

test("cache errors do not block online launch", async () => {
  const sw = worker(() => {
    throw Error("storage unavailable");
  });
  assert.equal(await (await sw.fetch("/")).text(), "network");
});
