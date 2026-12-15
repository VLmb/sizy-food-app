const version = (item) => item.revision || item.id;

// Keep the original base across multiple offline edits until the server confirms.
function revise(original, draft, revision) {
  const { day, name, g, v } = draft;
  return {
    ...original,
    meal: draft.meal ?? original.meal,
    day,
    name,
    g,
    v,
    revision,
    _base: original._base || version(original),
  };
}

function uploadEntries(items) {
  const edits = {},
    clean = {};
  for (const [id, item] of Object.entries(items)) {
    if (!item._base) clean[id] = item;
    else {
      const { _base, ...payload } = item;
      clean[id] = payload;
      edits[id] = _base;
    }
  }
  return { items: clean, edits };
}

function mergeEntries(snapshot, current, remote) {
  const items = { ...current.items, ...remote.items };
  const conflicts = { ...current.conflicts };
  const corrections = {};
  for (const [id, local] of Object.entries(current.items)) {
    const server = remote.items[id];
    if (!server || !local._base || remote.removed[id] || current.removed[id])
      continue;
    if (version(server) === version(local)) continue;
    if (
      version(server) === local._base ||
      version(server) === snapshot.items[id]?.revision
    ) {
      // An earlier change may have completed while the editor was still open.
      items[id] = { ...local, _base: version(server) };
    } else {
      // Keep both versions available for an explicit choice, count only the server one.
      conflicts[id] = local;
    }
  }
  for (const [token, proposal] of Object.entries(remote.corrections || {})) {
    if (!items[proposal.id]?._base) corrections[token] = proposal;
  }
  return { items, corrections, conflicts };
}

module.exports = { version, revise, uploadEntries, mergeEntries };
