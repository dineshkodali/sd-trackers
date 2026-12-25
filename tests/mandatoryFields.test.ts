import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MANDATORY_FIELDS, applyMandatoryFields } from '../src/utils/mandatoryFields';
import { tableSchemaService } from '../src/services/tableSchemaService';
import * as defaults from '../src/data/defaultTableSchemas';
import { sitesTableConfig } from '../src/config/trackerTableConfigs';

const DEFAULTS: Record<string, any[]> = {
  escalations: defaults.ESCALATIONS_TABLE_COLUMNS,
  gpAppointments: defaults.GP_APPOINTMENTS_TABLE_COLUMNS,
  compliance: defaults.SD_COMPLIANCE_TABLE_COLUMNS,
  vcsDirectory: defaults.VCS_AGENCIES_TABLE_COLUMNS,
  sites: sitesTableConfig as any[],
};

test('every mandatory key exists in the module it is listed for', () => {
  for (const [moduleKey, keys] of Object.entries(MANDATORY_FIELDS)) {
    const columns = DEFAULTS[moduleKey];
    assert.ok(columns, `no default columns checked for ${moduleKey}`);
    for (const key of keys) assert.ok(columns.some(c => String(c.key) === key), `${moduleKey}.${key}`);
  }
});

test('marks only the listed columns as required, without changing the originals', () => {
  const columns = [{ key: 'contactPerson', label: 'Contact' }, { key: 'notes', label: 'Notes' }] as any[];
  const out = applyMandatoryFields('vcsDirectory', columns);
  assert.deepEqual(out.map(c => Boolean(c.required)), [true, false]);
  assert.equal(columns[0].required, undefined);
  assert.equal(applyMandatoryFields('booklets', columns), columns);
});

test('the default layout and an older saved layout both require the fields', () => {
  const required = (cols: any[]) => cols.find(c => c.key === 'contactNumber')?.required;
  assert.equal(required(tableSchemaService.getSchema('vcsDirectory', defaults.VCS_AGENCIES_TABLE_COLUMNS)), true);
  tableSchemaService.hydrate({ vcsDirectory: [{ key: 'contactNumber', label: 'Phone', type: 'text', required: false } as any] });
  assert.equal(required(tableSchemaService.getSchema('vcsDirectory', defaults.VCS_AGENCIES_TABLE_COLUMNS)), true);
  tableSchemaService.hydrate({});
});
