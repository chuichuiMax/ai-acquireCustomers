import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** @typedef {{ path: string, style?: Record<string, unknown> }} PageEntry */

/**
 * @param {string} [projectRoot]
 * @returns {{ pages: PageEntry[], subPackages?: { root: string, pages: PageEntry[] }[] }}
 */
export function readPagesJson(projectRoot = resolve(import.meta.dirname, '..')) {
  return JSON.parse(readFileSync(resolve(projectRoot, 'pages.json'), 'utf8'))
}

/** @param {ReturnType<typeof readPagesJson>} config */
export function listRegisteredPagePaths(config) {
  const main = (config.pages || []).map((page) => page.path)
  const sub = (config.subPackages || []).flatMap((pkg) =>
    (pkg.pages || []).map((page) => `${pkg.root}/${page.path}`),
  )
  return [...main, ...sub]
}

/** @param {ReturnType<typeof readPagesJson>} config */
export function listRegisteredPageEntries(config) {
  const main = config.pages || []
  const sub = (config.subPackages || []).flatMap((pkg) =>
    (pkg.pages || []).map((page) => ({
      ...page,
      path: `${pkg.root}/${page.path}`,
    })),
  )
  return [...main, ...sub]
}