import { getBrowserSupabaseClient } from './supabaseClient';
import { toDatabaseRow, fromDatabaseRow } from '../../server/schemaAdapter.ts';
import { belongsToInactiveSite, inactiveSiteKeys, isActiveRecord } from '../config/recordLifecycle';
import type { AuditDescriptor, AuditUserContext, DbEntityName, WriteResult } from '../services/apiService';
import { siteRegisterTableNames } from '../config/siteRegisterTables';

const isPropertyLaundry = (r: any) => Boolean(r && (r.periodType || String(r.id || '').startsWith('prop-lau')));
const isVendorBuffet = (r: any) => Boolean(r && (r.dailyCounts || String(r.id || '').startsWith('vendor-bf')));

export interface EntityMapping {
  table: string;
  variant?: (record: any) => boolean;
}

export const ENTITY_TABLE_MAP: Record<string, EntityMapping> = {
  referrals: { table: 'referrals' },
  vulnerable: { table: 'vulnerable_residents' },
  challenging: { table: 'challenging_behavior' },
  maintenance: { table: 'maintenance_records' },
  spcd: { table: 'spcd_records' },
  laundry: { table: 'laundry_logs', variant: (r: any) => !isPropertyLaundry(r) },
  property_laundry_logs: { table: 'laundry_logs', variant: isPropertyLaundry },
  food: { table: 'hot_food_logs', variant: (r: any) => !isVendorBuffet(r) },
  food_vendor_buffet_logs: { table: 'hot_food_logs', variant: isVendorBuffet },
  escalations: { table: 'escalations' },
  documents: { table: 'documents' },
  publicTransport: { table: 'public_transport_records' },
  compliance: { table: 'compliance_records' },
  gpAppointments: { table: 'gp_appointments' },
  rfaWelfare: { table: 'rfa_welfare_checks' },
  dispersal: { table: 'dispersal_records' },
  booklets: { table: 'booklet_collections' },
  vcsAgencies: { table: 'vcs_agencies' },
  requests: { table: 'data_change_requests' },
  sites: { table: 'sites' },
  users: { table: 'profiles' },
  profiles: { table: 'profiles' },
  userGroups: { table: 'user_groups' },
  property_user_assignments: { table: 'property_user_assignments' },
  rolePermissions: { table: 'role_permissions' },
  fieldOptions: { table: 'field_options' },
  appSettings: { table: 'app_settings' },
  tableSchemas: { table: 'table_schemas' },
  audit: { table: 'audit_trails' },
  audit_trails: { table: 'audit_trails' },
  irRecords: { table: 'ir_records' },
  ir_records: { table: 'ir_records' },
  foodWastage: { table: 'food_wastage_records' },
  food_wastage_records: { table: 'food_wastage_records' },
  dailyRegisterRooms: { table: 'daily_register_rooms' },
  daily_register_rooms: { table: 'daily_register_rooms' },
  dailyRegisterRecords: { table: 'daily_register_records' },
  daily_register_records: { table: 'daily_register_records' },
  newArrivals: { table: 'new_arrivals_records' },
  new_arrivals_records: { table: 'new_arrivals_records' },
  evictions: { table: 'eviction_records' },
  eviction_records: { table: 'eviction_records' },
  laundry_logs: { table: 'laundry_logs', variant: (r: any) => !isPropertyLaundry(r) },
  hot_food_logs: { table: 'hot_food_logs', variant: (r: any) => !isVendorBuffet(r) },
  passwordAudit: { table: 'password_audit_logs' },
  financeBills: { table: 'finance_bills' },
  finance_bills: { table: 'finance_bills' },
  vendorInvoices: { table: 'vendor_invoices' },
  vendor_invoices: { table: 'vendor_invoices' },
  creditCardBills: { table: 'credit_card_bills' },
  credit_card_bills: { table: 'credit_card_bills' },
  deliveryNotes: { table: 'delivery_notes' },
  delivery_notes: { table: 'delivery_notes' },
  financeApprovals: { table: 'finance_approvals' },
  finance_approvals: { table: 'finance_approvals' },
  financeVendors: { table: 'finance_vendors' },
  finance_vendors: { table: 'finance_vendors' },
  financeBillItems: { table: 'finance_bill_items' },
  finance_bill_items: { table: 'finance_bill_items' },
  financeBillAttachments: { table: 'finance_bill_attachments' },
  finance_bill_attachments: { table: 'finance_bill_attachments' },
  financeVerificationProfiles: { table: 'finance_verification_profiles' },
  finance_verification_profiles: { table: 'finance_verification_profiles' },
  financeProfileMembers: { table: 'finance_profile_members' },
  finance_profile_members: { table: 'finance_profile_members' },
  financeVerificationTasks: { table: 'finance_verification_tasks' },
  finance_verification_tasks: { table: 'finance_verification_tasks' },
  financeVerificationResponses: { table: 'finance_verification_responses' },
  finance_verification_responses: { table: 'finance_verification_responses' },
  financeRoutingRules: { table: 'finance_routing_rules' },
  finance_routing_rules: { table: 'finance_routing_rules' },
  financeApprovalRequests: { table: 'finance_approval_requests' },
  finance_approval_requests: { table: 'finance_approval_requests' },
  financeApprovalResponses: { table: 'finance_approval_responses' },
  finance_approval_responses: { table: 'finance_approval_responses' },
  financeBillQueries: { table: 'finance_bill_queries' },
  finance_bill_queries: { table: 'finance_bill_queries' },
  financeQueryResponses: { table: 'finance_query_responses' },
  finance_query_responses: { table: 'finance_query_responses' },
  financeReconciliationRecords: { table: 'finance_reconciliation_records' },
  finance_reconciliation_records: { table: 'finance_reconciliation_records' },
  financePaymentRecords: { table: 'finance_payment_records' },
  finance_payment_records: { table: 'finance_payment_records' },
  financeBillStatusHistory: { table: 'finance_bill_status_history' },
  finance_bill_status_history: { table: 'finance_bill_status_history' },
  financeWorkflowEvents: { table: 'finance_workflow_events' },
  finance_workflow_events: { table: 'finance_workflow_events' },
  welfareChecks: { table: 'welfare_checks' },
  welfare_checks: { table: 'welfare_checks' },
  foodSurveys: { table: 'food_surveys' },
  food_surveys: { table: 'food_surveys' },
  foodMealRatings: { table: 'food_meal_ratings' },
  food_meal_ratings: { table: 'food_meal_ratings' },
  roomChecks: { table: 'room_checks' },
  room_checks: { table: 'room_checks' },
  roomCheckItems: { table: 'room_check_items' },
  room_check_items: { table: 'room_check_items' },
  properties: { table: 'properties' },
  propertyRooms: { table: 'property_rooms' },
  property_rooms: { table: 'property_rooms' },
  propertyFacilities: { table: 'property_facilities' },
  property_facilities: { table: 'property_facilities' },
  propertyAssets: { table: 'property_assets' },
  property_assets: { table: 'property_assets' },
  suOnboarding: { table: 'su_onboarding' },
  su_onboarding: { table: 'su_onboarding' },
  gpRegistrations: { table: 'gp_registrations' },
  gp_registrations: { table: 'gp_registrations' },
  peepPlans: { table: 'peep_plans' },
  peep_plans: { table: 'peep_plans' },
  peepPlanHistory: { table: 'peep_plan_history' },
  peep_plan_history: { table: 'peep_plan_history' },
  suAttendance: { table: 'su_attendance_records' },
  su_attendance_records: { table: 'su_attendance_records' },
  absenceFollowups: { table: 'absence_followups' },
  absence_followups: { table: 'absence_followups' },
  roomBeds: { table: 'room_beds' },
  room_beds: { table: 'room_beds' },
  inventoryItems: { table: 'inventory_items' },
  inventory_items: { table: 'inventory_items' },
  propertyInventoryStock: { table: 'property_inventory_stock' },
  property_inventory_stock: { table: 'property_inventory_stock' },
  roomInventory: { table: 'room_inventory' },
  room_inventory: { table: 'room_inventory' },
  inventoryMovements: { table: 'inventory_movements' },
  inventory_movements: { table: 'inventory_movements' },
  roomKitTemplates: { table: 'room_kit_templates' },
  room_kit_templates: { table: 'room_kit_templates' },
  roomIssues: { table: 'room_issues' },
  room_issues: { table: 'room_issues' },
  roomActivityLog: { table: 'room_activity_log' },
  room_activity_log: { table: 'room_activity_log' },
  propertyCompliance: { table: 'property_compliance' },
  property_compliance: { table: 'property_compliance' },
  propertyDocuments: { table: 'property_documents' },
  property_documents: { table: 'property_documents' },
  propertyContacts: { table: 'property_contacts' },
  property_contacts: { table: 'property_contacts' },
  serviceUsers: { table: 'service_users' },
  service_users: { table: 'service_users' },
  suContacts: { table: 'service_user_contacts' },
  service_user_contacts: { table: 'service_user_contacts' },
  suHousehold: { table: 'service_user_household' },
  service_user_household: { table: 'service_user_household' },
  suSupport: { table: 'service_user_support' },
  service_user_support: { table: 'service_user_support' },
  suDocuments: { table: 'service_user_documents' },
  service_user_documents: { table: 'service_user_documents' },
  placements: { table: 'placements' },

  // Service User enhancements (migrations 021-024); reachable from the browser through migration 025
  suHc2: { table: 'su_hc2_details' },
  su_hc2_details: { table: 'su_hc2_details' },
  oysterCards: { table: 'oyster_cards' },
  oyster_cards: { table: 'oyster_cards' },
  oysterCardEvents: { table: 'oyster_card_events' },
  oyster_card_events: { table: 'oyster_card_events' },
  oysterTransactions: { table: 'oyster_card_transactions' },
  oyster_card_transactions: { table: 'oyster_card_transactions' },
  suMeals: { table: 'su_meal_records' },
  su_meal_records: { table: 'su_meal_records' },
  suMealHistory: { table: 'su_meal_record_history' },
  su_meal_record_history: { table: 'su_meal_record_history' },
  suEducation: { table: 'su_education_details' },
  su_education_details: { table: 'su_education_details' },
  familyGroups: { table: 'family_groups' },
  family_groups: { table: 'family_groups' },
  familyMembers: { table: 'family_members' },
  family_members: { table: 'family_members' },
  suArchiveRequests: { table: 'su_archive_requests' },
  su_archive_requests: { table: 'su_archive_requests' },
  transportFundingRequests: { table: 'transport_funding_requests' },
  transport_funding_requests: { table: 'transport_funding_requests' },
  transportFundingHistory: { table: 'transport_funding_status_history' },
  transport_funding_status_history: { table: 'transport_funding_status_history' },

  // MH Complaint Welfare, Daily Laundry, Housekeeping, and Food Consumption
  mhComplaintWelfare: { table: 'mh_complaint_welfare_checks' },
  mh_complaint_welfare_checks: { table: 'mh_complaint_welfare_checks' },
  dailyLaundry: { table: 'daily_laundry_logs' },
  daily_laundry_logs: { table: 'daily_laundry_logs' },
  housekeeping: { table: 'housekeeping_logs' },
  housekeeping_logs: { table: 'housekeeping_logs' },
  housekeepingRooms: { table: 'housekeeping_room_logs' },
  housekeeping_room_logs: { table: 'housekeeping_room_logs' },
  foodConsumption: { table: 'food_consumption_reports' },
  food_consumption_reports: { table: 'food_consumption_reports' },
  foodBoxRequests: { table: 'food_box_requests' },
  food_box_requests: { table: 'food_box_requests' },

  // HO Report Templates & Records
  hoReportTemplates: { table: 'ho_report_templates' },
  ho_report_templates: { table: 'ho_report_templates' },
  hoReportRecords: { table: 'ho_report_records' },
  ho_report_records: { table: 'ho_report_records' },
  hoReportAuditLogs: { table: 'ho_report_audit_logs' },
  ho_report_audit_logs: { table: 'ho_report_audit_logs' },

  // Service User Report History (migration 031)
  suReportHistory: { table: 'service_user_report_history' },
  service_user_report_history: { table: 'service_user_report_history' }
};
for (const t of siteRegisterTableNames()) ENTITY_TABLE_MAP[t] = { table: t };

