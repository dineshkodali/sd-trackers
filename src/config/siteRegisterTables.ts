/** Server/browser wiring for the site registers, derived from siteRegisters.ts so a register is defined in one place only. */
import { SITE_REGISTERS, toSnake, isFileField, type Register } from './siteRegisters';

type ColType = 'text' | 'int' | 'num' | 'bool' | 'json';

const fieldType = (t: string): ColType => (t === 'number' ? 'num' : isFileField(t as any) ? 'json' : 'text');

export const siteRegisterColumnSets = (): Record<string, Set<string>> =>
  Object.fromEntries(SITE_REGISTERS.map(r => [r.key, new Set([
    'id', 'site', ...r.fields.map(f => toSnake(f.key)), 'attachments', 'data', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ])]));

export const siteRegisterFieldSpecs = (): Record<string, Array<[string, string, ColType]>> =>
  Object.fromEntries(SITE_REGISTERS.map(r => [r.key, [
    ['site', 'site', 'text'] as [string, string, ColType],
    ...r.fields.map(f => [f.key, toSnake(f.key), fieldType(f.type)] as [string, string, ColType]),
    ['attachments', 'attachments', 'json'] as [string, string, ColType]
  ]]));

/** JSON field names per table that hold uploaded files (kept out of the `data` copy so uploads are not stored twice). */
export const siteRegisterFileFields = (): Record<string, string[]> =>
  Object.fromEntries(SITE_REGISTERS.map(r => [r.key, r.fields.filter(f => isFileField(f.type)).map(f => f.key)]));

export const siteRegisterEntityDefs = (): Record<string, { page: string; table: string }> =>
  Object.fromEntries(SITE_REGISTERS.map((r: Register) => [r.key, { page: r.title, table: r.key }]));

export const siteRegisterPageMap = (): Record<string, string> => Object.fromEntries(SITE_REGISTERS.map(r => [r.key, r.hostPage]));
export const siteRegisterSiteColumns = (): Record<string, string> => Object.fromEntries(SITE_REGISTERS.map(r => [r.key, 'site']));
export const siteRegisterTableNames = (): string[] => SITE_REGISTERS.map(r => r.key);
