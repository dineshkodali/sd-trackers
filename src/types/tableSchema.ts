import React from 'react';
import { FieldOptionCategory } from './index';

export type FieldType = 
  | 'text' 
  | 'number' 
  | 'currency' 
  | 'date' 
  | 'select' 
  | 'textarea' 
  | 'checkbox' 
  | 'badge'
  | 'files'    // uploaded documents (RecordAttachment[]), e.g. a delivery note or report
  | 'images';  // a gallery of photographs (RecordAttachment[]) with its own uploader

export interface SelectOption {
  label: string;
  value: any;
  color?: string;
  badgeBg?: string;
  badgeText?: string;
  description?: string;
}

export interface TableColumnConfig<T = any> {
  key: keyof T | string;
  label: string;
  type?: FieldType;
  options?: SelectOption[] | string[] | ((context?: any) => SelectOption[] | string[]);
  optionCategory?: FieldOptionCategory; // Links column to centralized FieldOptionCategory in AppContext
  /** If true, always use `options` as written and never the editable Field Options list for this column. */
  fixedOptions?: boolean;
  allowQuickAdd?: boolean; // If true, enables in-modal + Add / ⚙️ Manage controls
  required?: boolean;
  placeholder?: string;
  defaultValue?: any;
  editable?: boolean; // Default true. If false, rendered read-only in forms (e.g. system generated or logged-in user badge)
  visibleInTable?: boolean; // Default true. If false, present in Add/Edit/View forms but hidden from table columns
  visibleInView?: boolean; // Default true. If false, hidden from detail view modal
  isSystemMetadata?: boolean; // Default false. If true, represents internal IDs/timestamps and is excluded from Add/Edit/View unless configured
  badgeColors?: Record<string, string>; // Maps value to badge color classes (e.g. { 'High': 'bg-red-100 text-red-800' })
  step?: string | number;
  min?: number;
  max?: number;
  colSpan?: 1 | 2; // For modal grid layout (1 = half-width on desktop, 2 = full-width)
  section?: string; // Optional grouping in Add/Edit/View forms
  helperText?: string;
  /** Extra check on submit: return a message to block the save, or null when the value is fine. */
  validate?: (value: any, formData: Record<string, any>) => string | null;
  /** Returns other field values to set whenever this field changes (e.g. derived dates). */
  onValueChange?: (value: any, formData: Record<string, any>) => Record<string, any> | void;
  renderCell?: (value: any, record: T) => React.ReactNode;
  formatValue?: (value: any) => string;
  isCustom?: boolean;
  /** Shown only when viewing a record (computed or copied from another field); never part of Add/Edit forms. */
  /** Which Service User profile value fills this field when a person is picked (replaces guessing from the field name) */
  suField?: 'dob' | 'portRef' | 'room' | 'nationality' | 'language' | 'address';
  viewOnly?: boolean;
  /** For viewOnly columns: the value to show, worked out from the whole record. */
  viewValue?: (record: any) => any;
}
