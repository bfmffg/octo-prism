export interface ServerConfig {
  /** GitHub token from the environment. Never persisted, logged, or returned to the model. */
  token: string;
  /** Optional path to a locally exported OctoPrism backup JSON (offline fallback data source). */
  backupPath: string;
  /** Optional explicit sync Gist id; skips the Gist list lookup. */
  gistId: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    token: env.GITHUB_TOKEN?.trim() ?? '',
    backupPath: env.OCTOPRISM_BACKUP_PATH?.trim() ?? '',
    gistId: env.OCTOPRISM_GIST_ID?.trim() ?? '',
  };
}
