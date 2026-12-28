import { readFile } from 'node:fs/promises'
import { studentCatalog } from '../src/core/model.ts'

// Explicit paths validate a standalone import. The default mirrors the browser build.
export async function readCatalog(input) {
  const base = input ?? new URL('../src/data/catalog.json', import.meta.url)
  let campus
  if (!input) {
    try {
      campus = JSON.parse(await readFile(new URL('../src/data/campus.local.json', import.meta.url), 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  return studentCatalog(JSON.parse(await readFile(base, 'utf8')), campus)
}
