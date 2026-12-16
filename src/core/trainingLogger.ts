import type { TrainingEpisodeLog } from "./types"

export function createEpisodeLog(
  episode: Omit<TrainingEpisodeLog, "id">,
): TrainingEpisodeLog {
  return { ...episode, id: `${episode.botId}-${episode.timestampIso}` }
}

export function summarizeTrainingLogs(logs: TrainingEpisodeLog[]) {
  const retainedClean = logs.filter(log => log.retainForTraining).length
  return {
    total: logs.length,
    retainedClean,
    discardedFaults: logs.length - retainedClean,
  }
}