/**
 * Runs a write and retries it without anything the live table cannot accept: a column that is not in the
 * table yet (PostgREST PGRST204, i.e. a migration is pending) or a created_by that is not a known auth user
 * (foreign key violation). Without this one missing column makes every submit for that module fail.
 */
async function writeWithSchemaFallback<R extends { error: any }>(
  table: string,
  row: Record<string, any>,
  run: (row: Record<string, any>) => PromiseLike<R>
): Promise<R> {
  const working = { ...row };
  let result = await run(working);
  for (let attempt = 0; attempt < 12 && result.error; attempt++) {
    const err = result.error;
    const msg = String(err.message || '');
    const missing = err.code === 'PGRST204' ? msg.match(/the '([^']+)' column/i)?.[1] : undefined;
    // Never drop the file store silently: a save without it would look successful but lose the upload.
    if (missing === 'attachments') {
      return { ...result, error: { ...err, message: `The ${table} table has no "attachments" column yet, so files cannot be saved. An admin must run db/migrations/002_add_attachments_columns.sql in Supabase.` } } as R;
    }
    if (missing && missing in working) {
      console.warn(`[direct write] ${table}.${missing} does not exist in the live database - saving without it. Run the pending migration.`);
      delete working[missing];
    } else if (err.code === '23503' && /created_by/i.test(`${msg} ${err.details || ''}`) && 'created_by' in working) {
      delete working.created_by;
    } else {
      break;
    }
    result = await run(working);
  }
  return result;
}

