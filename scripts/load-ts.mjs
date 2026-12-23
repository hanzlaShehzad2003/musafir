// Lets the scripts read the TypeScript data files, so the data is written in one place only.
import { runnerImport } from 'vite'
export const loadTs = async (file) =>
  (await runnerImport(file, { configFile: false, logLevel: 'error' })).module
