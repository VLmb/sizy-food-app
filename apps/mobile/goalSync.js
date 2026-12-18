const { dailyGoals } = require("./analytics");

// Missing flag means a pre-sync local goal. Seed only if the server is empty.
function uploadGoals({ goals, goalsPending }) {
  if (!goals || goalsPending === false) return {};
  return { goals: goals.slice(1), replaceGoals: goalsPending === true };
}

function mergeGoals(snapshot, current, remote) {
  if (snapshot.goals !== current.goals) return {};
  if (remote.goals === undefined) {
    if (snapshot.goals && snapshot.goalsPending !== false)
      throw Error("Обновите сервер для синхронизации целей");
    return {};
  }
  if (!remote.goals) return {};
  return { goals: dailyGoals(remote.goals), goalsPending: false };
}

module.exports = { uploadGoals, mergeGoals };