function ensureId(entity: string, record: any): any {
  if (!record || typeof record !== 'object') return record;
  if (!record.id) {
    const prefix = entity.slice(0, 4).toLowerCase();
    return { ...record, id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  }
  return record;
}

/**
 * Identical reads started while one is already in flight share its result, so a page that
 * asks for the same table from several places fetches it once.
 */
const pendingReads = new Map<string, Promise<any>>();

function shareInFlight<T>(key: string, start: () => Promise<T>): Promise<T> {
  const existing = pendingReads.get(key);
  if (existing) return existing;
  const request = start().finally(() => pendingReads.delete(key));
  pendingReads.set(key, request);
  return request;
}

export function directBatchFetchEntities(
  requests: Array<{ key: string; entity: DbEntityName; limit?: number; order?: string; eq?: Record<string, string> }>
): Promise<{ success: boolean; results: Record<string, { success: boolean; data: any[]; error?: string; tableMissing?: boolean }> }> {
  return shareInFlight(`batch:${JSON.stringify(requests)}`, () => fetchEntityBatch(requests));
}

async function fetchEntityBatch(
  requests: Array<{ key: string; entity: DbEntityName; limit?: number; order?: string; eq?: Record<string, string> }>
): Promise<{ success: boolean; results: Record<string, { success: boolean; data: any[]; error?: string; tableMissing?: boolean }> }> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, results: {} };
  }

  const results: Record<string, { success: boolean; data: any[]; error?: string; tableMissing?: boolean }> = {};

  await Promise.all(
    requests.map(async req => {
      const mapping = ENTITY_TABLE_MAP[req.entity];
      if (!mapping) {
        results[req.key] = { success: false, data: [], error: `Unknown entity: ${req.entity}` };
        return;
      }

      try {
        let query = supabase.from(mapping.table).select('*');

        if (req.eq) {
          for (const [col, val] of Object.entries(req.eq)) {
            query = query.eq(col, val);
          }
        }

        if (req.order) {
          const [col, dir] = req.order.split('.');
          query = query.order(col, { ascending: dir !== 'desc' });
        }

        const limit = req.limit && req.limit > 0 ? req.limit : 1000;
        query = query.limit(limit);

        const { data, error } = await query;

        if (error) {
          results[req.key] = {
            success: false,
            data: [],
            error: error.message,
            tableMissing: error.code === '42P01' || error.code === 'PGRST205'
          };
          return;
        }

        let rows = Array.isArray(data) ? data : [];
        if (mapping.variant) {
          rows = rows.filter(mapping.variant);
        }

        rows = await applyLifecycleFilters(supabase, mapping.table, rows);

        const mappedData = rows.map(r => fromDatabaseRow(mapping.table, r));
        results[req.key] = { success: true, data: mappedData };
      } catch (err: any) {
        results[req.key] = { success: false, data: [], error: err?.message || String(err) };
      }
    })
  );

  const hasAnySuccess = Object.values(results).some(r => r.success);
  return { success: hasAnySuccess, results };
}

