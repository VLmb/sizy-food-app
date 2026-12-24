// Existing local exclusions seed only dates the server has never seen.
function seeds(db) {
  return db.excludedDaySeeds ?? db.excludedDays ?? {};
}

function setDayExcluded(db, day, excluded) {
  const excludedDays = { ...db.excludedDays };
  if (excluded) excludedDays[day] = true;
  else delete excludedDays[day];
  return {
    excludedDays,
    excludedDaySeeds: seeds(db),
    excludedDayChanges: { ...db.excludedDayChanges, [day]: excluded },
  };
}

function importDays(db, guest) {
  const excludedDays = { ...guest.excludedDays, ...db.excludedDays };
  for (const [day, excluded] of Object.entries(db.excludedDayChanges || {}))
    if (!excluded) delete excludedDays[day];
  return {
    excludedDays,
    excludedDaySeeds: { ...seeds(db), ...guest.excludedDays },
  };
}

function uploadDays(db) {
  const initial = seeds(db);
  const changes = db.excludedDayChanges || {};
  const data = {};
  if (Object.keys(initial).length) data.excludedDaySeeds = initial;
  if (Object.keys(changes).length) data.excludedDayChanges = changes;
  return data;
}

function mergeDays(snapshot, current, remote) {
  if (!remote.excludedDays) {
    if (Object.keys(uploadDays(snapshot)).length)
      throw Error("Обновите сервер для синхронизации исключённых дней");
    return {};
  }
  // An edit or guest import during this request triggers another refresh.
  if (snapshot.excludedDays !== current.excludedDays) return {};
  return { excludedDays: remote.excludedDays, excludedDayChanges: {}, excludedDaySeeds: {} };
}

module.exports = { setDayExcluded, importDays, uploadDays, mergeDays };
