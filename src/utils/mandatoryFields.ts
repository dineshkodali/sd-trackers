/**
 * Fields every record form must have filled in, by table module. Applied after any saved layout,
 * so a layout saved before a field became mandatory cannot leave it optional.
 */
export const MANDATORY_FIELDS: Record<string, string[]> = {
  escalations: ['personReporting', 'incidentType', 'urgency', 'incidentNotes'],
  gpAppointments: ['suName'],
  compliance: ['contractorKeyContact', 'contractorEmail'],
  vcsDirectory: ['contactPerson', 'contactNumber', 'email'],
  sites: ['address', 'contactNumber'],
};

export function applyMandatoryFields<C extends { key: unknown; required?: boolean }>(moduleKey: string, columns: C[]): C[] {
  const keys = MANDATORY_FIELDS[moduleKey];
  if (!keys) return columns;
  return columns.map(col => (keys.includes(String(col.key)) ? { ...col, required: true } : col));
}