/** Archived / deleted sites; empty when migration 028 is not installed. Used to hide their Property Management rows. */
async function loadInactiveSiteKeys(supabase: any): Promise<Set<string>> {
  try {
    const { data, error } = await supabase.from('sites').select('id, name').in('lifecycle_state', ['Archived', 'Deleted']);
    return error ? new Set<string>() : inactiveSiteKeys(data);
  } catch {
    return new Set<string>();
  }
}

/** Active rows only for the lifecycle tables; Property Management rows follow their site's state. */
async function applyLifecycleFilters(supabase: any, table: string, rows: any[]): Promise<any[]> {
  if (table === 'sites' || table === 'profiles') return rows.filter(isActiveRecord);
  if (table === 'properties') {
    const keys = await loadInactiveSiteKeys(supabase);
    return rows.filter(r => !belongsToInactiveSite(r, keys));
  }
  return rows;
}

export function directFetchEntityRecords<T = any>(
  entity: DbEntityName,
  options: { limit?: number; order?: string; eq?: Record<string, string> } = {}
): Promise<{ success: boolean; data: T[]; error?: string; status?: number; tableMissing?: boolean }> {
  return shareInFlight(`records:${entity}:${JSON.stringify(options)}`, () => fetchEntityRecords<T>(entity, options));
}

