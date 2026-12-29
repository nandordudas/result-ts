import { Result } from '@nandordudas/result-ts'

import type { ConfigError } from '../../examples/config.ts'

// #region explain
export const explain = (e: ConfigError): string =>
  Result.matchTag(e, {
    Io: ({ path }) => `Cannot read ${path}. Does it exist?`,
    Syntax: ({ path, message }) => `${path} is not valid JSON: ${message}`,
    Invalid: ({ path, field, reason }) => `${path}, ${field}: ${reason}`,
  })
// #endregion explain
