// Expo emits a separate web chunk, precached with the other release assets.
module.exports = {
  load: () => import("./extendedCatalog").then((module) => module.default),
};