async function fetchEntityRecords<T>(
  entity: DbEntityName,
  options: { limit?: number; order?: string; eq?: Record<string, string> }
): Promise<{ success: boolean; data: T[]; error?: string; status?: number; tableMissing?: boolean }> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, data: [], error: 'Supabase client not initialized' };
  }

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) {
    return { success: false, data: [], error: `Unknown entity: ${entity}` };
  }

  try {
    let query = supabase.from(mapping.table).select('*');

    if (options.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        query = query.eq(col, val);
      }
    }

    if (options.order) {
      const [col, dir] = options.order.split('.');
      query = query.order(col, { ascending: dir !== 'desc' });
    }

    if (options.limit) {
      query = query.limit(options.limit);
    }

    const { data, error, status } = await query;

    if (error) {
      return {
        success: false,
        data: [],
        error: error.message,
        status,
        tableMissing: error.code === '42P01' || error.code === 'PGRST205'
      };
    }

    let rows = Array.isArray(data) ? data : [];
    if (mapping.variant) {
      rows = rows.filter(mapping.variant);
    }

    // Archived and deleted users / properties are not part of the active lists.
    rows = await applyLifecycleFilters(supabase, mapping.table, rows);

    const mapped = rows.map(r => fromDatabaseRow(mapping.table, r) as T);
    return { success: true, data: mapped };
  } catch (err: any) {
    return { success: false, data: [], error: err?.message || String(err) };
  }
}

