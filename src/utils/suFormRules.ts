/** Mandatory details of a Service User profile (pure). Used by the register and edit form. */
import { arrivalFieldError } from './arrivalFormRules';

export interface SuFormValues {
  firstName: string; lastName: string; dateOfBirth: string; gender: string; nationality: string; preferredLanguage: string;
  externalReference: string; arrivalDate: string; mobile: string; email: string; siteId: string;
}

export interface SuFormProblem { tab: 'personal' | 'contact' | 'accommodation'; message: string }

const REQUIRED: Array<[keyof SuFormValues, SuFormProblem['tab'], string]> = [
  ['firstName', 'personal', 'First name'], ['lastName', 'personal', 'Last name'], ['dateOfBirth', 'personal', 'Date of birth'],
  ['gender', 'personal', 'Gender'], ['nationality', 'personal', 'Nationality'], ['preferredLanguage', 'personal', 'Preferred language'],
  ['externalReference', 'personal', 'Home Office / Port Ref'], ['arrivalDate', 'personal', 'Arrival date'],
  ['mobile', 'contact', 'Mobile number'], ['email', 'contact', 'Email address'], ['siteId', 'accommodation', 'Site']
];

/** Every missing or badly typed mandatory detail, in form order. Empty = the profile may be saved. */
export function suFormProblems(values: SuFormValues, today: string): SuFormProblem[] {
  const out: SuFormProblem[] = [];
  for (const [key, tab, label] of REQUIRED) {
    const v = String(values[key] ?? '').trim();
    if (!v || (key === 'gender' && v === 'Not Specified')) { out.push({ tab, message: `${label} is required.` }); continue; }
    const format = key === 'mobile' ? 'contactNumber' : key === 'email' ? 'email' : key === 'dateOfBirth' ? 'dob' : null;
    const error = format ? arrivalFieldError(format, v, {}, today) : null;
    if (error) out.push({ tab, message: `${label}: ${error}` });
  }
  return out;
}