export async function directSaveEntityRecord<T = any>(
  entity: DbEntityName,
  record: T,
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<WriteResult<T>> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) return { success: false, error: `Unknown entity: ${entity}` };

  try {
    const recordWithId = ensureId(entity, record);
    const dbRow = toDatabaseRow(mapping.table, recordWithId, activeUser?.userId);

    const { data, error, status } = await writeWithSchemaFallback(mapping.table, dbRow, row =>
      supabase.from(mapping.table).upsert(row, { onConflict: 'id' }).select().single()
    );

    if (error) {
      return { success: false, error: error.message, status, tableMissing: error.code === '42P01' || error.code === 'PGRST205' };
    }

    const saved = fromDatabaseRow(mapping.table, data) as T;

    // Direct audit recording
    await recordDirectAudit('CREATE', entity, recordWithId, audit, activeUser);

    return { success: true, record: saved };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

export async function directUpdateEntityRecord<T = any>(
  entity: DbEntityName,
  id: string,
  record: Partial<T>,
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<WriteResult<T>> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) return { success: false, error: `Unknown entity: ${entity}` };

  try {
    // Read existing record to safely merge all fields
    let targetId = id;
    let { data: existing } = await supabase.from(mapping.table).select('*').eq('id', id).maybeSingle();

    if (!existing && mapping.table === 'sites') {
      const siteName = (record as any)?.name || (record as any)?.siteName;
      if (siteName) {
        const { data: byName } = await supabase.from('sites').select('*').ilike('name', siteName).maybeSingle();
        if (byName) {
          existing = byName;
          targetId = byName.id;
        }
      }
    }

    const existingMapped = existing ? fromDatabaseRow(mapping.table, existing) : {};

    // Full merge: existing fields + incoming changes — ensures data JSONB has the complete record
    const fullRecord = { ...existingMapped, ...record, id: targetId };

    const dbRow = toDatabaseRow(mapping.table, fullRecord, activeUser?.userId);
    delete dbRow.id;
    delete dbRow.created_by;
    delete dbRow.created_at;

    let { data, error, status } = await writeWithSchemaFallback(mapping.table, dbRow, row =>
      supabase.from(mapping.table).update(row).eq('id', targetId).select().maybeSingle()
    );

    // A conflict (HTTP 409 / 23xxx) on the full-row rewrite: retry touching only the fields that changed, so a
    // stale or invalid value elsewhere in the row (unique reference, foreign key) cannot block the change.
    if (error && (status === 409 || /^23/.test(String(error.code || '')))) {
      const patch = toDatabaseRow(mapping.table, { ...record, id: targetId }, activeUser?.userId);
      const touched: Record<string, any> = {};
      const changedColumns = new Set(Object.keys(toDatabaseRow(mapping.table, { ...record }, null)));
      for (const k of changedColumns) if (k in patch && !['id', 'created_by', 'created_at', 'data'].includes(k)) touched[k] = patch[k];
      if (Object.keys(touched).length > 0) {
        console.warn(`[direct update] ${mapping.table} full-row update conflicted (${error.message}); retrying changed columns only.`);
        const retry = await writeWithSchemaFallback(mapping.table, touched, row =>
          supabase.from(mapping.table).update(row).eq('id', targetId).select().maybeSingle()
        );
        if (!retry.error) { data = retry.data; error = null as any; status = retry.status; }
        else { error = retry.error; status = retry.status; }
      }
    }

    if (error) {
      const detail = [error.message, (error as any).details, (error as any).hint].filter(Boolean).join(' - ');
      return { success: false, error: detail, status };
    }

    // If the update matched 0 rows (id not found in DB), try to upsert the full record instead
    if (!data) {
      const upsertRow = toDatabaseRow(mapping.table, fullRecord, activeUser?.userId);
      const { data: upserted, error: upsertErr } = await writeWithSchemaFallback(mapping.table, upsertRow, row =>
        supabase.from(mapping.table).upsert(row, { onConflict: 'id' }).select().maybeSingle()
      );
      if (upsertErr) {
        return { success: false, error: upsertErr.message };
      }
      const saved = upserted ? fromDatabaseRow(mapping.table, upserted) as T : fullRecord as T;
      await recordDirectAudit('UPDATE', entity, { id, ...record }, audit, activeUser);
      return { success: true, record: saved };
    }

    const updated = fromDatabaseRow(mapping.table, data) as T;
    await recordDirectAudit('UPDATE', entity, { id, ...record }, audit, activeUser);

    return { success: true, record: updated };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

export async function directDeleteEntityRecord(
  entity: DbEntityName,
  id: string,
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<WriteResult> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) return { success: false, error: `Unknown entity: ${entity}` };

  try {
    if (mapping.table === 'sites') {
      // Recoverable delete (the database refuses a hard delete from the browser).
      const { error: rpcError } = await supabase.rpc('lifecycle_apply_self', { p_entity: 'properties', p_id: id, p_action: 'delete', p_reason: null });
      if (rpcError) return { success: false, error: rpcError.message };
      return { success: true };
    }
    const { data, error, status } = await supabase.from(mapping.table).delete().eq('id', id).select('id');
    if (error) return { success: false, error: error.message, status };
    // A row-level-security policy can refuse a delete without an error (0 rows removed). Only report success when the row is gone.
    if (!data || data.length === 0) {
      const still = await supabase.from(mapping.table).select('id').eq('id', id).limit(1);
      if (!still.error && (still.data || []).length > 0) return { success: false, error: 'The record was not deleted: the database refused the delete (permission).', status: 403 };
    }

    await recordDirectAudit('DELETE', entity, { id }, audit, activeUser);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

export async function directBulkSaveEntityRecords<T = any>(
  entity: DbEntityName,
  records: T[],
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<{ success: boolean; count?: number; error?: string; status?: number; tableMissing?: boolean }> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) return { success: false, error: `Unknown entity: ${entity}` };

  try {
    const rows = records.map(r => {
      const withId = ensureId(entity, r);
      return toDatabaseRow(mapping.table, withId, activeUser?.userId);
    });

    const { data, error, status } = await supabase
      .from(mapping.table)
      .upsert(rows, { onConflict: 'id' })
      .select('id');

    if (error) {
      return { success: false, error: error.message, status, tableMissing: error.code === '42P01' || error.code === 'PGRST205' };
    }

    await recordDirectAudit('UPDATE', entity, { count: rows.length }, audit, activeUser);
    return { success: true, count: Array.isArray(data) ? data.length : rows.length };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

export async function directBulkDeleteEntityRecords(
  entity: DbEntityName,
  ids: string[],
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<{ success: boolean; deleted?: number; error?: string; status?: number }> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const mapping = ENTITY_TABLE_MAP[entity];
  if (!mapping) return { success: false, error: `Unknown entity: ${entity}` };

  try {
    if (mapping.table === 'sites') {
      for (const id of ids) {
        const { error: rpcError } = await supabase.rpc('lifecycle_apply_self', { p_entity: 'properties', p_id: id, p_action: 'delete', p_reason: null });
        if (rpcError) return { success: false, error: rpcError.message };
      }
      return { success: true, deleted: ids.length };
    }
    const { data: removed, error, status } = await supabase.from(mapping.table).delete().in('id', ids).select('id');
    if (error) return { success: false, error: error.message, status };
    if ((removed || []).length < ids.length) {
      const gone = new Set((removed || []).map((r: any) => r.id));
      const left = await supabase.from(mapping.table).select('id').in('id', ids.filter(i => !gone.has(i)));
      if (!left.error && (left.data || []).length > 0) return { success: false, error: `${left.data!.length} record(s) were not deleted: the database refused the delete (permission).`, status: 403 };
    }

    await recordDirectAudit('DELETE', entity, { count: ids.length, ids }, audit, activeUser);
    return { success: true, deleted: ids.length };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

export async function directGetDbStatus(): Promise<{
  connected: boolean;
  live: boolean;
  mode: 'supabase-cloud' | 'offline';
  message?: string;
  url?: string;
  totalPages?: number;
  connectedPages?: number;
  error?: string;
}> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { connected: false, live: false, mode: 'offline', error: 'Database client is not initialized' };
  }

  try {
    const { count, error } = await supabase.from('sites').select('*', { count: 'exact', head: true });
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return {
          connected: true,
          live: true,
          mode: 'supabase-cloud',
          message: 'Connected to Cloud Database, but tables need to be created. Please initialize database schema.'
        };
      }
      return { connected: false, live: false, mode: 'offline', error: error.message };
    }

    return {
      connected: true,
      live: true,
      mode: 'supabase-cloud',
      message: `Connected directly to Cloud Database (${count ?? 0} sites verified).`,
      totalPages: 45,
      connectedPages: 45,
      url: (import.meta as any).env?.VITE_SUPABASE_URL || 'https://kxikojvpcyprfbyxsdaa.supabase.co'
    };
  } catch (err: any) {
    return { connected: false, live: false, mode: 'offline', error: err?.message || String(err) };
  }
}

export async function recordDirectAudit(
  defaultAction: 'CREATE' | 'UPDATE' | 'DELETE',
  entity: string,
  record: any,
  audit?: AuditDescriptor,
  activeUser?: AuditUserContext | null
): Promise<void> {
  if (entity === 'audit' || entity === 'audit_trails') return;
  // Checklist lines are part of their room check, which is audited itself.
  if (entity === 'roomCheckItems' || entity === 'room_check_items') return;
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return;

  try {
    const action = audit?.action || defaultAction;
    const details = audit?.details || `${action} ${entity} ${record?.id ? `[${record.id}]` : ''}`.trim();
    const auditRow = toDatabaseRow('audit_trails', {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      user: activeUser?.userName || activeUser?.userEmail || 'Staff',
      userId: activeUser?.userId || null,
      role: activeUser?.role || 'Staff',
      action,
      details,
      site: audit?.site || activeUser?.site || 'All Sites',
      module: audit?.module || entity,
      entityType: entity,
      entityId: record?.id ? String(record.id) : undefined,
      targetItem: audit?.targetItem || (record?.id ? String(record.id) : undefined)
    });

    await supabase.from('audit_trails').insert(auditRow);
  } catch {
    // Non-blocking audit failure
  }
}
