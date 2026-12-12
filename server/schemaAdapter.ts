import { siteRegisterFieldSpecs, siteRegisterFileFields } from '../src/config/siteRegisterTables.ts';
/**
 * Schema Adapter for the SD Operations Supabase database.
 *
 * Converts between frontend application records and database rows.
 *
 * Every data table carries two representations of a record:
 *   - typed columns (su_name, site, status ...) for reporting, indexing and SQL;
 *   - a `data` JSONB column holding the complete application record.
 *
 * Reads prefer `data`, so every field a page submits - including fields added
 * later and administrator-defined custom columns - survives a round trip
 * (BUG-023). Rows written before the `data` column existed have it NULL and
 * are read back through the typed-column mapping instead.
 *
 * CANONICAL TABLES ONLY: laundry_logs (not laundry_records), hot_food_logs
 * (not food_records), audit_trails (not audit_logs).
 */

type ColType = 'text' | 'int' | 'num' | 'bool' | 'json';

/**
 * Typed-column mapping for tables whose records map field-for-field onto
 * columns: [frontend field, column, type].
 */
export const FIELD_SPECS: Record<string, Array<[string, string, ColType]>> = {
  public_transport_records: [
    ['approvalUrn', 'approval_urn', 'text'],
    ['suNames', 'su_names', 'text'],
    ['suIds', 'su_ids', 'json'],
    ['portRefs', 'port_refs', 'text'],
    ['accommodationAddress', 'accommodation_address', 'text'],
    ['siteName', 'site_name', 'text'],
    ['appointmentDate', 'appointment_date', 'text'],
    ['appointmentTime', 'appointment_time', 'text'],
    ['appointmentLocation', 'appointment_location', 'text'],
    ['distanceMiles', 'distance_miles', 'num'],
    ['modeOfTransport', 'mode_of_transport', 'text'],
    ['exceptionalCircumstances', 'exceptional_circumstances', 'text'],
    ['status', 'status', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  transport_feedback: [
    ['suId', 'su_id', 'text'],
    ['suName', 'su_name', 'text'],
    ['suReference', 'su_reference', 'text'],
    ['siteName', 'site_name', 'text'],
    ['reportingPerson', 'reporting_person', 'text'],
    ['transportType', 'transport_type', 'text'],
    ['pickupLocation', 'pickup_location', 'text'],
    ['dropLocation', 'drop_location', 'text'],
    ['travelDate', 'travel_date', 'text'],
    ['travelTime', 'travel_time', 'text'],
    ['issueCategory', 'issue_category', 'text'],
    ['issueDescription', 'issue_description', 'text'],
    ['impactLevel', 'impact_level', 'text'],
    ['impactExplanation', 'impact_explanation', 'text'],
    ['isResolved', 'is_resolved', 'bool'],
    ['resolutionComments', 'resolution_comments', 'text'],
    ['resolvedAt', 'resolved_at', 'text'],
    ['resolvedBy', 'resolved_by', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  transport_challenges: [
    ['siteName', 'site_name', 'text'],
    ['siteManager', 'site_manager', 'text'],
    ['reportingPeriod', 'reporting_period', 'text'],
    ['guidanceShared', 'guidance_shared', 'bool'],
    ['trackerInUse', 'tracker_in_use', 'bool'],
    ['publicTransportDefault', 'public_transport_default', 'bool'],
    ['taxiRestricted', 'taxi_restricted', 'bool'],
    ['ptJourneysCount', 'pt_journeys_count', 'int'],
    ['taxiRequestsRaised', 'taxi_requests_raised', 'int'],
    ['taxiRequestsApproved', 'taxi_requests_approved', 'int'],
    ['taxiRequestsDeclined', 'taxi_requests_declined', 'int'],
    ['siteChallenges', 'site_challenges', 'text'],
    ['commonIssues', 'common_issues', 'text'],
    ['teamFeedback', 'team_feedback', 'text'],
    ['hasSgConcerns', 'has_sg_concerns', 'bool'],
    ['sgDetails', 'sg_details', 'text'],
    ['comments', 'comments', 'text'],
  ],
  transport_funding_requests: [
    ['siteName', 'site_name', 'text'],
    ['suId', 'su_id', 'text'],
    ['mainAppRef', 'main_app_ref', 'text'],
    ['mainAppInitials', 'main_app_initials', 'text'],
    ['groupMember', 'group_member', 'text'],
    ['phone', 'phone', 'text'],
    ['additionalTravellersCount', 'additional_travellers_count', 'int'],
    ['additionalTravellersReason', 'additional_travellers_reason', 'text'],
    ['childrenAges', 'children_ages', 'text'],
    ['requestDatetime', 'request_datetime', 'text'],
    ['appointmentDate', 'appointment_date', 'text'],
    ['appointmentTime', 'appointment_time', 'text'],
    ['evidenceUrl', 'evidence_url', 'text'],
    ['accommodationName', 'accommodation_name', 'text'],
    ['accommodationAddress', 'accommodation_address', 'text'],
    ['accommodationPostcode', 'accommodation_postcode', 'text'],
    ['appointmentAddress', 'appointment_address', 'text'],
    ['appointmentPostcode', 'appointment_postcode', 'text'],
    ['appointmentNature', 'appointment_nature', 'text'],
    ['distanceMiles', 'distance_miles', 'num'],
    ['totalCost', 'total_cost', 'num'],
    ['transportMethod', 'transport_method', 'text'],
    ['hasAspen', 'has_aspen', 'bool'],
    ['ticketsRequired', 'tickets_required', 'int'],
    ['exceptionalCriteria', 'exceptional_criteria', 'text'],
    ['exceptionalDetails', 'exceptional_details', 'text'],
    ['status', 'status', 'text'],
    ['hoInitials', 'ho_initials', 'text'],
    ['decision', 'decision', 'text'],
    ['rejectionReason', 'rejection_reason', 'text'],
    ['approvedTransportMethod', 'approved_transport_method', 'text'],
    ['paymentAmount', 'payment_amount', 'num'],
    ['journeyUrn', 'journey_urn', 'text'],
    ['approvedBy', 'approved_by', 'text'],
    ['approvalDate', 'approval_date', 'text'],
    ['internalComments', 'internal_comments', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
    ['oysterCardId', 'oyster_card_id', 'text'],
    // workflow columns (migration 022): written only by the approval workflow
    ['requestedById', 'requested_by_id', 'text'],
    ['requestedBy', 'requested_by', 'text'],
    ['submittedAt', 'submitted_at', 'text'],
    ['reviewedBy', 'reviewed_by', 'text'],
    ['reviewedAt', 'reviewed_at', 'text'],
    ['issuedBy', 'issued_by', 'text'],
    ['issuedAt', 'issued_at', 'text'],
    ['completedAt', 'completed_at', 'text'],
    ['completionNotes', 'completion_notes', 'text'],
  ],
  transport_funding_status_history: [
    ['requestId', 'request_id', 'text'],
    ['fromStatus', 'from_status', 'text'],
    ['toStatus', 'to_status', 'text'],
    ['note', 'note', 'text'],
    ['changedById', 'changed_by_id', 'text'],
    ['changedBy', 'changed_by', 'text'],
    ['changedRole', 'changed_role', 'text'],
    ['changedAt', 'changed_at', 'text'],
  ],
  transport_room_move_requests: [
    ['suId', 'su_id', 'text'],
    ['occupantName', 'occupant_name', 'text'],
    ['requestId', 'request_id', 'text'],
    ['siteName', 'site_name', 'text'],
    ['currentRoom', 'current_room', 'text'],
    ['newRoom', 'new_room', 'text'],
    ['occupantRef', 'occupant_ref', 'text'],
    ['requestingStaff', 'requesting_staff', 'text'],
    ['requestDate', 'request_date', 'text'],
    ['requestedMoveDate', 'requested_move_date', 'text'],
    ['preferredTransportTime', 'preferred_transport_time', 'text'],
    ['peopleCount', 'people_count', 'int'],
    ['bagsCount', 'bags_count', 'int'],
    ['transportRequired', 'transport_required', 'bool'],
    ['transportType', 'transport_type', 'text'],
    ['moveReason', 'move_reason', 'text'],
    ['accessibilityRequirements', 'accessibility_requirements', 'text'],
    ['supportRequired', 'support_required', 'text'],
    ['estimatedCost', 'estimated_cost', 'num'],
    ['approvalRequired', 'approval_required', 'bool'],
    ['approvalStatus', 'approval_status', 'text'],
    ['assignedTransport', 'assigned_transport', 'text'],
    ['completionStatus', 'completion_status', 'text'],
    ['completionDate', 'completion_date', 'text'],
    ['staffComments', 'staff_comments', 'text'],
    ['notes', 'notes', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  compliance_records: [
    ['srNo', 'sr_no', 'int'],
    ['complianceType', 'compliance_type', 'text'],
    ['contractorName', 'contractor_name', 'text'],
    ['contractorKeyContact', 'contractor_key_contact', 'text'],
    ['contractorEmail', 'contractor_email', 'text'],
    ['issuedDate', 'issued_date', 'text'],
    ['expiryDate', 'expiry_date', 'text'],
    ['status', 'status', 'text'],
    ['actionTaken', 'action_taken', 'text'],
    ['previousContractor', 'previous_contractor', 'text'],
    ['siteName', 'site_name', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  gp_appointments: [
    ['roomNo', 'room_no', 'text'],
    ['portReference', 'port_reference', 'text'],
    ['referralSentOn', 'referral_sent_on', 'text'],
    ['appointmentDate', 'appointment_date', 'text'],
    ['timeOfGp', 'time_of_gp', 'text'],
    ['comments', 'comments', 'text'],
    ['status', 'status', 'text'],
    ['siteName', 'site_name', 'text'],
    ['suName', 'su_name', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  rfa_welfare_checks: [
    ['date', 'date', 'text'],
    ['siteName', 'site_name', 'text'],
    ['roomOrFlatNo', 'room_or_flat_no', 'text'],
    ['name', 'name', 'text'],
    ['dob', 'dob', 'text'],
    ['group', 'group_name', 'text'],
    ['gender', 'gender', 'text'],
    ['portOrNassRef', 'port_or_nass_ref', 'text'],
    ['vulnerability', 'vulnerability', 'text'],
    ['actionTaken', 'action_taken', 'text'],
    ['mhTicket', 'mh_ticket', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  dispersal_records: [
    ['sno', 'sno', 'int'],
    ['siteName', 'site_name', 'text'],
    ['typeOfDispersal', 'type_of_dispersal', 'text'],
    ['dateReceived', 'date_received', 'text'],
    ['suPortNassRef', 'su_port_nass_ref', 'text'],
    ['reasonForDeparture', 'reason_for_departure', 'text'],
    ['flatRoomNumber', 'flat_room_number', 'text'],
    ['dispersalDate', 'dispersal_date', 'text'],
    ['dateLetterHandedToSu', 'date_letter_handed_to_su', 'text'],
    ['iaExitBriefingCompleted', 'ia_exit_briefing_completed', 'text'],
    ['hoDispersalLetterReceived', 'ho_dispersal_letter_received', 'text'],
    ['travelled', 'travelled', 'text'],
    ['dateLeftProperty', 'date_left_property', 'text'],
    ['incidentWarningCompleted', 'incident_warning_completed', 'text'],
    ['reasonFailedToTravel', 'reason_failed_to_travel', 'text'],
    ['secondDispersalDate', 'second_dispersal_date', 'text'],
    ['dateSecondLetterHanded', 'date_second_letter_handed', 'text'],
    ['secondIaExitBriefingCompleted', 'second_ia_exit_briefing_completed', 'text'],
    ['secondDispersalTravelled', 'second_dispersal_travelled', 'text'],
    ['secondDateLeftProperty', 'second_date_left_property', 'text'],
    ['secondIncidentWarningCompleted', 'second_incident_warning_completed', 'text'],
    ['reasonFailedToTravelSecond', 'reason_failed_to_travel_second', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  booklet_collections: [
    ['hotelName', 'hotel_name', 'text'],
    ['agentName', 'agent_name', 'text'],
    ['bookletType', 'booklet_type', 'text'],
    ['language', 'language', 'text'],
    ['numberForCollection', 'number_for_collection', 'int'],
    ['collectedBooklets', 'collected_booklets', 'int'],
    ['bookletsReceived', 'booklets_received', 'int'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['lastUpdated', 'last_updated', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  vcs_agencies: [
    ['hotelName', 'hotel_name', 'text'],
    ['agencyName', 'agency_name', 'text'],
    ['category', 'category', 'text'],
    ['servicesProvided', 'services_provided', 'text'],
    ['contactPerson', 'contact_person', 'text'],
    ['contactNumber', 'contact_number', 'text'],
    ['email', 'email', 'text'],
    ['address', 'address', 'text'],
    ['notes', 'notes', 'text'],
    ['isVerified', 'is_verified', 'bool'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  field_options: [
    ['category', 'category', 'text'],
    ['label', 'label', 'text'],
    ['value', 'value', 'text'],
    ['color', 'color', 'text'],
    ['description', 'description', 'text'],
    ['isActive', 'is_active', 'bool'],
    ['isSystem', 'is_system', 'bool'],
    ['order', 'sort_order', 'int'],
  ],
  role_permissions: [
    ['role', 'role', 'text'],
    ['canViewAllProperties', 'can_view_all_properties', 'bool'],
    ['canCreateRecords', 'can_create_records', 'bool'],
    ['canEditRecords', 'can_edit_records', 'bool'],
    ['canDeleteRecords', 'can_delete_records', 'bool'],
    ['canArchiveRestore', 'can_archive_restore', 'bool'],
    ['canExportData', 'can_export_data', 'bool'],
    ['canManageProperties', 'can_manage_properties', 'bool'],
    ['canManageFiles', 'can_manage_files', 'bool'],
    ['canManageUsers', 'can_manage_users', 'bool'],
    ['canManageSettings', 'can_manage_settings', 'bool'],
    ['canManageFinance', 'can_manage_finance', 'bool'],
    ['canManageSuUsers', 'can_manage_su_users', 'bool'],
  ],
  app_settings: [
    ['value', 'value', 'json'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  table_schemas: [
    ['moduleKey', 'module_key', 'text'],
    ['columns', 'columns', 'json'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  ir_records: [
    ['site', 'site', 'text'],
    ['date', 'date', 'text'],
    ['suName', 'su_name', 'text'],
    ['portRef', 'port_ref', 'text'],
    ['irSummary', 'ir_summary', 'text'],
    ['incidentTime', 'incident_time', 'text'],
    ['witnesses', 'witnesses', 'text'],
    ['followUp', 'follow_up', 'text'],
    ['followUpDate', 'follow_up_date', 'text'],
    ['followUpBy', 'follow_up_by', 'text'],
    ['updates', 'updates', 'text'],
    ['updatesDate', 'updates_date', 'text'],
    ['updatesBy', 'updates_by', 'text'],
    ['inFor1stReview', 'in_for_1st_review', 'text'],
    ['ct1stReview', 'ct_1st_review', 'text'],
    ['inFor2ndReview', 'in_for_2nd_review', 'text'],
    ['ct2ndReview', 'ct_2nd_review', 'text'],
    ['submittedToCrh', 'submitted_to_crh', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  food_wastage_records: [
    ['site', 'site', 'text'],
    ['date', 'date', 'text'],
    ['mealType', 'meal_type', 'text'],
    ['foodWastage', 'food_wastage', 'text'],
    ['quantity', 'quantity', 'text'],
    ['unit', 'unit', 'text'],
    ['items', 'items', 'json'],
    ['comments', 'comments', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  daily_register_rooms: [
    ['hotel', 'hotel', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['floor', 'floor', 'text'],
    ['roomType', 'room_type', 'text'],
    ['currentMaxOccupancy', 'current_max_occupancy', 'int'],
    ['currentOccupancy', 'current_occupancy', 'int'],
    ['suCohort', 'su_cohort', 'text'],
    ['bedspacesAvailable', 'bedspaces_available', 'int'],
    ['voidBedspaces', 'void_bedspaces', 'int'],
    ['voidReason', 'void_reason', 'text'],
    ['sizeSqm', 'size_sqm', 'num'],
    ['maxRoomType', 'max_room_type', 'text'],
    ['potentialMaxCapacity', 'potential_max_capacity', 'int'],
    ['stepsToIncreaseCapacity', 'steps_to_increase_capacity', 'text'],
    ['roomCategory', 'room_category', 'text'],
    ['interconnectGroup', 'interconnect_group', 'text'],
    ['date', 'date', 'text'],
    ['attachments', 'attachments', 'json'],
  ],
  daily_register_records: [
    ['hotel', 'hotel', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['floor', 'floor', 'text'],
    ['roomMakeup', 'room_makeup', 'text'],
    ['singleBed', 'single_bed', 'int'],
    ['doubleBed', 'double_bed', 'int'],
    ['singleBunk', 'single_bunk', 'int'],
    ['doubleBunk', 'double_bunk', 'int'],
    ['cot', 'cot', 'int'],
    ['suMakeup', 'su_makeup', 'text'],
    ['portRef', 'port_ref', 'text'],
    ['name', 'name', 'text'],
    ['checkInDate', 'check_in_date', 'text'],
    ['contactNo', 'contact_no', 'text'],
    ['email', 'email', 'text'],
    ['dob', 'dob', 'text'],
    ['age', 'age', 'int'],
    ['ageGroup', 'age_group', 'text'],
    ['nationality', 'nationality', 'text'],
    ['language', 'language', 'text'],
    ['gender', 'gender', 'text'],
    ['aspenCard', 'aspen_card', 'text'],
    ['suComments', 'su_comments', 'text'],
    ['availableToBook', 'available_to_book', 'text'],
    ['isVoid', 'is_void', 'text'],
    ['voidReason', 'void_reason', 'text'],
    ['maintenanceDateFrom', 'maintenance_date_from', 'text'],
    ['allocationToBeReviewed', 'allocation_to_be_reviewed', 'text'],
    ['occupied', 'occupied', 'text'],
    ['registerDate', 'register_date', 'text'],
    ['dailyOccupancy', 'daily_occupancy', 'json'],
    ['attachments', 'attachments', 'json'],
  ],
  new_arrivals_records: [
    ['portReference', 'port_reference', 'text'],
    ['name', 'name', 'text'],
    ['dob', 'dob', 'text'],
    ['country', 'country', 'text'],
    ['language', 'language', 'text'],
    ['contactNumber', 'contact_number', 'text'],
    ['hotel', 'hotel', 'text'],
    ['room', 'room', 'text'],
    ['email', 'email', 'text'],
    ['aspenCard', 'aspen_card', 'text'],
    ['checkInDate', 'check_in_date', 'text'],
    ['status', 'status', 'text'],
    ['attachments', 'attachments', 'json'],
  ],
  eviction_records: [
    ['hotel', 'hotel', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['portRef', 'port_ref', 'text'],
    ['suName', 'su_name', 'text'],
    ['noticeDate', 'notice_date', 'text'],
    ['evictionDate', 'eviction_date', 'text'],
    ['evictionReason', 'eviction_reason', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['attachments', 'attachments', 'json'],
  ],
  finance_bills: [
    ['organizationId', 'organization_id', 'text'],
    ['siteId', 'site_id', 'text'],
    ['site', 'site_id', 'text'],
    ['vendorId', 'vendor_id', 'text'],
    ['billNumber', 'bill_number', 'text'],
    ['billType', 'bill_type', 'text'],
    ['billDate', 'bill_date', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['receivedDate', 'received_date', 'text'],
    ['currency', 'currency', 'text'],
    ['subtotal', 'subtotal', 'num'],
    ['taxAmount', 'tax_amount', 'num'],
    ['totalAmount', 'total_amount', 'num'],
    ['status', 'status', 'text'],
    ['paymentStatus', 'payment_status', 'text'],
    ['paymentReference', 'payment_reference', 'text'],
    ['paymentMethod', 'payment_method', 'text'],
    ['paidAt', 'paid_at', 'text'],
    ['description', 'description', 'text'],
    ['purchaseReference', 'purchase_reference', 'text'],
    ['poReference', 'po_reference', 'text'],
    ['disputeReason', 'dispute_reason', 'text'],
    ['notes', 'notes', 'text'],
    ['internalReference', 'internal_reference', 'text'],
    ['rejectionReason', 'rejection_reason', 'text'],
    ['rejectedAt', 'rejected_at', 'text'],
    ['rejectedBy', 'rejected_by', 'text'],
    ['finalApprovedBy', 'final_approved_by', 'text'],
    ['finalApprovedAt', 'final_approved_at', 'text'],
    ['submittedBy', 'submitted_by', 'text'],
    ['submittedAt', 'submitted_at', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  vendor_invoices: [
    ['organizationId', 'organization_id', 'text'],
    ['siteId', 'site_id', 'text'],
    ['site', 'site_id', 'text'],
    ['vendorId', 'vendor_id', 'text'],
    ['billNumber', 'bill_number', 'text'],
    ['billType', 'bill_type', 'text'],
    ['billDate', 'bill_date', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['receivedDate', 'received_date', 'text'],
    ['currency', 'currency', 'text'],
    ['subtotal', 'subtotal', 'num'],
    ['taxAmount', 'tax_amount', 'num'],
    ['totalAmount', 'total_amount', 'num'],
    ['status', 'status', 'text'],
    ['paymentStatus', 'payment_status', 'text'],
    ['paymentReference', 'payment_reference', 'text'],
    ['paymentMethod', 'payment_method', 'text'],
    ['paidAt', 'paid_at', 'text'],
    ['description', 'description', 'text'],
    ['purchaseReference', 'purchase_reference', 'text'],
    ['poReference', 'po_reference', 'text'],
    ['disputeReason', 'dispute_reason', 'text'],
    ['notes', 'notes', 'text'],
    ['internalReference', 'internal_reference', 'text'],
    ['rejectionReason', 'rejection_reason', 'text'],
    ['rejectedAt', 'rejected_at', 'text'],
    ['rejectedBy', 'rejected_by', 'text'],
    ['finalApprovedBy', 'final_approved_by', 'text'],
    ['finalApprovedAt', 'final_approved_at', 'text'],
    ['submittedBy', 'submitted_by', 'text'],
    ['submittedAt', 'submitted_at', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  credit_card_bills: [
    ['organizationId', 'organization_id', 'text'],
    ['siteId', 'site_id', 'text'],
    ['site', 'site_id', 'text'],
    ['vendorId', 'vendor_id', 'text'],
    ['billNumber', 'bill_number', 'text'],
    ['billType', 'bill_type', 'text'],
    ['billDate', 'bill_date', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['receivedDate', 'received_date', 'text'],
    ['currency', 'currency', 'text'],
    ['subtotal', 'subtotal', 'num'],
    ['taxAmount', 'tax_amount', 'num'],
    ['totalAmount', 'total_amount', 'num'],
    ['status', 'status', 'text'],
    ['paymentStatus', 'payment_status', 'text'],
    ['paymentReference', 'payment_reference', 'text'],
    ['paymentMethod', 'payment_method', 'text'],
    ['paidAt', 'paid_at', 'text'],
    ['description', 'description', 'text'],
    ['purchaseReference', 'purchase_reference', 'text'],
    ['poReference', 'po_reference', 'text'],
    ['disputeReason', 'dispute_reason', 'text'],
    ['notes', 'notes', 'text'],
    ['internalReference', 'internal_reference', 'text'],
    ['rejectionReason', 'rejection_reason', 'text'],
    ['rejectedAt', 'rejected_at', 'text'],
    ['rejectedBy', 'rejected_by', 'text'],
    ['finalApprovedBy', 'final_approved_by', 'text'],
    ['finalApprovedAt', 'final_approved_at', 'text'],
    ['submittedBy', 'submitted_by', 'text'],
    ['submittedAt', 'submitted_at', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  delivery_notes: [
    ['organizationId', 'organization_id', 'text'],
    ['siteId', 'site_id', 'text'],
    ['site', 'site_id', 'text'],
    ['vendorId', 'vendor_id', 'text'],
    ['billNumber', 'bill_number', 'text'],
    ['billType', 'bill_type', 'text'],
    ['billDate', 'bill_date', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['receivedDate', 'received_date', 'text'],
    ['currency', 'currency', 'text'],
    ['subtotal', 'subtotal', 'num'],
    ['taxAmount', 'tax_amount', 'num'],
    ['totalAmount', 'total_amount', 'num'],
    ['status', 'status', 'text'],
    ['paymentStatus', 'payment_status', 'text'],
    ['paymentReference', 'payment_reference', 'text'],
    ['paymentMethod', 'payment_method', 'text'],
    ['paidAt', 'paid_at', 'text'],
    ['description', 'description', 'text'],
    ['purchaseReference', 'purchase_reference', 'text'],
    ['poReference', 'po_reference', 'text'],
    ['disputeReason', 'dispute_reason', 'text'],
    ['notes', 'notes', 'text'],
    ['internalReference', 'internal_reference', 'text'],
    ['rejectionReason', 'rejection_reason', 'text'],
    ['rejectedAt', 'rejected_at', 'text'],
    ['rejectedBy', 'rejected_by', 'text'],
    ['finalApprovedBy', 'final_approved_by', 'text'],
    ['finalApprovedAt', 'final_approved_at', 'text'],
    ['submittedBy', 'submitted_by', 'text'],
    ['submittedAt', 'submitted_at', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  welfare_checks: [
    ['siteId', 'site_id', 'text'],
    ['siteName', 'site_name', 'text'],
    ['serviceUserId', 'service_user_id', 'text'],
    ['portReference', 'port_reference', 'text'],
    ['flatNumber', 'flat_number', 'text'],
    ['officerId', 'officer_id', 'text'],
    ['officerName', 'officer_name', 'text'],
    ['checkDatetime', 'check_datetime', 'text'],
    ['safeguardingStatementAgreement', 'safeguarding_statement_agreement', 'bool'],
    ['validPortReference', 'valid_port_reference', 'bool'],
    ['locationType', 'location_type', 'text'],
    ['locationOther', 'location_other', 'text'],
    ['contactMethod', 'contact_method', 'text'],
    ['contactMethodOther', 'contact_method_other', 'text'],
    ['wantsWelfareEngagement', 'wants_welfare_engagement', 'bool'],
    ['familyOrIndividual', 'family_or_individual', 'text'],
    ['gpRegistered', 'gp_registered', 'bool'],
    ['gpDetails', 'gp_details', 'text'],
    ['physicalHealthChange', 'physical_health_change', 'bool'],
    ['physicalHealthDetails', 'physical_health_details', 'text'],
    ['coronavirusAwareness', 'coronavirus_awareness', 'bool'],
    ['coronavirusSymptomsAwareness', 'coronavirus_symptoms_awareness', 'bool'],
    ['previousCoronavirus', 'previous_coronavirus', 'bool'],
    ['knowsSymptomAction', 'knows_symptom_action', 'bool'],
    ['knowsWorseningContact', 'knows_worsening_contact', 'bool'],
    ['knowsAssistanceContact', 'knows_assistance_contact', 'bool'],
    ['mentalHealthChange', 'mental_health_change', 'bool'],
    ['mentalHealthDetails', 'mental_health_details', 'text'],
    ['otherWelfareIssues', 'other_welfare_issues', 'text'],
    ['maintenanceIssues', 'maintenance_issues', 'text'],
    ['safeguardingConcerns', 'safeguarding_concerns', 'text'],
    ['windowRestrictorsIntact', 'window_restrictors_intact', 'bool'],
    ['smokeAlarmsWorking', 'smoke_alarms_working', 'bool'],
    ['status', 'status', 'text'],
    ['suId', 'su_id', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
  ],
  food_surveys: [
    ['siteId', 'site_id', 'text'],
    ['siteName', 'site_name', 'text'],
    ['portReference', 'port_reference', 'text'],
    ['houseOfficerName', 'house_officer_name', 'text'],
    ['overallFoodQuality', 'overall_food_quality', 'text'],
    ['serverQuality', 'server_quality', 'text'],
    ['diningAreaCleanliness', 'dining_area_cleanliness', 'text'],
    ['overallFoodRating', 'overall_food_rating', 'text'],
    ['menuDiversity', 'menu_diversity', 'text'],
    ['favouriteDish', 'favourite_dish', 'text'],
    ['leastFavouriteDish', 'least_favourite_dish', 'text'],
    ['suggestedDishes', 'suggested_dishes', 'text'],
    ['foodAllergies', 'food_allergies', 'text'],
    ['portionSizes', 'portion_sizes', 'text'],
    ['knownAllergies', 'known_allergies', 'text'],
    ['dietaryRequirements', 'dietary_requirements', 'text'],
    ['takeawayAwareness', 'takeaway_awareness', 'bool'],
    ['snackAwareness', 'snack_awareness', 'bool'],
    ['otherFeedback', 'other_feedback', 'text'],
    ['suId', 'su_id', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
  ],
  food_meal_ratings: [
    ['foodSurveyId', 'food_survey_id', 'text'],
    ['dayOfWeek', 'day_of_week', 'text'],
    ['mealType', 'meal_type', 'text'],
    ['rating', 'rating', 'text'],
  ],
  room_checks: [
    ['siteId', 'site_id', 'text'],
    ['siteName', 'site_name', 'text'],
    ['roomNumber', 'room_number', 'text'],
    ['aicReference', 'aic_reference', 'text'],
    ['officerId', 'officer_id', 'text'],
    ['officerName', 'officer_name', 'text'],
    ['inspectionDate', 'inspection_date', 'text'],
    ['overallStatus', 'overall_status', 'text'],
    ['finalComments', 'final_comments', 'text'],
    ['suId', 'su_id', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
  ],
  room_check_items: [
    ['roomCheckId', 'room_check_id', 'text'],
    ['section', 'section', 'text'],
    ['questionKey', 'question_key', 'text'],
    ['questionText', 'question_text', 'text'],
    ['response', 'response', 'text'],
    ['comment', 'comment', 'text'],
    ['sortOrder', 'sort_order', 'int'],
  ],
  properties: [
    ['propertyReference', 'property_reference', 'text'],
    ['propertyName', 'property_name', 'text'],
    ['propertyType', 'property_type', 'text'],
    ['siteId', 'site_id', 'text'],
    ['addressLine1', 'address_line_1', 'text'],
    ['addressLine2', 'address_line_2', 'text'],
    ['city', 'city', 'text'],
    ['county', 'county', 'text'],
    ['postcode', 'postcode', 'text'],
    ['ownershipType', 'ownership_type', 'text'],
    ['provider', 'provider', 'text'],
    ['landlord', 'landlord', 'text'],
    ['propertyManager', 'property_manager', 'text'],
    ['maximumOccupancy', 'maximum_occupancy', 'int'],
    ['bedrooms', 'bedrooms', 'int'],
    ['bathrooms', 'bathrooms', 'int'],
    ['numberOfFloors', 'number_of_floors', 'int'],
    ['accessibilityInformation', 'accessibility_information', 'text'],
    ['status', 'status', 'text'],
    ['startDate', 'start_date', 'text'],
    ['endDate', 'end_date', 'text'],
    ['notes', 'notes', 'text'],
  ],
  property_rooms: [
    ['roomReference', 'room_reference', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomNumber', 'room_number', 'text'],
    ['roomName', 'room_name', 'text'],
    ['roomType', 'room_type', 'text'],
    ['floor', 'floor', 'text'],
    ['capacity', 'capacity', 'int'],
    ['size', 'size', 'num'],
    ['status', 'status', 'text'],
    ['occupancyStatus', 'occupancy_status', 'text'],
    ['description', 'description', 'text'],
    ['notes', 'notes', 'text'],
    ['bathroomType', 'bathroom_type', 'text'],
    ['accessibilityFeatures', 'accessibility_features', 'text'],
    ['isAccessible', 'is_accessible', 'bool'],
    ['isFamilyRoom', 'is_family_room', 'bool'],
    ['genderRestriction', 'gender_restriction', 'text'],
    ['cleaningStatus', 'cleaning_status', 'text'],
    ['lastCleanedAt', 'last_cleaned_at', 'text'],
    ['lastInspectedAt', 'last_inspected_at', 'text'],
    ['nextInspectionDue', 'next_inspection_due', 'text'],
    ['keyReference', 'key_reference', 'text'],
    ['blockedReason', 'blocked_reason', 'text'],
    ['blockedUntil', 'blocked_until', 'text'],
    ['voidSince', 'void_since', 'text'],
    ['fireSafetyNotes', 'fire_safety_notes', 'text'],
    ['kitTemplateId', 'kit_template_id', 'text'],
  ],
  placements: [
    ['placementReference', 'placement_reference', 'text'],
    ['suId', 'su_id', 'text'],
    ['siteId', 'site_id', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['bedId', 'bed_id', 'text'],
    ['startDate', 'start_date', 'text'],
    ['endDate', 'end_date', 'text'],
    ['status', 'status', 'text'],
    ['placementType', 'placement_type', 'text'],
    ['reason', 'reason', 'text'],
    ['notes', 'notes', 'text'],
  ],
  service_users: [
    ['suReference', 'su_reference', 'text'],
    ['firstName', 'first_name', 'text'],
    ['middleName', 'middle_name', 'text'],
    ['lastName', 'last_name', 'text'],
    ['preferredName', 'preferred_name', 'text'],
    ['dateOfBirth', 'date_of_birth', 'text'],
    ['gender', 'gender', 'text'],
    ['nationality', 'nationality', 'text'],
    ['preferredLanguage', 'preferred_language', 'text'],
    ['interpreterRequired', 'interpreter_required', 'bool'],
    ['status', 'status', 'text'],
    ['externalReference', 'external_reference', 'text'],
    ['caseReference', 'case_reference', 'text'],
    ['referralDate', 'referral_date', 'text'],
    ['arrivalDate', 'arrival_date', 'text'],
    ['siteId', 'site_id', 'text'],
    // Needs, Safeguarding & Inspection Fields
    ['disabilityCategory', 'disability_category', 'text'],
    ['disabilityType', 'disability_type', 'text'],
    ['vulnerable', 'vulnerable', 'text'],
    ['personalEvacuationPlan', 'personal_evacuation_plan', 'text'],
    ['gpRegistration', 'gp_registration', 'text'],
    // Archive state is changed only by the approval workflow (database trigger refuses any other change)
    ['archiveStatus', 'archive_status', 'text'],
    ['archivedAt', 'archived_at', 'text'],
  ],
  property_facilities: [
    ['propertyId', 'property_id', 'text'],
    ['facilityName', 'facility_name', 'text'],
    ['facilityType', 'facility_type', 'text'],
    ['isAvailable', 'is_available', 'bool'],
    ['details', 'details', 'text'],
    ['notes', 'notes', 'text'],
  ],
  property_assets: [
    ['assetReference', 'asset_reference', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['category', 'category', 'text'],
    ['assetName', 'asset_name', 'text'],
    ['serialNumber', 'serial_number', 'text'],
    ['quantity', 'quantity', 'int'],
    ['condition', 'condition', 'text'],
    ['purchaseDate', 'purchase_date', 'text'],
    ['warrantyExpiry', 'warranty_expiry', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['assetTag', 'asset_tag', 'text'],
    ['manufacturer', 'manufacturer', 'text'],
    ['model', 'model', 'text'],
    ['supplier', 'supplier', 'text'],
    ['purchaseCost', 'purchase_cost', 'num'],
    ['lastServiceDate', 'last_service_date', 'text'],
    ['nextServiceDue', 'next_service_due', 'text'],
    ['patTestDate', 'pat_test_date', 'text'],
    ['patNextDue', 'pat_next_due', 'text'],
    ['locationDetail', 'location_detail', 'text'],
  ],
  gp_registrations: [
    ['suId', 'su_id', 'text'],
    ['gpPractice', 'gp_practice', 'text'],
    ['pharmacy', 'pharmacy', 'text'],
    ['nhsNumber', 'nhs_number', 'text'],
    ['notes', 'notes', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  su_onboarding: [
    ['suId', 'su_id', 'text'],
    ['portReference', 'port_reference', 'text'],
    ['answers', 'answers', 'json'],
    ['documents', 'documents', 'json'],
    ['customItems', 'custom_items', 'json'],
    ['status', 'status', 'text'],
    ['completedAt', 'completed_at', 'text'],
    ['completedBy', 'completed_by', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  peep_plans: [
    ['suId', 'su_id', 'text'],
    ['mobilityType', 'mobility_type', 'text'],
    ['riskLevel', 'risk_level', 'text'],
    ['companion', 'companion', 'text'],
    ['emergencyAlarm', 'emergency_alarm', 'text'],
    ['assistance', 'assistance', 'text'],
    ['evacuationProcedure', 'evacuation_procedure', 'text'],
    ['safeExitRoutes', 'safe_exit_routes', 'text'],
    ['developedBy', 'developed_by', 'text'],
    ['planDate', 'plan_date', 'text'],
    ['reviewDate', 'review_date', 'text'],
    ['lastReviewedAt', 'last_reviewed_at', 'text'],
    ['status', 'status', 'text'],
    ['version', 'version', 'int'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  peep_plan_history: [
    ['planId', 'plan_id', 'text'],
    ['suId', 'su_id', 'text'],
    ['version', 'version', 'int'],
    ['changeType', 'change_type', 'text'],
    ['snapshot', 'snapshot', 'json'],
    ['changedFields', 'changed_fields', 'text'],
    ['changedBy', 'changed_by', 'text'],
    ['changedAt', 'changed_at', 'text'],
  ],
  su_attendance_records: [
    ['suId', 'su_id', 'text'],
    ['attendanceDate', 'attendance_date', 'text'],
    ['attendanceStatus', 'attendance_status', 'text'],
    ['additionalNotes', 'additional_notes', 'text'],
    ['recordedBy', 'recorded_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  absence_followups: [
    ['suId', 'su_id', 'text'],
    ['absenceStartDate', 'absence_start_date', 'text'],
    ['thresholdDays', 'threshold_days', 'int'],
    ['thresholdReachedAt', 'threshold_reached_at', 'text'],
    ['consecutiveDays', 'consecutive_days', 'int'],
    ['status', 'status', 'text'],
    ['assignedTo', 'assigned_to', 'text'],
    ['followUpNotes', 'follow_up_notes', 'text'],
    ['actionHistory', 'action_history', 'json'],
    ['dueDate', 'due_date', 'text'],
    ['lastActionAt', 'last_action_at', 'text'],
    ['resolvedAt', 'resolved_at', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  su_hc2_details: [
    ['suId', 'su_id', 'text'],
    ['referenceNumber', 'reference_number', 'text'],
    ['issueDate', 'issue_date', 'text'],
    ['expiryDate', 'expiry_date', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['documentPath', 'document_path', 'text'],
    ['documentName', 'document_name', 'text'],
    ['documentUploadedAt', 'document_uploaded_at', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  oyster_cards: [
    ['cardRef', 'card_ref', 'text'],
    ['siteName', 'site_name', 'text'],
    ['status', 'status', 'text'],
    ['currentBalance', 'current_balance', 'num'],
    ['balanceUpdatedAt', 'balance_updated_at', 'text'],
    ['balanceUpdatedBy', 'balance_updated_by', 'text'],
    ['suId', 'su_id', 'text'],
    ['issuedDate', 'issued_date', 'text'],
    ['issuedBy', 'issued_by', 'text'],
    ['notes', 'notes', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  oyster_card_events: [
    ['cardId', 'card_id', 'text'],
    ['suId', 'su_id', 'text'],
    ['eventType', 'event_type', 'text'],
    ['fromStatus', 'from_status', 'text'],
    ['toStatus', 'to_status', 'text'],
    ['balance', 'balance', 'num'],
    ['previousBalance', 'previous_balance', 'num'],
    ['transactionId', 'transaction_id', 'text'],
    ['details', 'details', 'text'],
    ['changedBy', 'changed_by', 'text'],
    ['changedAt', 'changed_at', 'text'],
  ],
  oyster_card_transactions: [
    ['cardId', 'card_id', 'text'],
    ['cardRef', 'card_ref', 'text'],
    ['suId', 'su_id', 'text'],
    ['siteName', 'site_name', 'text'],
    ['fundingRequestId', 'funding_request_id', 'text'],
    ['status', 'status', 'text'],
    ['issuedDate', 'issued_date', 'text'],
    ['issuedBy', 'issued_by', 'text'],
    ['issuedById', 'issued_by_id', 'text'],
    ['balanceAtIssue', 'balance_at_issue', 'num'],
    ['returnedDate', 'returned_date', 'text'],
    ['returnedBy', 'returned_by', 'text'],
    ['balanceAtReturn', 'balance_at_return', 'num'],
    ['returnCondition', 'return_condition', 'text'],
    ['returnNotes', 'return_notes', 'text'],
    ['balanceAdjusted', 'balance_adjusted', 'bool'],
  ],
  su_meal_records: [
    ['suId', 'su_id', 'text'],
    ['mealDate', 'meal_date', 'text'],
    ['mealPeriod', 'meal_period', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['recordedBy', 'recorded_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  su_meal_record_history: [
    ['recordId', 'record_id', 'text'],
    ['suId', 'su_id', 'text'],
    ['mealDate', 'meal_date', 'text'],
    ['mealPeriod', 'meal_period', 'text'],
    ['fromStatus', 'from_status', 'text'],
    ['toStatus', 'to_status', 'text'],
    ['notes', 'notes', 'text'],
    ['changedBy', 'changed_by', 'text'],
    ['changedAt', 'changed_at', 'text'],
  ],
  su_education_details: [
    ['suId', 'su_id', 'text'],
    ['schoolName', 'school_name', 'text'],
    ['schoolAddress', 'school_address', 'text'],
    ['schoolContact', 'school_contact', 'text'],
    ['yearGroup', 'year_group', 'text'],
    ['educationStatus', 'education_status', 'text'],
    ['startDate', 'start_date', 'text'],
    ['endDate', 'end_date', 'text'],
    ['isCurrent', 'is_current', 'bool'],
    ['notes', 'notes', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  family_groups: [
    ['familyRef', 'family_ref', 'text'],
    ['displayName', 'display_name', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
    ['createdBy', 'created_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  family_members: [
    ['familyId', 'family_id', 'text'],
    ['suId', 'su_id', 'text'],
    ['relationship', 'relationship', 'text'],
    ['status', 'status', 'text'],
    ['joinedAt', 'joined_at', 'text'],
    ['leftAt', 'left_at', 'text'],
    ['removalReason', 'removal_reason', 'text'],
    ['addedBy', 'added_by', 'text'],
    ['updatedBy', 'updated_by', 'text'],
  ],
  su_archive_requests: [
    ['suId', 'su_id', 'text'],
    ['requestType', 'request_type', 'text'],
    ['status', 'status', 'text'],
    ['reason', 'reason', 'text'],
    ['requestedById', 'requested_by_id', 'text'],
    ['requestedBy', 'requested_by', 'text'],
    ['requestedAt', 'requested_at', 'text'],
    ['decidedById', 'decided_by_id', 'text'],
    ['decidedBy', 'decided_by', 'text'],
    ['decidedAt', 'decided_at', 'text'],
    ['decisionReason', 'decision_reason', 'text'],
    ['priorSuStatus', 'prior_su_status', 'text'],
  ],
  room_beds: [
    ['bedReference', 'bed_reference', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['bedLabel', 'bed_label', 'text'],
    ['bedType', 'bed_type', 'text'],
    ['status', 'status', 'text'],
    ['mattressCondition', 'mattress_condition', 'text'],
    ['notes', 'notes', 'text'],
  ],
  inventory_items: [
    ['itemCode', 'item_code', 'text'],
    ['itemName', 'item_name', 'text'],
    ['category', 'category', 'text'],
    ['itemType', 'item_type', 'text'],
    ['unit', 'unit', 'text'],
    ['defaultRoomQuantity', 'default_room_quantity', 'int'],
    ['reorderLevel', 'reorder_level', 'int'],
    ['unitCost', 'unit_cost', 'num'],
    ['supplier', 'supplier', 'text'],
    ['requiresSerial', 'requires_serial', 'bool'],
    ['requiresInspection', 'requires_inspection', 'bool'],
    ['isActive', 'is_active', 'bool'],
    ['description', 'description', 'text'],
  ],
  property_inventory_stock: [
    ['propertyId', 'property_id', 'text'],
    ['itemId', 'item_id', 'text'],
    ['quantityOnHand', 'quantity_on_hand', 'int'],
    ['minimumLevel', 'minimum_level', 'int'],
    ['storageLocation', 'storage_location', 'text'],
    ['lastCountedAt', 'last_counted_at', 'text'],
    ['notes', 'notes', 'text'],
  ],
  room_inventory: [
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['itemId', 'item_id', 'text'],
    ['itemName', 'item_name', 'text'],
    ['category', 'category', 'text'],
    ['quantity', 'quantity', 'int'],
    ['condition', 'condition', 'text'],
    ['status', 'status', 'text'],
    ['serialNumber', 'serial_number', 'text'],
    ['assetId', 'asset_id', 'text'],
    ['issuedDate', 'issued_date', 'text'],
    ['lastCheckedAt', 'last_checked_at', 'text'],
    ['notes', 'notes', 'text'],
  ],
  inventory_movements: [
    ['propertyId', 'property_id', 'text'],
    ['movementType', 'movement_type', 'text'],
    ['itemId', 'item_id', 'text'],
    ['itemName', 'item_name', 'text'],
    ['quantity', 'quantity', 'int'],
    ['fromRoomId', 'from_room_id', 'text'],
    ['toRoomId', 'to_room_id', 'text'],
    ['reference', 'reference', 'text'],
    ['reason', 'reason', 'text'],
    ['performedByName', 'performed_by_name', 'text'],
    ['performedAt', 'performed_at', 'text'],
    ['notes', 'notes', 'text'],
  ],
  room_kit_templates: [
    ['templateName', 'template_name', 'text'],
    ['roomType', 'room_type', 'text'],
    ['description', 'description', 'text'],
    ['items', 'items', 'json'],
    ['isActive', 'is_active', 'bool'],
  ],
  room_issues: [
    ['issueReference', 'issue_reference', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['title', 'title', 'text'],
    ['category', 'category', 'text'],
    ['priority', 'priority', 'text'],
    ['status', 'status', 'text'],
    ['description', 'description', 'text'],
    ['reportedBy', 'reported_by', 'text'],
    ['reportedAt', 'reported_at', 'text'],
    ['assignedTo', 'assigned_to', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['resolvedAt', 'resolved_at', 'text'],
    ['resolutionNotes', 'resolution_notes', 'text'],
    ['cost', 'cost', 'num'],
    ['blocksRoom', 'blocks_room', 'bool'],
    ['maintenanceRecordId', 'maintenance_record_id', 'text'],
  ],
  room_activity_log: [
    ['propertyId', 'property_id', 'text'],
    ['roomId', 'room_id', 'text'],
    ['activityType', 'activity_type', 'text'],
    ['title', 'title', 'text'],
    ['details', 'details', 'text'],
    ['performedByName', 'performed_by_name', 'text'],
    ['performedAt', 'performed_at', 'text'],
  ],
  property_compliance: [
    ['complianceReference', 'compliance_reference', 'text'],
    ['propertyId', 'property_id', 'text'],
    ['type', 'type', 'text'],
    ['certificateNumber', 'certificate_number', 'text'],
    ['inspectionDate', 'inspection_date', 'text'],
    ['expiryDate', 'expiry_date', 'text'],
    ['provider', 'provider', 'text'],
    ['status', 'status', 'text'],
    ['documentId', 'document_id', 'text'],
    ['notes', 'notes', 'text'],
  ],
  property_documents: [
    ['propertyId', 'property_id', 'text'],
    ['documentType', 'document_type', 'text'],
    ['documentName', 'document_name', 'text'],
    ['referenceNumber', 'reference_number', 'text'],
    ['fileUrl', 'file_url', 'text'],
    ['issueDate', 'issue_date', 'text'],
    ['expiryDate', 'expiry_date', 'text'],
    ['verificationStatus', 'verification_status', 'text'],
    ['uploadedBy', 'uploaded_by', 'text'],
    ['notes', 'notes', 'text'],
  ],
  property_contacts: [
    ['propertyId', 'property_id', 'text'],
    ['name', 'name', 'text'],
    ['organisation', 'organisation', 'text'],
    ['role', 'role', 'text'],
    ['phone', 'phone', 'text'],
    ['email', 'email', 'text'],
    ['contactType', 'contact_type', 'text'],
    ['notes', 'notes', 'text'],
  ],
  service_user_contacts: [
    ['suId', 'su_id', 'text'],
    ['mobile', 'mobile', 'text'],
    ['alternativePhone', 'alternative_phone', 'text'],
    ['email', 'email', 'text'],
    ['preferredContactMethod', 'preferred_contact_method', 'text'],
    ['emergencyContactName', 'emergency_contact_name', 'text'],
    ['emergencyContactRelationship', 'emergency_contact_relationship', 'text'],
    ['emergencyContactPhone', 'emergency_contact_phone', 'text'],
    ['emergencyContactEmail', 'emergency_contact_email', 'text'],
  ],
  service_user_household: [
    ['suId', 'su_id', 'text'],
    ['name', 'name', 'text'],
    ['dateOfBirth', 'date_of_birth', 'text'],
    ['relationship', 'relationship', 'text'],
    ['gender', 'gender', 'text'],
    ['contact', 'contact', 'text'],
    ['notes', 'notes', 'text'],
  ],
  service_user_support: [
    ['supportReference', 'support_reference', 'text'],
    ['suId', 'su_id', 'text'],
    ['category', 'category', 'text'],
    ['description', 'description', 'text'],
    ['priority', 'priority', 'text'],
    ['startDate', 'start_date', 'text'],
    ['endDate', 'end_date', 'text'],
    ['assignedStaff', 'assigned_staff', 'text'],
    ['status', 'status', 'text'],
    ['notes', 'notes', 'text'],
  ],
  service_user_documents: [
    ['suId', 'su_id', 'text'],
    ['documentType', 'document_type', 'text'],
    ['documentName', 'document_name', 'text'],
    ['referenceNumber', 'reference_number', 'text'],
    ['issueDate', 'issue_date', 'text'],
    ['expiryDate', 'expiry_date', 'text'],
    ['verificationStatus', 'verification_status', 'text'],
    ['storageReference', 'storage_reference', 'text'],
    ['fileUrl', 'file_url', 'text'],
    ['uploadedBy', 'uploaded_by', 'text'],
    ['notes', 'notes', 'text'],
  ],
  service_user_report_history: [
    ['reportId', 'report_id', 'text'],
    ['suId', 'su_id', 'text'],
    ['suName', 'su_name', 'text'],
    ['suReference', 'su_reference', 'text'],
    ['site', 'site', 'text'],
    ['reportName', 'report_name', 'text'],
    ['reportType', 'report_type', 'text'],
    ['reportCategory', 'report_category', 'text'],
    ['fileFormat', 'file_format', 'text'],
    ['fileName', 'file_name', 'text'],
    ['fileSize', 'file_size', 'int'],
    ['fileUrl', 'file_url', 'text'],
    ['storageBucket', 'storage_bucket', 'text'],
    ['storagePath', 'storage_path', 'text'],
    ['status', 'status', 'text'],
    ['generatedById', 'generated_by_id', 'text'],
    ['generatedByName', 'generated_by_name', 'text'],
    ['generatedByRole', 'generated_by_role', 'text'],
    ['generatedAt', 'generated_at', 'text'],
    ['savedAt', 'saved_at', 'text'],
    ['downloadedAt', 'downloaded_at', 'text'],
    ['lastDownloadedAt', 'last_downloaded_at', 'text'],
    ['downloadCount', 'download_count', 'int'],
    ['downloadHistory', 'download_history', 'json'],
    ['isArchived', 'is_archived', 'bool'],
    ['archivedAt', 'archived_at', 'text'],
    ['archivedBy', 'archived_by', 'text'],
    ['metadata', 'metadata', 'json'],
  ],
  mh_complaint_welfare_checks: [
    ['date', 'date', 'text'],
    ['siteName', 'site_name', 'text'],
    ['roomOrFlatNo', 'room_or_flat_no', 'text'],
    ['name', 'name', 'text'],
    ['dob', 'dob', 'text'],
    ['portOrNassRef', 'port_or_nass_ref', 'text'],
    ['mhTicketRef', 'mh_ticket_ref', 'text'],
    ['complaintCategory', 'complaint_category', 'text'],
    ['receivedDate', 'received_date', 'text'],
    ['dueDate', 'due_date', 'text'],
    ['closedDate', 'closed_date', 'text'],
    ['responsiblePerson', 'responsible_person', 'text'],
    ['responsibleEmail', 'responsible_email', 'text'],
    ['complaintDetails', 'complaint_details', 'text'],
    ['actionTaken', 'action_taken', 'text'],
    ['status', 'status', 'text'],
    ['dutyStaff', 'duty_staff', 'text'],
    ['notes', 'notes', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  daily_laundry_logs: [
    ['date', 'date', 'text'],
    ['site', 'site', 'text'],
    ['house', 'house', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['quantityReceived', 'quantity_received', 'text'],
    ['batches', 'batches', 'text'],
    ['doneBy', 'done_by', 'text'],
    ['remarks', 'remarks', 'text'],
    ['loggedBy', 'logged_by', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  housekeeping_logs: [
    ['date', 'date', 'text'],
    ['site', 'site', 'text'],
    ['communalAreasSweptMopped', 'communal_areas_swept_mopped', 'bool'],
    ['windowsWiped', 'windows_wiped', 'bool'],
    ['furnitureDusted', 'furniture_dusted', 'bool'],
    ['staffToiletsCleaned', 'staff_toilets_cleaned', 'bool'],
    ['mirrorsCleaned', 'mirrors_cleaned', 'bool'],
    ['fridgesCleaned', 'fridges_cleaned', 'bool'],
    ['liftsStairsCleaned', 'lifts_stairs_cleaned', 'bool'],
    ['officesCleaned', 'offices_cleaned', 'bool'],
    ['inspectedBy', 'inspected_by', 'text'],
    ['notes', 'notes', 'text'],
    ['roomLogs', 'room_logs', 'json'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  housekeeping_room_logs: [
    ['housekeepingId', 'housekeeping_id', 'text'],
    ['date', 'date', 'text'],
    ['site', 'site', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['showerHeads', 'shower_heads', 'bool'],
    ['bedding', 'bedding', 'bool'],
    ['washroom', 'washroom', 'bool'],
    ['floor', 'floor', 'bool'],
    ['cleanedBy', 'cleaned_by', 'text'],
    ['notes', 'notes', 'text'],
  ],
  food_consumption_reports: [
    ['date', 'date', 'text'],
    ['site', 'site', 'text'],
    ['feedbackComments', 'feedback_comments', 'text'],
    ['reportedBy', 'reported_by', 'text'],
    ['items', 'items', 'json'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
  food_box_requests: [
    ['date', 'date', 'text'],
    ['site', 'site', 'text'],
    ['roomNo', 'room_no', 'text'],
    ['type', 'type', 'text'],
    ['reason', 'reason', 'text'],
    ['status', 'status', 'text'],
    ['loggedBy', 'logged_by', 'text'],
    ['remarks', 'remarks', 'text'],
    ['attachments', 'attachments', 'json'],
    ['attachmentUrl', 'attachment_url', 'text'],
    ['fileUrl', 'file_url', 'text'],
  ],
};

// Site registers (orders, visits, audits, action plans, meetings): defined once in src/config/siteRegisters.ts
Object.assign(FIELD_SPECS, siteRegisterFieldSpecs());
const SITE_REGISTER_FILE_FIELDS = siteRegisterFileFields();

const DEFAULT_ORG_UUID = '00000000-0000-0000-0000-000000000001';
const DEFAULT_PROFILE_UUID = 'ce98b46b-4a6a-4a66-a70a-72e6c56d7691';

export const SITE_NAME_TO_ID: Record<string, string> = {
  'Brit Hotel': 'site-519',
  'Leigham Court Hotel': 'site-712',
  'Maida Vale Aparthotel': 'site-483',
  'Clapham South Dudley Hotel': 'site-640',
  'Holiday Inn Lambeth': 'site-443',
  'Stansted Hotel (Ibis Budget Bisop Stortford)': 'site-632',
  'Holiday Inn Old Street': 'site-449',
  'Holiday Inn Swiss Cottage': 'site-546',
  'Ibis Cardiff City Centre': 'site-715',
  'Hilton Hampton - Ealing': 'site-665',
  'Ibis Styles - Seven Kings': 'site-562',
  'Clacton Pier Avenue': 'site-741',
  'Lea Halls': 'site-776',
  'Mercure Heathrow Hotel': 'site-820',
  'Parmiter PDA': 'site-545',
  'Burrows Court': 'site-burrows',
};

export const SITE_ID_TO_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(SITE_NAME_TO_ID).map(([name, id]) => [id, name])
);

export function resolveSiteId(siteInput?: string): string {
  if (!siteInput) return '';
  const trimmed = String(siteInput).trim();
  if (trimmed.startsWith('site-')) return trimmed;
  if (SITE_NAME_TO_ID[trimmed]) return SITE_NAME_TO_ID[trimmed];
  const lower = trimmed.toLowerCase();
  for (const [name, id] of Object.entries(SITE_NAME_TO_ID)) {
    if (name.toLowerCase() === lower) return id;
  }
  return trimmed;
}

export function resolveSiteName(siteInput?: string): string {
  if (!siteInput) return '';
  const trimmed = String(siteInput).trim();
  if (SITE_ID_TO_NAME[trimmed]) return SITE_ID_TO_NAME[trimmed];
  for (const [name, id] of Object.entries(SITE_NAME_TO_ID)) {
    if (id.toLowerCase() === trimmed.toLowerCase()) return name;
  }
  return trimmed;
}

/** NOT NULL typed columns on FIELD_SPECS tables, with the fallback used when a record omits them. */
const REQUIRED_SPEC_COLUMNS: Record<string, Record<string, (record: any) => any>> = {
  field_options: { category: () => 'general' },
  role_permissions: { role: (r) => r.id },
  table_schemas: { module_key: (r) => r.id },
  finance_bills: {
    site_id: (r) => resolveSiteId(r.siteId || r.site),
    bill_number: (r) => r.billNumber || `BILL-${Date.now()}`,
    bill_type: (r) => r.billType || r.bill_type || 'vendor_invoice',
    bill_date: (r) => r.billDate || r.date || new Date().toISOString().split('T')[0],
    total_amount: (r) => r.totalAmount ?? r.amount ?? 0,
    organization_id: (r) => (isValidUuid(r.organizationId) ? r.organizationId : DEFAULT_ORG_UUID),
    submitted_by: (r) => (isValidUuid(r.submittedBy) ? r.submittedBy : DEFAULT_PROFILE_UUID),
  },
  vendor_invoices: {
    site_id: (r) => resolveSiteId(r.siteId || r.site),
    bill_number: (r) => r.billNumber || `INV-${Date.now()}`,
    bill_type: () => 'vendor_invoice',
    bill_date: (r) => r.billDate || r.date || new Date().toISOString().split('T')[0],
    total_amount: (r) => r.totalAmount ?? r.amount ?? 0,
    organization_id: (r) => (isValidUuid(r.organizationId) ? r.organizationId : DEFAULT_ORG_UUID),
    submitted_by: (r) => (isValidUuid(r.submittedBy) ? r.submittedBy : DEFAULT_PROFILE_UUID),
  },
  credit_card_bills: {
    site_id: (r) => resolveSiteId(r.siteId || r.site),
    bill_number: (r) => r.billNumber || `CC-${Date.now()}`,
    bill_type: () => 'credit_card_expense',
    bill_date: (r) => r.billDate || r.date || new Date().toISOString().split('T')[0],
    total_amount: (r) => r.totalAmount ?? r.amount ?? 0,
    organization_id: (r) => (isValidUuid(r.organizationId) ? r.organizationId : DEFAULT_ORG_UUID),
    submitted_by: (r) => (isValidUuid(r.submittedBy) ? r.submittedBy : DEFAULT_PROFILE_UUID),
  },
  delivery_notes: {
    site_id: (r) => resolveSiteId(r.siteId || r.site),
    bill_number: (r) => r.billNumber || `DN-${Date.now()}`,
    bill_type: () => 'delivery_note',
    bill_date: (r) => r.billDate || r.date || new Date().toISOString().split('T')[0],
    total_amount: (r) => r.totalAmount ?? r.amount ?? 0,
    organization_id: (r) => (isValidUuid(r.organizationId) ? r.organizationId : DEFAULT_ORG_UUID),
    submitted_by: (r) => (isValidUuid(r.submittedBy) ? r.submittedBy : DEFAULT_PROFILE_UUID),
  },
};

const AUDIT_COLS = ['created_by', 'created_at', 'updated_at'];
const specColumns = (table: string) => ['id', ...FIELD_SPECS[table].map(([, col]) => col), 'data', ...AUDIT_COLS];

const londonFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
});

/** Minutes Europe/London is ahead of UTC at the given instant (0 in winter, 60 in summer). */
function londonOffsetMinutes(utcMs: number): number {
  const p: Record<string, number> = {};
  for (const part of londonFormat.formatToParts(new Date(utcMs))) if (part.type !== 'literal') p[part.type] = Number(part.value);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(utcMs / 60000) * 60000) / 60000);
}

/**
 * A stored UK wall-clock time ('YYYY-MM-DD HH:MM' or 'YYYY-MM-DD', meaning the end of that day)
 * as an ISO instant. The app runs in the browser and on the server, so the zone is fixed to
 * Europe/London instead of taken from whichever machine does the save. Null when unreadable.
 */
export function londonLocalToIso(value: unknown): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(value ?? '').trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const [h, mi] = m[4] !== undefined ? [Number(m[4]), Number(m[5])] : [23, 59];
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(wall);
  if (isNaN(wall) || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  let utc = wall - londonOffsetMinutes(wall) * 60000;
  utc = wall - londonOffsetMinutes(utc) * 60000;
  return new Date(utc).toISOString();
}

/** Columns each table is expected to have once db/schema.sql has been applied. */
export const TABLE_COLUMNS: Record<string, Set<string>> = {
  referrals: new Set([
    'id', 'site', 'su_name', 'su_port_reference', 'port_ref', 'room_number',
    'date_referred', 'referral_type', 'reason', 'status', 'priority',
    'actions_taken', 'assigned_to', 'notes', 'follow_up_date', 'further_updates', 'attachments',
    'attachment_url', 'file_url', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  vulnerable_residents: new Set([
    'id', 'site', 'su_name', 'su_port_reference', 'room_or_flat_no',
    'vulnerability_category', 'risk_level', 'description', 'care_plan',
    'emergency_contact', 'medical_notes', 'status', 'last_review_date',
    'next_review_date', 'flagged_by', 'attachments', 'attachment_url',
    'file_url', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  challenging_behavior: new Set([
    'id', 'site', 'name', 'port_ref', 'room_or_flat_no',
    'date_of_incident', 'type_of_issue', 'risk_to_others', 'description',
    'police_involved', 'police_cad_number', 'warning_issued', 'warning_level',
    'actions_taken', 'status', 'logged_by', 'attachments', 'attachment_url',
    'file_url', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  maintenance_records: new Set([
    'id', 'site', 'room_or_area', 'defect_status', 'description',
    'contractor', 'contractor_quote', 'priority', 'reported_date',
    'reported_time', 'completion_date', 'actual_closed_time', 'complete_by', 'sign_off_status', 'notes', 'category', 'reported_by',
    'before_picture_url', 'before_picture_date', 'after_picture_url', 'after_picture_date',
    'attachments', 'attachment_url', 'file_url', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  spcd_records: new Set([
    'id', 'site_name', 'su_name', 'su_port_reference', 'check_type',
    'status', 'declaration_date', 'officer_name', 'verified', 'comments',
    'expires_date', 'attachments', 'attachment_url', 'file_url', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  sites: new Set([
    'id', 'site_code', 'site_name', 'name', 'pid', 'address', 'address_line_1', 'address_line_2',
    'city', 'county', 'postcode', 'total_rooms', 'active_residents',
    'status', 'manager_name', 'manager_email', 'manager_phone', 'attachments',
    'attachment_url', 'file_url', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  laundry_logs: new Set([
    'id', 'site_id', 'site', 'room_no', 'resident_name', 'ref', 'date', 'tokens_issued',
    'bag_count', 'dirty_laundry_sent', 'clean_laundry_returned', 'discrepancies',
    'discrepancy_count', 'remarks_actions_taken', 'status', 'staff_initials',
    'notes', 'attachments', 'attachment_url', 'file_url', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  hot_food_logs: new Set([
    'id', 'site_id', 'site', 'date', 'meal_type', 'vendor_name', 'supplier_name',
    'meals_delivered', 'temperature_c', 'quality_check', 'staff_name',
    'staff_signoff', 'notes', 'attachments', 'attachment_url', 'file_url', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  escalations: new Set([
    'id', 'site', 'title', 'category', 'severity', 'status', 'description',
    'reported_by', 'assigned_to', 'resolution_notes', 'attachments',
    'attachment_url', 'file_url', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  documents: new Set([
    'id', 'title', 'category', 'site', 'file_url', 'file_size',
    'uploaded_by', 'uploaded_date', 'version', 'attachments', 'attachment_url',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  audit_trails: new Set([
    'id', 'timestamp', 'user', 'user_id', 'role', 'action', 'details',
    'site', 'entity_type', 'entity_id', 'module', 'target_label',
    'created_by', 'created_at', 'updated_at'
  ]),
  profiles: new Set([
    'id', 'email', 'name', 'role', 'assigned_site', 'status',
    'created_by', 'created_at', 'updated_at'
  ]),
  user_groups: new Set([
    'id', 'name', 'description', 'assigned_property', 'assigned_properties',
    'user_ids', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  data_change_requests: new Set([
    'id', 'module', 'action_type', 'requested_by', 'site', 'status',
    'payload', 'reason', 'attachments', 'attachment_url', 'file_url', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  property_user_assignments: new Set([
    'id', 'user_id', 'user_email', 'user_name', 'group_id', 'group_name',
    'property_id', 'property_name', 'role', 'assigned_properties', 'data',
    'created_by', 'created_at', 'updated_at'
  ]),
  password_audit_logs: new Set([
    'id', 'timestamp', 'admin_email', 'target_email', 'target_user_id',
    'action', 'status', 'error', 'created_by', 'created_at', 'updated_at'
  ]),
  role_permissions: new Set([
    'id', 'role', 'permissions', 'can_delete_records', 'can_manage_finance', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  app_settings: new Set([
    'id', 'value', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  table_schemas: new Set([
    'id', 'module_key', 'columns', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  field_options: new Set([
    'id', 'category', 'label', 'value', 'order_index', 'is_default', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  email_notification_rules: new Set([
    'id', 'rule_name', 'event_type', 'recipient_roles', 'recipient_emails', 'template_id', 'is_active', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  email_notification_logs: new Set([
    'id', 'timestamp', 'event_type', 'recipient', 'subject', 'status', 'error', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  finance_bills: new Set([
    'id', 'organization_id', 'site_id', 'vendor_id', 'bill_type', 'bill_number',
    'invoice_date', 'due_date', 'received_date', 'subtotal', 'tax_amount', 'total_amount',
    'currency', 'status', 'payment_status', 'payment_reference', 'payment_method',
    'paid_at', 'description', 'po_reference', 'dispute_reason', 'notes',
    'internal_reference', 'rejection_reason', 'rejected_at', 'rejected_by',
    'final_approved_by', 'final_approved_at', 'finance_released_at', 'audit_trail',
    'data', 'created_by', 'submitted_by', 'submitted_at', 'created_at', 'updated_at'
  ]),
  vendor_invoices: new Set([
    'id', 'organization_id', 'site_id', 'vendor_id', 'bill_type', 'bill_number',
    'invoice_date', 'due_date', 'received_date', 'subtotal', 'tax_amount', 'total_amount',
    'currency', 'status', 'payment_status', 'payment_reference', 'payment_method',
    'paid_at', 'description', 'po_reference', 'dispute_reason', 'notes',
    'internal_reference', 'rejection_reason', 'rejected_at', 'rejected_by',
    'final_approved_by', 'final_approved_at', 'finance_released_at', 'audit_trail',
    'data', 'created_by', 'submitted_by', 'submitted_at', 'created_at', 'updated_at'
  ]),
  credit_card_bills: new Set([
    'id', 'organization_id', 'site_id', 'vendor_id', 'bill_type', 'bill_number',
    'invoice_date', 'due_date', 'received_date', 'subtotal', 'tax_amount', 'total_amount',
    'currency', 'status', 'payment_status', 'payment_reference', 'payment_method',
    'paid_at', 'description', 'po_reference', 'dispute_reason', 'notes',
    'internal_reference', 'rejection_reason', 'rejected_at', 'rejected_by',
    'final_approved_by', 'final_approved_at', 'finance_released_at', 'audit_trail',
    'data', 'created_by', 'submitted_by', 'submitted_at', 'created_at', 'updated_at'
  ]),
  delivery_notes: new Set([
    'id', 'organization_id', 'site_id', 'vendor_id', 'bill_type', 'bill_number',
    'invoice_date', 'due_date', 'received_date', 'subtotal', 'tax_amount', 'total_amount',
    'currency', 'status', 'payment_status', 'payment_reference', 'payment_method',
    'paid_at', 'description', 'po_reference', 'dispute_reason', 'notes',
    'internal_reference', 'rejection_reason', 'rejected_at', 'rejected_by',
    'final_approved_by', 'final_approved_at', 'finance_released_at', 'audit_trail',
    'data', 'created_by', 'submitted_by', 'submitted_at', 'created_at', 'updated_at'
  ]),
  finance_approvals: new Set([
    'id', 'organization_id', 'site_id', 'vendor_id', 'bill_type', 'bill_number',
    'invoice_date', 'due_date', 'received_date', 'subtotal', 'tax_amount', 'total_amount',
    'currency', 'status', 'payment_status', 'payment_reference', 'payment_method',
    'paid_at', 'description', 'po_reference', 'dispute_reason', 'notes',
    'internal_reference', 'rejection_reason', 'rejected_at', 'rejected_by',
    'final_approved_by', 'final_approved_at', 'finance_released_at', 'audit_trail',
    'data', 'created_by', 'submitted_by', 'submitted_at', 'created_at', 'updated_at'
  ]),
  doc_builder: new Set([
    'id', 'record_type', 'template_id', 'site', 'title', 'document_number', 'category', 'status',
    'field_values', 'created_by', 'created_by_name', 'created_by_role', 'created_by_email',
    'updated_by', 'updated_by_name', 'updated_by_role', 'finalized_at', 'finalized_by',
    'data', 'created_at', 'updated_at'
  ]),
  properties: new Set([
    'id', 'property_reference', 'property_name', 'property_type', 'site_id',
    'address_line_1', 'address_line_2', 'city', 'county', 'postcode',
    'ownership_type', 'provider', 'landlord', 'property_manager',
    'maximum_occupancy', 'bedrooms', 'bathrooms', 'number_of_floors',
    'accessibility_information', 'status', 'start_date', 'end_date',
    'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  property_rooms: new Set([
    'id', 'room_reference', 'property_id', 'room_number', 'room_name',
    'room_type', 'floor', 'capacity', 'size', 'status', 'occupancy_status',
    'description', 'notes', 'data', 'created_by', 'created_at', 'updated_at',
    'bathroom_type', 'accessibility_features', 'is_accessible', 'is_family_room',
    'gender_restriction', 'cleaning_status', 'last_cleaned_at', 'last_inspected_at',
    'next_inspection_due', 'key_reference', 'blocked_reason', 'blocked_until',
    'void_since', 'fire_safety_notes', 'kit_template_id'
  ]),
  gp_registrations: new Set([
    'id', 'su_id', 'gp_practice', 'pharmacy', 'nhs_number', 'notes', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  su_onboarding: new Set([
    'id', 'su_id', 'port_reference', 'answers', 'documents', 'custom_items', 'status', 'completed_at', 'completed_by', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  peep_plans: new Set([
    'id', 'su_id', 'mobility_type', 'risk_level', 'companion', 'emergency_alarm', 'assistance', 'evacuation_procedure',
    'safe_exit_routes', 'developed_by', 'plan_date', 'review_date', 'last_reviewed_at', 'status', 'version',
    'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  peep_plan_history: new Set([
    'id', 'plan_id', 'su_id', 'version', 'change_type', 'snapshot', 'changed_fields', 'changed_by', 'changed_at'
  ]),
  su_attendance_records: new Set([
    'id', 'su_id', 'attendance_date', 'attendance_status', 'additional_notes', 'recorded_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  absence_followups: new Set([
    'id', 'su_id', 'absence_start_date', 'threshold_days', 'threshold_reached_at', 'consecutive_days', 'status', 'assigned_to',
    'follow_up_notes', 'action_history', 'due_date', 'last_action_at', 'resolved_at', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  transport_funding_status_history: new Set([
    'id', 'request_id', 'from_status', 'to_status', 'note', 'changed_by_id', 'changed_by', 'changed_role', 'changed_at'
  ]),
  su_hc2_details: new Set([
    'id', 'su_id', 'reference_number', 'issue_date', 'expiry_date', 'status', 'notes', 'document_path', 'document_name',
    'document_uploaded_at', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  oyster_cards: new Set([
    'id', 'card_ref', 'site_name', 'status', 'current_balance', 'balance_updated_at', 'balance_updated_by', 'su_id', 'issued_date', 'issued_by',
    'notes', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  oyster_card_events: new Set([
    'id', 'card_id', 'su_id', 'event_type', 'from_status', 'to_status', 'balance', 'previous_balance', 'transaction_id', 'details', 'changed_by', 'changed_at'
  ]),
  oyster_card_transactions: new Set([
    'id', 'card_id', 'card_ref', 'su_id', 'site_name', 'funding_request_id', 'status', 'issued_date', 'issued_by', 'issued_by_id', 'balance_at_issue',
    'returned_date', 'returned_by', 'balance_at_return', 'return_condition', 'return_notes', 'balance_adjusted', 'created_at', 'updated_at'
  ]),
  su_meal_records: new Set([
    'id', 'su_id', 'meal_date', 'meal_period', 'status', 'notes', 'recorded_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  su_meal_record_history: new Set([
    'id', 'record_id', 'su_id', 'meal_date', 'meal_period', 'from_status', 'to_status', 'notes', 'changed_by', 'changed_at'
  ]),
  su_education_details: new Set([
    'id', 'su_id', 'school_name', 'school_address', 'school_contact', 'year_group', 'education_status', 'start_date', 'end_date',
    'is_current', 'notes', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  family_groups: new Set([
    'id', 'family_ref', 'display_name', 'status', 'notes', 'created_by', 'updated_by', 'created_at', 'updated_at'
  ]),
  family_members: new Set([
    'id', 'family_id', 'su_id', 'relationship', 'status', 'joined_at', 'left_at', 'removal_reason', 'added_by', 'updated_by',
    'created_at', 'updated_at'
  ]),
  su_archive_requests: new Set([
    'id', 'su_id', 'request_type', 'status', 'reason', 'requested_by_id', 'requested_by', 'requested_at', 'decided_by_id', 'decided_by',
    'decided_at', 'decision_reason', 'prior_su_status', 'created_at', 'updated_at'
  ]),
  room_beds: new Set([
    'id', 'bed_reference', 'property_id', 'room_id', 'bed_label', 'bed_type', 'status',
    'mattress_condition', 'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  inventory_items: new Set([
    'id', 'item_code', 'item_name', 'category', 'item_type', 'unit', 'default_room_quantity',
    'reorder_level', 'unit_cost', 'supplier', 'requires_serial', 'requires_inspection',
    'is_active', 'description', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  property_inventory_stock: new Set([
    'id', 'property_id', 'item_id', 'quantity_on_hand', 'minimum_level', 'storage_location',
    'last_counted_at', 'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  room_inventory: new Set([
    'id', 'property_id', 'room_id', 'item_id', 'item_name', 'category', 'quantity', 'condition',
    'status', 'serial_number', 'asset_id', 'issued_date', 'last_checked_at', 'notes',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  inventory_movements: new Set([
    'id', 'property_id', 'movement_type', 'item_id', 'item_name', 'quantity', 'from_room_id',
    'to_room_id', 'reference', 'reason', 'performed_by_name', 'performed_at', 'notes',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  room_kit_templates: new Set([
    'id', 'template_name', 'room_type', 'description', 'items', 'is_active',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  room_issues: new Set([
    'id', 'issue_reference', 'property_id', 'room_id', 'title', 'category', 'priority', 'status',
    'description', 'reported_by', 'reported_at', 'assigned_to', 'due_date', 'resolved_at',
    'resolution_notes', 'cost', 'blocks_room', 'maintenance_record_id',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  room_activity_log: new Set([
    'id', 'property_id', 'room_id', 'activity_type', 'title', 'details', 'performed_by_name',
    'performed_at', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  property_facilities: new Set([
    'id', 'property_id', 'facility_name', 'facility_type', 'is_available',
    'details', 'notes', 'data', 'created_at', 'updated_at'
  ]),
  property_assets: new Set([
    'id', 'asset_reference', 'property_id', 'room_id', 'category',
    'asset_name', 'serial_number', 'quantity', 'condition', 'purchase_date',
    'warranty_expiry', 'status', 'notes', 'data', 'created_by', 'created_at', 'updated_at',
    'asset_tag', 'manufacturer', 'model', 'supplier', 'purchase_cost', 'last_service_date',
    'next_service_due', 'pat_test_date', 'pat_next_due', 'location_detail'
  ]),
  property_compliance: new Set([
    'id', 'compliance_reference', 'property_id', 'type', 'certificate_number',
    'inspection_date', 'expiry_date', 'provider', 'status', 'document_id',
    'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  property_documents: new Set([
    'id', 'property_id', 'document_type', 'document_name', 'reference_number',
    'file_url', 'issue_date', 'expiry_date', 'verification_status', 'uploaded_by',
    'notes', 'data', 'created_at', 'updated_at'
  ]),
  property_contacts: new Set([
    'id', 'property_id', 'name', 'organisation', 'role', 'phone', 'email',
    'contact_type', 'notes', 'data', 'created_at', 'updated_at'
  ]),
  service_users: new Set([
    'id', 'su_reference', 'first_name', 'middle_name', 'last_name',
    'preferred_name', 'date_of_birth', 'gender', 'nationality',
    'preferred_language', 'interpreter_required', 'status', 'external_reference',
    'case_reference', 'referral_date', 'arrival_date', 'site_id',
    'disability_category', 'disability_type', 'vulnerable', 'personal_evacuation_plan', 'gp_registration',
    'archive_status', 'archived_at', 'archived_pre_status',
    'data', 'created_by', 'created_at', 'updated_at'
  ]),
  service_user_contacts: new Set([
    'id', 'su_id', 'mobile', 'alternative_phone', 'email', 'preferred_contact_method',
    'emergency_contact_name', 'emergency_contact_relationship', 'emergency_contact_phone',
    'emergency_contact_email', 'data', 'created_at', 'updated_at'
  ]),
  service_user_household: new Set([
    'id', 'su_id', 'name', 'date_of_birth', 'relationship', 'gender',
    'contact', 'notes', 'data', 'created_at', 'updated_at'
  ]),
  service_user_support: new Set([
    'id', 'support_reference', 'su_id', 'category', 'description',
    'priority', 'start_date', 'end_date', 'assigned_staff', 'status',
    'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  service_user_documents: new Set([
    'id', 'su_id', 'document_type', 'document_name', 'reference_number',
    'issue_date', 'expiry_date', 'verification_status', 'storage_reference',
    'file_url', 'uploaded_by', 'notes', 'data', 'created_at', 'updated_at'
  ]),
  placements: new Set([
    'id', 'placement_reference', 'su_id', 'site_id', 'property_id',
    'room_id', 'start_date', 'end_date', 'status', 'placement_type',
    'reason', 'notes', 'data', 'created_by', 'created_at', 'updated_at'
  ]),
  audit_logs: new Set([
    'id', 'user_id', 'user_name', 'action', 'entity_type', 'entity_id',
    'old_values', 'new_values', 'data', 'created_at'
  ]),
  ...Object.fromEntries(Object.keys(FIELD_SPECS).map(t => [t, new Set(specColumns(t))])),
};

/** Audit-view module label for an API entity, for rows that do not name one. */
export const ENTITY_MODULE_LABELS: Record<string, string> = {
  referrals: 'Referrals', vulnerable: 'Vulnerable SUs', challenging: 'Challenging SUs', spcd: 'Vulnerable SUs',
  rfaWelfare: 'Vulnerable SUs', laundry: 'Laundry', laundry_logs: 'Laundry', property_laundry_logs: 'Laundry',
  food: 'Hot Food', hot_food_logs: 'Hot Food', food_vendor_buffet_logs: 'Hot Food', escalations: 'Escalations',
  documents: 'Documents', sites: 'Properties', users: 'Users', profiles: 'Users', userGroups: 'Users',
  property_user_assignments: 'Users', rolePermissions: 'Roles', gpAppointments: 'Referrals', dispersal: 'Referrals',
  irRecords: 'IR Tracker', ir_records: 'IR Tracker',
  foodWastage: 'Food Wastage', food_wastage_records: 'Food Wastage',
  dailyRegisterRooms: 'Live Daily Registers', daily_register_rooms: 'Live Daily Registers',
  dailyRegisterRecords: 'Live Daily Registers', daily_register_records: 'Live Daily Registers',
  newArrivals: 'Live Daily Registers', new_arrivals_records: 'Live Daily Registers',
  evictions: 'Live Daily Registers', eviction_records: 'Live Daily Registers',
  welfareChecks: 'Welfare Checks', welfare_checks: 'Welfare Checks',
  foodSurveys: 'Food Survey Checks', food_surveys: 'Food Survey Checks',
  foodMealRatings: 'Food Survey Checks', food_meal_ratings: 'Food Survey Checks',
  roomChecks: 'Room Checks', room_checks: 'Room Checks',
  roomCheckItems: 'Room Checks', room_check_items: 'Room Checks',
  serviceUsers: 'Service Users', service_users: 'Service Users',
  suContacts: 'Service Users', service_user_contacts: 'Service Users',
  suHousehold: 'Service Users', service_user_household: 'Service Users',
  suSupport: 'Service Users', service_user_support: 'Service Users',
  suDocuments: 'Service Users', service_user_documents: 'Service Users',
  suReportHistory: 'Service Users', service_user_report_history: 'Service Users',
  properties: 'Property Management',
  propertyRooms: 'Property Management', property_rooms: 'Property Management',
  propertyFacilities: 'Property Management', property_facilities: 'Property Management',
  propertyAssets: 'Property Management', property_assets: 'Property Management',
  propertyCompliance: 'Property Management', property_compliance: 'Property Management',
  propertyDocuments: 'Property Management', property_documents: 'Property Management',
  propertyContacts: 'Property Management', property_contacts: 'Property Management',
  placements: 'Placements',
  gpRegistrations: 'GP Registrations', gp_registrations: 'GP Registrations',
  suOnboarding: 'Service Users Master', su_onboarding: 'Service Users Master',
  peepPlans: 'PEEP Tracker', peep_plans: 'PEEP Tracker', peepPlanHistory: 'PEEP Tracker', peep_plan_history: 'PEEP Tracker',
  suAttendance: 'SU Attendance', su_attendance_records: 'SU Attendance',
  absenceFollowups: 'SU Attendance', absence_followups: 'SU Attendance',
  transportFundingHistory: 'Transport Funding Requests', transport_funding_status_history: 'Transport Funding Requests',
  suHc2: 'GP Registrations', su_hc2_details: 'GP Registrations',
  oysterCards: 'Public Transport Tracker', oyster_cards: 'Public Transport Tracker',
  oysterCardEvents: 'Public Transport Tracker', oyster_card_events: 'Public Transport Tracker',
  oysterTransactions: 'Public Transport Tracker', oyster_card_transactions: 'Public Transport Tracker',
  suMeals: 'SU Meal Tracker', su_meal_records: 'SU Meal Tracker', suMealHistory: 'SU Meal Tracker', su_meal_record_history: 'SU Meal Tracker',
  suEducation: 'Service Users', su_education_details: 'Service Users',
  familyGroups: 'Family Groups', family_groups: 'Family Groups', familyMembers: 'Family Groups', family_members: 'Family Groups',
  suArchiveRequests: 'SU Archive', su_archive_requests: 'SU Archive',
  roomBeds: 'Room Management', room_beds: 'Room Management',
  inventoryItems: 'Room Management', inventory_items: 'Room Management',
  propertyInventoryStock: 'Room Management', property_inventory_stock: 'Room Management',
  roomInventory: 'Room Management', room_inventory: 'Room Management',
  inventoryMovements: 'Room Management', inventory_movements: 'Room Management',
  roomKitTemplates: 'Room Management', room_kit_templates: 'Room Management',
  roomIssues: 'Room Management', room_issues: 'Room Management',
  roomActivityLog: 'Room Management', room_activity_log: 'Room Management',
  mhComplaintWelfare: 'MH-Complaint Welfare Checks', mh_complaint_welfare_checks: 'MH-Complaint Welfare Checks',
  dailyLaundry: 'Daily Laundry Log', daily_laundry_logs: 'Daily Laundry Log',
  housekeeping: 'Housekeeping', housekeeping_logs: 'Housekeeping', housekeeping_room_logs: 'Housekeeping',
  foodConsumption: 'Food Consumption', food_consumption_reports: 'Food Consumption',
  foodBoxRequests: 'Food Box Requests', food_box_requests: 'Food Box Requests',
  auditLogs: 'Audit Logs', audit_logs: 'Audit Logs'
};
Object.assign(ENTITY_MODULE_LABELS, Object.fromEntries(Object.keys(SITE_REGISTER_FILE_FIELDS).map(t => [t, 'Site Registers'])));
export const moduleLabelFor = (entity?: string | null) => (entity && ENTITY_MODULE_LABELS[entity]) || entity || 'Settings';

/** Tables that store the full application record in `data`. */
export const DATA_TABLES = new Set(
  Object.entries(TABLE_COLUMNS).filter(([, cols]) => cols.has('data')).map(([t]) => t)
);

/**
 * Coerce to a number, or null when nothing was supplied.
 *
 * Deliberately distinct from `Number(x || fallback)`: a genuine 0 must survive
 * (0 items delivered is a real, meaningful reading) while an absent value must
 * become NULL rather than an invented figure.
 */
function numberOrNull(value: any): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toNum(value: any, fallback = 0): number {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function boolOrNull(value: any): boolean | null {
  if (value === true || value === 'true' || value === 'Yes' || value === 'yes' || value === 1) return true;
  if (value === false || value === 'false' || value === 'No' || value === 'no' || value === 0) return false;
  return null;
}

function coerce(value: any, type: ColType): any {
  if (value === undefined) return undefined;
  switch (type) {
    case 'int': {
      const n = numberOrNull(value);
      return n === null ? null : Math.trunc(n);
    }
    case 'num':
      return numberOrNull(value);
    case 'bool':
      return boolOrNull(value);
    case 'json':
      return value ?? null;
    case 'text':
    default:
      if (value === null) return null;
      return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUuid(val: any): boolean {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

/** Transport-only keys that must never be persisted as part of a record. */
const TRANSIENT_KEYS = new Set(['auditDetails', '_audit']);

/** A JSON-safe copy of the record: no functions, no undefined, no transport keys. */
export function sanitizeRecord(record: any): Record<string, any> {
  if (!record || typeof record !== 'object') return {};
  const clean = JSON.parse(JSON.stringify(record));
  for (const key of TRANSIENT_KEYS) delete clean[key];
  return clean;
}

/**
 * Maps a frontend record into a schema-compliant row.
 *
 * `allowedColumns` is the live column set for the table when known. It lets
 * writes succeed against a database that has not yet received the latest
 * migration (for example, before the `data` column exists) instead of failing
 * with an unknown-column error.
 */
export function toDatabaseRow(
  tableName: string,
  record: any,
  callerUserId?: string | null,
  allowedColumns?: Set<string> | null
): Record<string, any> {
  if (!record || typeof record !== 'object') return {};
  const validCols = allowedColumns || TABLE_COLUMNS[tableName];
  const nowIso = new Date().toISOString();
  const dbRow: Record<string, any> = {};

  // Preserve ID — profiles and UUID-backed finance tables must use valid UUIDs
  const isUuidTable = tableName === 'finance_bills' ||
    tableName === 'vendor_invoices' ||
    tableName === 'credit_card_bills' ||
    tableName === 'delivery_notes' ||
    tableName === 'finance_vendors' ||
    tableName === 'finance_approvals';

  if (record.id) {
    const rawId = String(record.id).trim();
    if (tableName === 'profiles') {
      if (isValidUuid(rawId)) {
        dbRow.id = rawId;
      }
    } else if (isUuidTable) {
      dbRow.id = isValidUuid(rawId) ? rawId : crypto.randomUUID();
    } else {
      dbRow.id = rawId;
    }
  } else if (isUuidTable) {
    dbRow.id = crypto.randomUUID();
  }

  // Safe caller UUID for created_by
  if (isValidUuid(callerUserId)) {
    dbRow.created_by = callerUserId;
  } else if (isValidUuid(record.createdBy || record.created_by)) {
    dbRow.created_by = record.createdBy || record.created_by;
  }

  if (FIELD_SPECS[tableName]) {
    for (const [field, column, type] of FIELD_SPECS[tableName]) {
      let value = coerce(record[field], type);
      if (value === '' && (column.endsWith('_date') || column === 'date_of_birth' || /(_at|_due|_until|_since|_expiry)$/.test(column))) {
        value = null;
      }
      if (value !== undefined) dbRow[column] = value;
    }
    for (const [column, fallback] of Object.entries(REQUIRED_SPEC_COLUMNS[tableName] || {})) {
      if (dbRow[column] === undefined || dbRow[column] === null || dbRow[column] === '') {
        dbRow[column] = fallback(record);
      }
    }
    if (isUuidTable) {
      if (isValidUuid(callerUserId)) {
        dbRow.submitted_by = callerUserId;
      } else if (isValidUuid(record.submittedBy || record.submitted_by)) {
        dbRow.submitted_by = record.submittedBy || record.submitted_by;
      } else if (!isValidUuid(dbRow.submitted_by)) {
        dbRow.submitted_by = DEFAULT_PROFILE_UUID;
      }
      if (dbRow.site_id) {
        dbRow.site_id = resolveSiteId(dbRow.site_id);
      }
      if (dbRow.status) {
        const s = String(dbRow.status).trim().toLowerCase().replace(/[\s-]+/g, '_');
        const validFinanceStatuses = new Set([
          'draft', 'submitted', 'under_review', 'verification_pending',
          'query_raised', 'awaiting_approval', 'approved', 'rejected',
          'payment_pending', 'partially_paid', 'paid',
          'reconciliation_pending', 'reconciled', 'cancelled'
        ]);
        if (validFinanceStatuses.has(s)) {
          dbRow.status = s;
        } else if (s === 'pending') {
          dbRow.status = 'submitted';
        } else if (s === 'received') {
          dbRow.status = 'under_review';
        } else if (s === 'active') {
          dbRow.status = 'approved';
        } else {
          dbRow.status = 'draft';
        }
      }
    }
  }

  switch (tableName) {
    case 'referrals': {
      dbRow.site = record.site || record.assignedSite || record.siteName || 'All Sites';
      dbRow.su_name = record.serviceUserName || record.suName || record.name || '';
      dbRow.su_port_reference = record.suPortReference || record.portRef || record.ref || '';
      dbRow.port_ref = record.suPortReference || record.portRef || record.ref || '';
      dbRow.room_number = String(record.roomNumber || record.roomNo || record.room || '');
      dbRow.date_referred = record.dateReferred || record.checkInDate || record.date || nowIso.split('T')[0];
      dbRow.referral_type = record.referralType || record.type || 'Single Adult';
      dbRow.reason = record.reason || '';
      dbRow.status = record.status || 'Active';
      dbRow.priority = record.priority || record.urgency || record.riskLevel || 'Normal';
      dbRow.actions_taken = record.actionsTaken || record.notesActionTaken || '';
      dbRow.assigned_to = record.assignedTo || record.allocatedWorker || record.laOfficerLeading || '';
      dbRow.follow_up_date = record.followUpDate || record.expectedCheckOutDate || null;

      // Pack extra & custom fields into notes JSON (read back when `data` is absent)
      const knownReferralKeys = new Set([
        'id', 'site', 'assignedSite', 'siteName', 'serviceUserName', 'suName', 'name',
        'suPortReference', 'portRef', 'ref', 'roomNumber', 'roomNo', 'room',
        'dateReferred', 'checkInDate', 'date', 'referralType', 'type', 'reason',
        'status', 'priority', 'actionsTaken', 'assignedTo', 'allocatedWorker',
        'followUpDate', 'notes', 'createdAt', 'updatedAt',
        'createdBy', 'created_at', 'updated_at', 'created_by',
        'attachments', 'attachmentUrl', 'attachment_url', 'fileUrl', 'file_url'
      ]);
      const extraFields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (!knownReferralKeys.has(k) && v !== undefined && typeof v !== 'function' && !TRANSIENT_KEYS.has(k)) {
          extraFields[k] = v;
        }
      }
      extraFields.attachments = Array.isArray(record.attachments) ? record.attachments : [];
      const refPrimaryAtt = extraFields.attachments.length > 0 ? extraFields.attachments[0] : null;
      const refLink = refPrimaryAtt?.url || refPrimaryAtt?.dataUrl || record.attachmentUrl || record.attachment_url || record.fileUrl || '';
      extraFields.attachmentUrl = refLink;
      extraFields.fileUrl = refLink;
      extraFields.userNotes = typeof record.notes === 'string' ? record.notes : '';
      dbRow.notes = JSON.stringify(extraFields);
      break;
    }

    case 'vulnerable_residents': {
      dbRow.site = record.site || record.assignedSite || record.siteName || 'All Sites';
      dbRow.su_name = record.serviceUserName || record.suName || record.name || '';
      dbRow.su_port_reference = record.suPortReference || record.portOrNassRef || record.portRef || '';
      dbRow.room_or_flat_no = String(record.roomNumber || record.roomNo || record.roomOrFlatNo || '');
      dbRow.vulnerability_category = record.vulnerabilityCategory || record.vulnerability || record.category || 'General';
      dbRow.risk_level = record.riskLevel || 'Medium';
      dbRow.description = record.description || record.carePlanSummary || record.notesActionTaken || (typeof record.notes === 'string' ? record.notes : '') || '';
      dbRow.care_plan = record.carePlan || record.carePlanSummary || record.sgTeamUpdate || '';
      dbRow.emergency_contact = record.emergencyContact || '';
      dbRow.status = record.status || 'Active';
      dbRow.last_review_date = record.lastReviewDate || record.lastAssessmentDate || null;
      dbRow.next_review_date = record.nextReviewDate || record.reviewDate || null;
      dbRow.flagged_by = record.raisedBy || record.flaggedBy || record.allocatedWorker || record.allocatedStaff || '';

      const knownVulnKeys = new Set([
        'id', 'site', 'assignedSite', 'siteName', 'serviceUserName', 'suName', 'name',
        'suPortReference', 'portOrNassRef', 'portRef', 'ref', 'roomNumber', 'roomNo',
        'roomOrFlatNo', 'vulnerabilityCategory', 'vulnerability', 'category', 'riskLevel',
        'description', 'carePlanSummary', 'notesActionTaken', 'carePlan', 'sgTeamUpdate',
        'emergencyContact', 'medicalNotes', 'status', 'lastReviewDate', 'lastAssessmentDate',
        'nextReviewDate', 'reviewDate', 'flaggedBy', 'allocatedWorker', 'allocatedStaff',
        'raisedBy', 'notes', 'createdAt', 'updatedAt', 'createdBy', 'created_at', 'updated_at',
        'created_by',
        'attachments', 'attachmentUrl', 'attachment_url', 'fileUrl', 'file_url'
      ]);
      const customVulnFields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (!knownVulnKeys.has(k) && v !== undefined && typeof v !== 'function' && !TRANSIENT_KEYS.has(k)) {
          customVulnFields[k] = v;
        }
      }

      // Sync attachments into the envelope so they survive round-trip
      const vulnAtts = Array.isArray(record.attachments) ? record.attachments : [];
      customVulnFields.attachments = vulnAtts;
      if (vulnAtts.length > 0) {
        const vulnPrimary = vulnAtts[0];
        const vulnLink = vulnPrimary?.url || vulnPrimary?.dataUrl || '';
        customVulnFields.attachmentUrl = vulnLink;
        customVulnFields.fileUrl = vulnLink;
      } else {
        // Explicit clear: remove stale URLs from the envelope
        delete customVulnFields.attachmentUrl;
        delete customVulnFields.attachment_url;
        delete customVulnFields.fileUrl;
        delete customVulnFields.file_url;
      }

      if (Object.keys(customVulnFields).length > 0 || (record.medicalNotes && typeof record.medicalNotes !== 'string')) {
        dbRow.medical_notes = JSON.stringify({
          _text: typeof record.medicalNotes === 'string' ? record.medicalNotes : '',
          ...customVulnFields
        });
      } else {
        dbRow.medical_notes = record.medicalNotes || '';
      }
      break;
    }

    case 'challenging_behavior': {
      dbRow.site = record.site || record.assignedSite || record.siteName || 'All Sites';
      dbRow.name = record.serviceUserName || record.name || record.suName || '';
      dbRow.port_ref = record.suPortReference || record.portRef || record.ref || '';
      dbRow.room_or_flat_no = String(record.roomNumber || record.roomNo || record.roomOrFlatNo || '');
      dbRow.date_of_incident = record.incidentDate || record.dateOfIncident || record.date || nowIso.split('T')[0];
      dbRow.type_of_issue = record.incidentType || record.typeOfIssue || record.category || 'Incident';
      dbRow.risk_to_others = record.severity || record.riskToOthers || record.riskFactor || record.riskLevel || 'Low';
      dbRow.description = record.description || record.incidentDescription || record.triggerFactors || (typeof record.notes === 'string' ? record.notes : '') || '';
      // BOOLEAN columns: write real booleans.
      dbRow.police_involved = record.policeInvolved === true || record.policeInvolved === 'Yes' || record.policeCalled === true;
      dbRow.police_cad_number = record.policeCadNumber || '';
      dbRow.warning_issued = record.warningIssued === true || record.warningIssued === 'Yes';
      dbRow.warning_level = record.warningLevel || record.warningFlag || '';
      dbRow.status = record.status || 'Open';
      dbRow.logged_by = record.raisedBy || record.loggedBy || record.reportedBy || record.staffName || '';

      const knownChallengingKeys = new Set([
        'id', 'site', 'assignedSite', 'siteName', 'serviceUserName', 'name', 'suName',
        'suPortReference', 'portRef', 'ref', 'roomNumber', 'roomNo', 'roomOrFlatNo',
        'dateOfIncident', 'incidentDate', 'typeOfIssue', 'incidentType', 'category',
        'severity', 'riskToOthers', 'riskLevel', 'description', 'incidentDescription',
        'triggerFactors', 'policeInvolved', 'policeCalled', 'policeCadNumber', 'warningIssued',
        'warningLevel', 'warningFlag', 'actionTaken', 'actionsTaken', 'deEscalationProtocol',
        'status', 'loggedBy', 'reportedBy', 'staffName', 'notes', 'createdAt',
        'updatedAt', 'createdBy', 'created_at', 'updated_at', 'created_by',
        'attachments', 'attachmentUrl', 'attachment_url', 'fileUrl', 'file_url'
      ]);
      const customChallengingFields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (!knownChallengingKeys.has(k) && v !== undefined && typeof v !== 'function' && !TRANSIENT_KEYS.has(k)) {
          customChallengingFields[k] = v;
        }
      }

      // Sync attachments in actions_taken envelope
      const chalAtts = Array.isArray(record.attachments) ? record.attachments : [];
      customChallengingFields.attachments = chalAtts;
      if (chalAtts.length > 0) {
        const chalPrimary = chalAtts[0];
        const chalLink = chalPrimary?.url || chalPrimary?.dataUrl || record.attachmentUrl || record.fileUrl || '';
        customChallengingFields.attachmentUrl = chalLink;
        customChallengingFields.fileUrl = chalLink;
      } else {
        delete customChallengingFields.attachmentUrl;
        delete customChallengingFields.attachment_url;
        delete customChallengingFields.fileUrl;
        delete customChallengingFields.file_url;
      }

      // Guard: Ensure reviewBySGTeam is never mistakenly saved with hotel/property name
      if (customChallengingFields.reviewBySGTeam) {
        const rev = String(customChallengingFields.reviewBySGTeam);
        if (
          rev.toLowerCase().includes('hotel') ||
          rev.toLowerCase().includes('stansted') ||
          rev.toLowerCase().includes('ibis') ||
          rev === dbRow.site
        ) {
          customChallengingFields.reviewBySGTeam = '';
        }
      }

      const rawActionTaken = record.actionTaken || record.actionsTaken || record.deEscalationProtocol || '';
      if (Object.keys(customChallengingFields).length > 0) {
        dbRow.actions_taken = JSON.stringify({
          _text: rawActionTaken,
          ...customChallengingFields
        });
      } else {
        dbRow.actions_taken = rawActionTaken;
      }
      break;
    }

    case 'maintenance_records': {
      dbRow.site = record.site || record.assignedSite || record.siteName || 'All Sites';
      dbRow.room_or_area = String(record.room || record.roomNumber || record.location || record.roomOrArea || record.roomNo || 'General Area');
      dbRow.defect_status = record.defectStatus || record.status || 'Reported';
      dbRow.description = record.description || record.notes || '';
      dbRow.contractor = record.allocatedContractor || record.contractor || '';
      dbRow.contractor_quote = toNum(record.costEstimate ?? record.contractorQuote, 0);
      dbRow.priority = record.priority || 'Normal';
      dbRow.reported_date = record.date || record.reportedDate || record.createdAt?.split('T')[0] || nowIso.split('T')[0];
      dbRow.completion_date = record.actualClosedDate || record.completionDate || record.completedDate || record.targetCompletionDate || null;
      dbRow.sign_off_status = record.signOffStatus || (record.defectStatus === 'Completed' || record.action === 'Closed' ? 'Signed Off' : 'Pending');
      dbRow.category = record.criteriaCode || record.issueCategory || record.category || 'General';
      dbRow.reported_by = record.raisedBy || record.reportedBy || record.loggedBy || '';
      dbRow.reported_time = record.reportedTime || '';
      dbRow.actual_closed_time = record.actualClosedTime || '';
      // Typed copy of the Complete By time (also kept in the notes envelope below), so it can be
      // indexed and compared in SQL. Left untouched when the record does not carry a due date.
      if (record.closeDueDate !== undefined) dbRow.complete_by = londonLocalToIso(record.closeDueDate);
      // The galleries themselves (beforeImages / afterImages) travel in the notes envelope below. The typed columns keep the
      // first image's link (never an embedded data: URI) and upload time, for reports that read the columns directly.
      const imgLink = (list: any) => {
        const u = Array.isArray(list) && list[0] ? (list[0].url || '') : '';
        return typeof u === 'string' && !u.startsWith('data:') ? u : '';
      };
      const imgTime = (list: any) => (Array.isArray(list) && list[0]?.uploadedAt) || '';
      dbRow.before_picture_url = record.beforePictureUrl || imgLink(record.beforeImages) || (Array.isArray(record.beforePictures) && record.beforePictures[0]?.url) || '';
      dbRow.before_picture_date = record.beforePictureDate || imgTime(record.beforeImages) || '';
      dbRow.after_picture_url = record.afterPictureUrl || imgLink(record.afterImages) || (Array.isArray(record.afterPictures) && record.afterPictures[0]?.url) || '';
      dbRow.after_picture_date = record.afterPictureDate || imgTime(record.afterImages) || '';

      const knownMaintKeys = new Set([
        'id', 'site', 'assignedSite', 'siteName', 'room', 'roomNumber', 'location',
        'roomOrArea', 'roomNo', 'defectStatus', 'status', 'description', 'allocatedContractor',
        'contractor', 'costEstimate', 'contractorQuote', 'priority', 'date', 'reportedDate',
        'reportedTime', 'reported_time', 'createdAt', 'completionDate', 'actualClosedDate', 'actualClosedTime',
        'actual_closed_time', 'closureDateTime', 'completedDate', 'targetCompletionDate',
        'beforePictures', 'beforePictureUrl', 'beforePictureDate', 'afterPictures', 'afterPictureUrl', 'afterPictureDate',
        'signOffStatus', 'action', 'criteriaCode', 'issueCategory', 'category', 'raisedBy',
        'reportedBy', 'loggedBy', 'notes', 'userNotes', 'progress', 'priorityTimeScale',
        'closeDueDate', 'actualCost', 'updatedAt', 'createdBy', 'created_at', 'updated_at',
        'created_by',
        'attachments', 'attachmentUrl', 'attachment_url', 'fileUrl', 'file_url'
      ]);
      const customMaintFields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (!knownMaintKeys.has(k) && v !== undefined && typeof v !== 'function' && !TRANSIENT_KEYS.has(k)) {
          customMaintFields[k] = v;
        }
      }

      // Sync attachments into envelope
      const maintAtts = Array.isArray(record.attachments) ? record.attachments : [];
      customMaintFields.attachments = maintAtts;
      if (maintAtts.length > 0) {
        const maintPrimary = maintAtts[0];
        const maintLink = maintPrimary?.url || maintPrimary?.dataUrl || '';
        customMaintFields.attachmentUrl = maintLink;
        customMaintFields.fileUrl = maintLink;
      } else {
        delete customMaintFields.attachmentUrl;
        delete customMaintFields.attachment_url;
        delete customMaintFields.fileUrl;
        delete customMaintFields.file_url;
      }

      const extraMaint = {
        ...customMaintFields,
        location: record.location || dbRow.room_or_area,
        room: record.room || '',
        action: record.action || (record.defectStatus === 'Completed' ? 'Closed' : 'Open'),
        progress: record.progress || '',
        priorityTimeScale: record.priorityTimeScale || '',
        closeDueDate: record.closeDueDate || '',
        actualClosedDate: record.actualClosedDate || '',
        criteriaCode: record.criteriaCode || '',
        actualCost: record.actualCost || 0,
        userNotes: typeof record.notes === 'string' ? record.notes : ''
      };
      dbRow.notes = JSON.stringify(extraMaint);
      break;
    }

    case 'spcd_records': {
      const siteName = record.siteName || record.site || 'All Sites';
      const suName = record.suName || record.serviceUserName || record.name || '';
      const suPortReference = record.suPortReference || record.portRef || record.ref || '';
      const date = record.date || record.checkDate || record.declarationDate || (record.createdAt ? record.createdAt.slice(0, 10) : nowIso.split('T')[0]);
      const staffReporting = record.staffReporting || record.raisedBy || record.officerName || record.staffName || '';
      const sgReview = record.sgReview || record.status || 'Pending Safeguarding Lead Review';
      const isArchived = record.isArchived === true || record.isArchived === 'true';
      const dateLeft = record.dateLeft || record.expiresDate || null;

      const spcdAtts = Array.isArray(record.attachments) ? record.attachments : [];
      const spcdPrimaryLink = spcdAtts.length > 0
        ? (spcdAtts[0]?.url || spcdAtts[0]?.dataUrl || '')
        : '';

      const fullPayload = {
        ...sanitizeRecord(record),
        date,
        siteName,
        site: siteName,
        roomNumber: record.roomNumber || record.room || record.room_no || '',
        staffReporting,
        raisedBy: staffReporting,
        suName,
        serviceUserName: suName,
        suPortReference,
        suDob: record.suDob || record.dob || '',
        briefDescriptionActionTaken: record.briefDescriptionActionTaken || record.description || record.observations || record.comments || '',
        followUpNotes: record.followUpNotes || record.notes || '',
        updates: record.updates || '',
        sgReview,
        isArchived,
        dateLeft,
        reasonForLeaving: record.reasonForLeaving || null,
        attachments: spcdAtts,
        attachmentUrl: spcdPrimaryLink,
        fileUrl: spcdPrimaryLink
      };

      dbRow.site_name = siteName;
      dbRow.su_name = suName;
      dbRow.su_port_reference = suPortReference;
      dbRow.check_type = 'SPCD Case';
      dbRow.status = isArchived ? 'Archived' : (sgReview || 'Active');
      dbRow.declaration_date = date;
      dbRow.officer_name = staffReporting;
      dbRow.verified = true;
      dbRow.comments = JSON.stringify(fullPayload);
      dbRow.expires_date = dateLeft;
      break;
    }

    case 'sites': {
      dbRow.name = record.name || '';
      dbRow.site_name = record.name || '';
      dbRow.pid = record.pid || record.code || `SITE-${record.id || Math.floor(Math.random() * 1000)}`;
      dbRow.site_code = record.pid || record.code || `SITE-${record.id || Math.floor(Math.random() * 1000)}`;
      dbRow.city = record.city || 'London';
      dbRow.total_rooms = Math.trunc(toNum(record.totalRooms ?? record.capacity, 20));
      dbRow.active_residents = Math.trunc(toNum(record.activeResidents ?? record.occupiedRooms, 0));
      dbRow.status = record.status || 'Active';
      dbRow.manager_name = record.leadOfficer || record.managerName || '';
      dbRow.manager_email = record.contactEmail || record.managerEmail || '';
      dbRow.manager_phone = record.contactNumber || record.managerPhone || '';
      dbRow.address_line_1 = record.addressLine1 || record.address || '';

      const knownSiteKeys = new Set([
        'id', 'name', 'pid', 'code', 'address', 'addressLine1', 'city', 'totalRooms',
        'capacity', 'activeResidents', 'occupiedRooms', 'status', 'managerName', 'leadOfficer',
        'managerEmail', 'contactEmail', 'managerPhone', 'contactNumber', 'createdAt', 'updatedAt',
        'createdBy', 'created_at', 'updated_at', 'created_by'
      ]);
      const customSiteFields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (!knownSiteKeys.has(k) && v !== undefined && typeof v !== 'function' && !TRANSIENT_KEYS.has(k)) {
          customSiteFields[k] = v;
        }
      }

      const rawAddress = record.address || record.addressLine1 || '';
      if (Object.keys(customSiteFields).length > 0) {
        dbRow.address = JSON.stringify({
          _text: rawAddress,
          ...customSiteFields
        });
      } else {
        dbRow.address = rawAddress;
      }
      break;
    }

    case 'laundry_logs': {
      dbRow.site = record.site || record.assignedSite || 'All Sites';
      dbRow.room_no = String(record.roomNumber || record.roomNo || 'N/A');
      dbRow.resident_name = record.serviceUserName || record.residentName || record.suName || '';
      dbRow.ref = record.suPortReference || record.ref || '';
      dbRow.date = record.date || record.dropOffDate || record.startDate || nowIso.split('T')[0];
      // Counted quantities are attested figures — store what was supplied, or NULL.
      dbRow.tokens_issued = numberOrNull(record.tokensIssued ?? record.bagCount);
      dbRow.bag_count = numberOrNull(record.bagCount);
      dbRow.dirty_laundry_sent = numberOrNull(record.dirtyLaundrySent ?? record.bagCount);
      dbRow.clean_laundry_returned = numberOrNull(record.cleanLaundryReturned);
      dbRow.discrepancies = typeof record.discrepancies === 'string'
        ? record.discrepancies
        : (record.hasDiscrepancy || record.discrepancies === true ? 'Discrepancy Reported' : 'None');
      dbRow.discrepancy_count = Math.trunc(toNum(record.discrepanciesCount ?? record.discrepancyCount, 0));
      dbRow.remarks_actions_taken = record.remarksActionsTaken || record.remarks || '';
      dbRow.status = record.status || 'Pending';
      dbRow.staff_initials = record.staffInitials || record.staffName || record.loggedBy || 'Staff';

      const isPropertyLog = record.periodType || record.periodLabel || String(record.id || '').startsWith('prop-lau');
      if (isPropertyLog) {
        dbRow.notes = JSON.stringify({
          _type: 'property_laundry_log',
          periodType: record.periodType || 'Weekly',
          periodLabel: record.periodLabel || '',
          startDate: record.startDate || record.date || '',
          endDate: record.endDate || record.date || '',
          hasDiscrepancy: !!record.hasDiscrepancy,
          discrepancyDetails: record.discrepancyDetails || '',
          loggedBy: record.loggedBy || record.staffInitials || 'Staff',
          rawNotes: record.notes || ''
        });
      } else {
        dbRow.notes = typeof record.notes === 'string' ? record.notes : '';
      }
      break;
    }

    case 'hot_food_logs': {
      dbRow.site = record.site || record.assignedSite || 'All Sites';
      dbRow.date = record.date || record.mealDate || record.startDate || (record.createdAt ? String(record.createdAt).slice(0, 10) : nowIso.split('T')[0]);
      dbRow.meal_type = record.mealType || (record.dailyCounts ? 'Buffet' : 'Dinner');
      dbRow.vendor_name = record.vendorName || record.vendor || record.supplierName || null;
      dbRow.supplier_name = record.supplierName || record.vendorName || record.vendor || null;
      dbRow.meals_delivered = numberOrNull(record.mealsDelivered ?? record.servings ?? record.mealsOrdered);
      dbRow.temperature_c = numberOrNull(record.temperatureC ?? record.tempCheckedCelsius ?? record.temperatureReadingC);
      dbRow.quality_check = record.qualityCheck || record.status || null;
      dbRow.staff_name = record.staffName || record.deliveredBy || record.lastUpdatedBy || record.updatedBy || null;
      dbRow.staff_signoff = record.staffSignoff || record.staffName || record.deliveredBy || null;

      const isVendorBuffet = record.dailyCounts || record.weekRange || String(record.id || '').startsWith('vendor-bf');
      if (isVendorBuffet) {
        dbRow.notes = JSON.stringify({
          _type: 'vendor_buffet_log',
          vendor: record.vendor || record.vendorName || 'A&M',
          weekRange: record.weekRange || '',
          startDate: record.startDate || record.date || '',
          endDate: record.endDate || record.date || '',
          dailyCounts: record.dailyCounts || {},
          updatedBy: record.lastUpdatedBy || record.updatedBy || record.staffName || '',
          rawNotes: record.notes || ''
        });
      } else {
        dbRow.notes = typeof record.notes === 'string' ? record.notes : '';
      }
      break;
    }

    case 'escalations': {
      const suName = record.suName || record.name || (record.residentName || '');
      const incidentType = record.incidentType || record.incidentTitle || record.title || 'Safeguarding Incident';
      const urgency = record.urgency || record.severity || 'High';
      const status = record.status || 'Active';
      const personReporting = record.personReporting || record.reportedBy || record.submittedBy || record.staffName || '';
      const reportedAuthorities = record.reportedAuthorities || record.assignedTo || record.escalatedTo || '';
      const actionTaken = record.actionTaken || record.resolutionNotes || record.immediateAction || '';

      const escAtts = Array.isArray(record.attachments) ? record.attachments : [];
      const escPrimaryLink = escAtts.length > 0
        ? (escAtts[0]?.url || escAtts[0]?.dataUrl || '')
        : '';
      const fullPayload = {
        ...sanitizeRecord(record),
        suName,
        suPortNassRef: record.suPortNassRef || record.refNumber || record.portRef || '',
        dateOfIncident: record.dateOfIncident || (record.dateTime ? String(record.dateTime).slice(0, 10) : '') || record.incidentDate || (record.createdAt ? String(record.createdAt).slice(0, 10) : nowIso.split('T')[0]),
        personReporting,
        incidentType,
        wlIssued: record.wlIssued || 'No',
        reportedAuthorities,
        incidentNotes: record.incidentNotes || record.incidentSummary || record.description || record.notes || '',
        actionTaken,
        urgency,
        status,
        attachments: escAtts,
        // Sync primary URL fields (clear stale data: URIs when no attachments)
        attachmentUrl: escPrimaryLink,
        attachment_url: escPrimaryLink,
        fileUrl: escPrimaryLink,
        file_url: escPrimaryLink
      };

      dbRow.site = record.site || record.assignedSite || record.siteName || 'All Sites';
      dbRow.title = suName ? `${suName} - ${incidentType}` : incidentType;
      dbRow.category = incidentType;
      dbRow.severity = urgency;
      dbRow.status = status;
      dbRow.description = JSON.stringify(fullPayload);
      dbRow.reported_by = personReporting;
      dbRow.assigned_to = reportedAuthorities;
      dbRow.resolution_notes = actionTaken;
      break;
    }

    case 'documents': {
      dbRow.title = record.documentTitle || record.title || 'Document';
      dbRow.category = record.category || 'General';
      dbRow.site = record.site || 'All Sites';
      const atts = Array.isArray(record.attachments) ? record.attachments : [];
      dbRow.attachments = atts;
      if (atts.length > 0) {
        const primary = atts[0];
        const link = primary?.url || primary?.dataUrl || record.fileUrl || '';
        dbRow.file_url = link;
        dbRow.attachment_url = link;
      } else if (record.attachments !== undefined) {
        dbRow.file_url = null;
        dbRow.attachment_url = null;
        if (record.fileUrl) record.fileUrl = '';
        if (record.attachmentUrl) record.attachmentUrl = '';
        if (record.storagePath) record.storagePath = '';
      } else {
        dbRow.file_url = record.fileUrl || record.storagePath || null;
      }
      dbRow.file_size = typeof record.fileSize === 'string'
        ? record.fileSize
        : `${Math.round(toNum(record.fileSizeKb, toNum(record.fileSizeBytes, 1024) / 1024))} KB`;
      dbRow.uploaded_by = record.uploadedBy || 'Staff';
      dbRow.uploaded_date = record.uploadDate || record.uploadedDate || record.createdAt?.split('T')[0] || nowIso.split('T')[0];
      dbRow.version = record.version || '1.0';
      break;
    }

    case 'profiles': {
      // profiles.id MUST be set by the caller to match auth.users.id
      dbRow.email = record.email ? String(record.email).toLowerCase().trim() : '';
      dbRow.name = record.name || '';
      dbRow.role = record.role || 'Staff';
      dbRow.assigned_site = record.assignedSite || record.assigned_site || (Array.isArray(record.assignedSites) ? record.assignedSites[0] : 'All Sites');
      dbRow.status = record.status || 'Active';
      break;
    }

    case 'user_groups': {
      dbRow.name = record.name || '';
      dbRow.description = record.description || '';
      dbRow.assigned_property = record.assignedProperty || (Array.isArray(record.assignedProperties) ? record.assignedProperties[0] : '');
      dbRow.assigned_properties = Array.isArray(record.assignedProperties) ? record.assignedProperties : [dbRow.assigned_property];
      dbRow.user_ids = Array.isArray(record.userIds) ? record.userIds : [];
      break;
    }

    case 'data_change_requests': {
      dbRow.module = record.module || record.tableName || 'General';
      dbRow.action_type = record.requestType || record.actionType || 'UPDATE';
      dbRow.requested_by = record.requestedBy || 'Staff';
      dbRow.site = record.site || 'All Sites';
      dbRow.status = record.status || 'Pending';
      dbRow.reason = record.reason || '';
      dbRow.payload = typeof record.payload === 'object' && record.payload !== null
        ? record.payload
        : {
            recordId: record.recordId ?? null,
            recordTitle: record.recordTitle ?? null,
            proposedChanges: record.proposedChanges ?? record.requestedChanges ?? null,
            requestedByRole: record.requestedByRole ?? null,
            reviewedBy: record.reviewedBy ?? null,
            reviewedAt: record.reviewedAt ?? null,
            reviewNotes: record.reviewNotes ?? null
          };
      break;
    }

    case 'audit_trails': {
      dbRow.timestamp = record.timestamp || nowIso;
      dbRow.user = record.user || record.performedByUser || record.userName || 'Staff';
      if (isValidUuid(record.userId || record.user_id)) {
        dbRow.user_id = record.userId || record.user_id;
      }
      dbRow.role = record.role || record.performedByRole || 'Staff';
      dbRow.action = record.action || 'UPDATE';
      dbRow.details = record.details || '';
      dbRow.site = record.site || 'All Sites';
      dbRow.module = record.module || record.entityType || record.entity_type || null;
      dbRow.entity_type = record.entityType || record.entity_type || record.module || 'General';
      dbRow.target_label = record.targetItem || record.targetLabel || null;
      const entityId = record.entityId ?? record.entity_id ?? record.targetItem;
      dbRow.entity_id = entityId !== undefined && entityId !== null ? String(entityId) : null;
      break;
    }

    case 'password_audit_logs': {
      dbRow.timestamp = record.timestamp || nowIso;
      dbRow.admin_email = record.adminEmail || record.admin_email || '';
      dbRow.target_email = record.targetEmail || record.target_email || '';
      dbRow.target_user_id = record.targetUserId || record.target_user_id || '';
      dbRow.action = record.action || 'UPDATE_PASSWORD';
      dbRow.status = record.status || 'SUCCESS';
      dbRow.error = record.error || null;
      break;
    }

    default: {
      if (!FIELD_SPECS[tableName]) {
        // Generic fallback: snake_case keys, filtered against known columns below
        for (const [k, v] of Object.entries(record)) {
          const snakeKey = k.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
          dbRow[snakeKey] = v;
        }
      }
    }
  }

  // Universal file attachments and primary generated link mapping
  if (record.attachments !== undefined) {
    let rawAtts: any[] = [];
    if (Array.isArray(record.attachments)) {
      rawAtts = record.attachments;
    } else if (typeof record.attachments === 'string' && record.attachments.trim().startsWith('[')) {
      try { rawAtts = JSON.parse(record.attachments); } catch { rawAtts = []; }
    }
    // A file attached in the browser carries the same base64 in both `dataUrl` and `url`; keep it once.
    rawAtts = rawAtts.map((a: any) => {
      if (a && typeof a === 'object' && typeof a.url === 'string' && a.url.startsWith('data:') && a.url === a.dataUrl) {
        const { url: _dup, ...rest } = a;
        return rest;
      }
      return a;
    });
    dbRow.attachments = rawAtts;
    if (rawAtts.length > 0) {
      const primaryAtt = rawAtts[0];
      const genLink = primaryAtt?.url || primaryAtt?.dataUrl || record.attachmentUrl || record.attachment_url || record.fileUrl || null;
      // A data: URI is the file itself and already lives in `attachments`; storing it again here
      // multiplies the row size (readers blank data: links anyway, see sanitizeRowAttachments).
      const storableLink = typeof genLink === 'string' && genLink.startsWith('data:') ? null : genLink;
      dbRow.attachment_url = storableLink;
      dbRow.file_url = storableLink;
    } else {
      dbRow.attachment_url = null;
      dbRow.file_url = null;
      // Also scrub the in-memory record so sanitizeRecord writes clean fields into the data column
      if (record.attachmentUrl) record.attachmentUrl = '';
      if (record.attachment_url) record.attachment_url = '';
      if (record.fileUrl) record.fileUrl = '';
      if (record.file_url) record.file_url = '';
      if (record.storagePath) record.storagePath = '';
      if (record.storage_path) record.storage_path = '';
    }
  } else if (record.attachmentUrl || record.attachment_url || record.fileUrl || record.file_url) {
    const link = record.attachmentUrl || record.attachment_url || record.fileUrl || record.file_url;
    dbRow.attachment_url = link;
    if (!dbRow.file_url) dbRow.file_url = link;
  }

  // Full-fidelity copy of the application record.
  if (DATA_TABLES.has(tableName)) {
    dbRow.data = sanitizeRecord(record);
    // The file bytes live in the `attachments` column. Repeating them inside `data` doubles every upload
    // (and pushes larger files over the request limit), so `data` keeps only the file details.
    if (validCols?.has('attachments') && Array.isArray(dbRow.attachments) && Array.isArray(dbRow.data.attachments)) {
      dbRow.data.attachments = dbRow.data.attachments.map((a: any) => {
        if (!a || typeof a !== 'object') return a;
        const { dataUrl: _d, url: _u, ...meta } = a;
        return typeof _u === 'string' && !_u.startsWith('data:') ? { ...meta, url: _u } : meta;
      });
      for (const k of ['attachmentUrl', 'attachment_url', 'fileUrl', 'file_url']) {
        if (typeof dbRow.data[k] === 'string' && dbRow.data[k].startsWith('data:')) dbRow.data[k] = '';
      }
    }
  }

  // Site registers keep each uploaded file once, in its own column; the `data` copy holds only the file details.
  const registerFileKeys = SITE_REGISTER_FILE_FIELDS[tableName];
  if (registerFileKeys && dbRow.data && typeof dbRow.data === 'object') {
    for (const k of registerFileKeys) {
      if (!Array.isArray(dbRow.data[k])) continue;
      dbRow.data[k] = dbRow.data[k].map((a: any) => {
        if (!a || typeof a !== 'object') return a;
        const { dataUrl: _d, url: _u, ...meta } = a;
        return typeof _u === 'string' && !_u.startsWith('data:') ? { ...meta, url: _u } : meta;
      });
    }
  }

  // Strict column whitelist filter: drop ANY column the table does not have.
  if (validCols) {
    const finalFiltered: Record<string, any> = {};
    for (const [k, v] of Object.entries(dbRow)) {
      if (validCols.has(k) && v !== undefined) {
        finalFiltered[k] = v;
      }
    }
    return finalFiltered;
  }

  return dbRow;
}

/** Record stored in `data`, re-anchored on the row's id and timestamps; null when absent. */
function fromDataColumn(row: any): any | null {
  const data = row?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length === 0) {
    return null;
  }
  return {
    ...data,
    id: row.id,
    createdAt: data.createdAt ?? row.created_at,
    updatedAt: row.updated_at ?? data.updatedAt,
  };
}

function parseJsonObject(value: any): Record<string, any> {
  if (typeof value !== 'string' || !value.trim().startsWith('{')) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function categorical(value: any, whenTrue: string, whenFalse: string, fallback: string): string {
  if (typeof value === 'string' && value !== '') return value;
  if (value === true) return whenTrue;
  if (value === false) return whenFalse;
  return fallback;
}

/**
 * Sanitize attachment fields on a converted record.
 *
 * When `attachments` is explicitly an empty array, clear any stale
 * `attachmentUrl` / `fileUrl` strings so the frontend never synthesizes
 * a phantom "DOC" badge from a lingering `data:` base64 URI or an
 * orphaned URL.
 *
 * When `attachments` has items, sync the primary URL fields to the first
 * attachment's link.
 */
function sanitizeRowAttachments(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;

  let atts = obj.attachments;
  if (typeof atts === 'string' && atts.trim().startsWith('[')) {
    try {
      atts = JSON.parse(atts);
      obj.attachments = atts;
    } catch {
      obj.attachments = [];
      atts = obj.attachments;
    }
  }

  if (Array.isArray(atts)) {
    if (atts.length === 0) {
      // Explicit empty: erase any residual URL strings
      obj.attachmentUrl = '';
      obj.attachment_url = '';
      obj.fileUrl = '';
      obj.file_url = '';
      obj.storagePath = '';
      obj.storage_path = '';
    } else {
      // Sync primary URL fields to the first attachment
      const primary = atts[0];
      const link = primary?.url || primary?.dataUrl || '';
      if (link) {
        obj.attachmentUrl = link;
        obj.attachment_url = link;
        obj.fileUrl = link;
        obj.file_url = link;
      }
    }
  } else {
    // If attachments is null/undefined, ensure it defaults to empty array
    obj.attachments = [];
    if (typeof obj.attachmentUrl === 'string' && obj.attachmentUrl.startsWith('data:')) obj.attachmentUrl = '';
    if (typeof obj.attachment_url === 'string' && obj.attachment_url.startsWith('data:')) obj.attachment_url = '';
    if (typeof obj.fileUrl === 'string' && obj.fileUrl.startsWith('data:')) obj.fileUrl = '';
    if (typeof obj.file_url === 'string' && obj.file_url.startsWith('data:')) obj.file_url = '';
  }

  // Guard against stale data: URIs or 'null'/'undefined' string values
  for (const key of ['attachmentUrl', 'attachment_url', 'fileUrl', 'file_url', 'storagePath', 'storage_path'] as const) {
    if (typeof obj[key] === 'string' && (obj[key].startsWith('data:') || obj[key] === 'null' || obj[key] === 'undefined')) {
      obj[key] = '';
    }
  }

  return obj;
}

/**
 * Converts a database row back into the rich frontend model.
 */
/**
 * Only tables that really carry an attachments list go through sanitizeRowAttachments. That step treats a missing list
 * as "no files" and blanks fileUrl, which erased the stored file of tables that keep their file directly in file_url
 * (Property and Service User documents), so their View / Download buttons never appeared.
 */
function tableHasAttachmentsList(tableName: string): boolean {
  return (FIELD_SPECS[tableName] || []).some(([field]) => field === 'attachments') || TABLE_COLUMNS[tableName]?.has('attachments') === true;
}

export function fromDatabaseRow(tableName: string, row: any): any {
  if (!row || typeof row !== 'object') return row;

  if (DATA_TABLES.has(tableName)) {
    const fromData = fromDataColumn(row);
    if (fromData) {
      if (FIELD_SPECS[tableName]) {
        const typed: Record<string, any> = {};
        for (const [field, column, type] of FIELD_SPECS[tableName]) {
            if (row[column] !== null && row[column] !== undefined) {
              typed[field] = coerce(row[column], type);
            } else if (fromData && fromData[field] !== undefined) {
              typed[field] = fromData[field];
            } else {
              typed[field] = (type === 'int' || type === 'num' ? null : '');
            }
          }
          let atts = typed.attachments !== undefined ? typed.attachments : fromData.attachments;
          if (Array.isArray(row.attachments) && row.attachments.length > 0) atts = row.attachments;
        if (typeof atts === 'string' && atts.trim().startsWith('[')) {
          try { atts = JSON.parse(atts); } catch { atts = []; }
        }
        const combined = {
          ...fromData,
          ...typed,
          id: row.id,
          createdAt: fromData.createdAt ?? row.created_at,
          updatedAt: row.updated_at ?? fromData.updatedAt
        };
        if (!tableHasAttachmentsList(tableName) && fromData.attachments === undefined && row.attachments === undefined) return combined;
        return sanitizeRowAttachments({ ...combined, attachments: Array.isArray(atts) ? atts : [] });
      }
      const rowAtts = typeof row.attachments === 'string' && row.attachments.trim().startsWith('[')
        ? (() => { try { return JSON.parse(row.attachments); } catch { return []; } })()
        : row.attachments;
      if (Array.isArray(rowAtts) && rowAtts.length > 0) {
        // The column holds the file bytes; `data` only holds their details.
        fromData.attachments = rowAtts;
      } else if (row.attachments && (!fromData.attachments || fromData.attachments.length === 0)) {
        try {
          fromData.attachments = typeof row.attachments === 'string' ? JSON.parse(row.attachments) : row.attachments;
        } catch {
          fromData.attachments = row.attachments;
        }
      }
      if (row.attachment_url && !fromData.attachmentUrl) {
        fromData.attachmentUrl = row.attachment_url;
      }
      return sanitizeRowAttachments(fromData);
    }
  }

  if (FIELD_SPECS[tableName]) {
    const obj: Record<string, any> = { id: row.id };
    for (const [field, column, type] of FIELD_SPECS[tableName]) {
      if (row[column] !== undefined && row[column] !== null) {
        obj[field] = coerce(row[column], type);
      }
    }
    obj.createdAt = row.created_at;
    obj.updatedAt = row.updated_at;
    if (!tableHasAttachmentsList(tableName) && row.attachments === undefined) return obj;
    let atts = obj.attachments;
    if (typeof atts === 'string' && atts.trim().startsWith('[')) {
      try { atts = JSON.parse(atts); } catch { atts = []; }
    }
    obj.attachments = Array.isArray(atts) ? atts : [];
    return sanitizeRowAttachments(obj);
  }

  switch (tableName) {
    case 'referrals': {
      const extra = parseJsonObject(row.notes);
      const result = {
        ...extra,
        id: row.id,
        site: row.site,
        serviceUserName: row.su_name,
        suName: row.su_name,
        suPortReference: row.su_port_reference || row.port_ref,
        portRef: row.port_ref || row.su_port_reference,
        roomNumber: row.room_number,
        dateReferred: row.date_referred,
        checkInDate: row.date_referred,
        referralType: row.referral_type,
        reason: row.reason,
        status: row.status,
        priority: row.priority,
        urgency: extra.urgency || row.priority || 'Medium',
        actionsTaken: row.actions_taken,
        notesActionTaken: extra.notesActionTaken || row.actions_taken || '',
        assignedTo: row.assigned_to,
        followUpDate: row.follow_up_date,
        mosaicId: extra.mosaicId || '',
        referralCouncil: extra.referralCouncil || '',
        methodOfReferral: extra.methodOfReferral || 'Mosaic Portal',
        acknowledgementReceived: categorical(extra.acknowledgementReceived, 'Yes', 'No', 'Pending'),
        responseReceivedFromLA: extra.responseReceivedFromLA || 'Awaiting Allocation',
        laOfficerLeading: extra.laOfficerLeading || '',
        officerLeadingHotel: extra.officerLeadingHotel || extra.raisedBy || '',
        raisedBy: extra.raisedBy || extra.officerLeadingHotel || '',
        sgReview: extra.sgReview || '',
        notes: extra.userNotes !== undefined ? extra.userNotes : (row.notes && !String(row.notes).startsWith('{') ? row.notes : ''),
        attachments: Array.isArray(extra.attachments) ? extra.attachments : (Array.isArray(row.attachments) ? row.attachments : []),
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at,
        createdBy: row.created_by
      };
      return sanitizeRowAttachments(result);
    }

    case 'vulnerable_residents': {
      const extra = parseJsonObject(row.medical_notes);
      const result = {
        ...extra,
        id: row.id,
        site: row.site,
        serviceUserName: row.su_name,
        suName: row.su_name,
        suPortReference: row.su_port_reference,
        portOrNassRef: row.su_port_reference || '',
        roomNumber: row.room_or_flat_no,
        roomOrFlatNo: row.room_or_flat_no || '',
        vulnerabilityCategory: row.vulnerability_category,
        vulnerability: row.vulnerability_category || '',
        riskLevel: row.risk_level || 'Medium',
        description: row.description,
        carePlanSummary: row.care_plan || row.description,
        carePlan: row.care_plan,
        notesActionTaken: row.description || '',
        sgTeamUpdate: row.care_plan || '',
        emergencyContact: row.emergency_contact,
        medicalNotes: extra._text !== undefined ? extra._text : (row.medical_notes && !String(row.medical_notes).startsWith('{') ? row.medical_notes : ''),
        status: row.status,
        lastReviewDate: row.last_review_date,
        nextReviewDate: row.next_review_date,
        reviewDate: row.next_review_date || row.last_review_date || '',
        flaggedBy: row.flagged_by,
        allocatedWorker: row.flagged_by,
        raisedBy: row.flagged_by || '',
        group: extra.group || 'Single Adult',
        gender: extra.gender || 'Prefer not to say',
        attachments: Array.isArray(extra.attachments) ? extra.attachments : [],
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at,
        createdBy: row.created_by
      };
      return sanitizeRowAttachments(result);
    }

    case 'challenging_behavior': {
      const extra = parseJsonObject(row.actions_taken);
      const plainAction = extra._text !== undefined ? extra._text : (row.actions_taken && !String(row.actions_taken).startsWith('{') ? row.actions_taken : '');
      const result = {
        ...extra,
        id: row.id,
        date: extra.date || row.date_of_incident || '',
        site: row.site,
        serviceUserName: row.name,
        name: row.name,
        suPortReference: row.port_ref,
        portRef: row.port_ref,
        roomNumber: row.room_or_flat_no,
        roomOrFlatNo: row.room_or_flat_no,
        dateOfIncident: row.date_of_incident,
        incidentDate: row.date_of_incident,
        typeOfIssue: row.type_of_issue,
        incidentType: row.type_of_issue,
        severity: row.risk_to_others,
        riskToOthers: row.risk_to_others,
        riskFactor: extra.riskFactor || row.risk_to_others || 'Medium',
        description: row.description,
        incidentDescription: row.description || '',
        policeInvolved: row.police_involved === true || row.police_involved === 'Yes',
        policeCadNumber: row.police_cad_number,
        warningIssued: row.warning_issued === true || row.warning_issued === 'Yes',
        warningLevel: row.warning_level,
        actionTaken: plainAction,
        actionsTaken: plainAction,
        status: row.status,
        loggedBy: row.logged_by,
        raisedBy: extra.raisedBy || row.logged_by || '',
        group: extra.group || 'Single Adult',
        gender: extra.gender || 'Other',
        followUpRequired: extra.followUpRequired || 'No',
        adviceGivenBySGTeam: extra.adviceGivenBySGTeam || '',
        followUpNotes: extra.followUpNotes || '',
        comments: extra.comments || '',
        reviewBySGTeam: (
          typeof extra.reviewBySGTeam === 'string' && (
            extra.reviewBySGTeam.toLowerCase().includes('hotel') ||
            extra.reviewBySGTeam.toLowerCase().includes('stansted') ||
            extra.reviewBySGTeam.toLowerCase().includes('ibis') ||
            extra.reviewBySGTeam === row.site
          )
        ) ? '' : (extra.reviewBySGTeam || ''),
        attachments: Array.isArray(extra.attachments) ? extra.attachments : (Array.isArray(row.attachments) ? row.attachments : []),
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at,
        createdBy: row.created_by
      };
      return sanitizeRowAttachments(result);
    }

    case 'maintenance_records': {
      const extra = parseJsonObject(row.notes);
      const result = {
        ...extra,
        id: row.id,
        date: row.reported_date || row.created_at?.split('T')[0] || '',
        reportedDate: row.reported_date,
        site: row.site,
        location: extra.location || row.room_or_area || '',
        room: extra.room || row.room_or_area || '',
        roomNumber: row.room_or_area,
        roomOrArea: row.room_or_area,
        status: row.defect_status,
        defectStatus: row.defect_status,
        action: extra.action || (row.defect_status === 'Completed' ? 'Closed' : 'Open'),
        progress: extra.progress || '',
        priority: row.priority || 'Normal',
        priorityTimeScale: extra.priorityTimeScale || '',
        closeDueDate: extra.closeDueDate || '',
        actualClosedDate: extra.actualClosedDate || row.completion_date || '',
        criteriaCode: extra.criteriaCode || row.category || '',
        description: row.description || '',
        allocatedContractor: row.contractor || '',
        contractor: row.contractor || '',
        costEstimate: extra.costEstimate !== undefined ? extra.costEstimate : (row.contractor_quote ? Number(row.contractor_quote) || 0 : 0),
        actualCost: extra.actualCost || 0,
        completionDate: row.completion_date,
        targetCompletionDate: extra.targetCompletionDate || row.completion_date,
        signOffStatus: row.sign_off_status,
        issueCategory: row.category,
        category: row.category,
        raisedBy: row.reported_by || '',
        reportedBy: row.reported_by || '',
        notes: extra.userNotes !== undefined ? extra.userNotes : (row.notes && !String(row.notes).startsWith('{') ? row.notes : ''),
        attachments: Array.isArray(extra.attachments) ? extra.attachments : [],
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at,
        createdBy: row.created_by
      };
      return sanitizeRowAttachments(result);
    }

    case 'spcd_records': {
      const extra = parseJsonObject(row.comments);
      const siteName = extra.siteName || extra.site || row.site_name || 'All Sites';
      const suName = extra.suName || row.su_name || extra.serviceUserName || '';
      const date = extra.date || row.declaration_date || (row.created_at ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10));
      const staffReporting = extra.staffReporting || extra.raisedBy || row.officer_name || '';
      const briefDescriptionActionTaken = extra.briefDescriptionActionTaken || (typeof row.comments === 'string' && !row.comments.trim().startsWith('{') ? row.comments : '');
      const sgReview = extra.sgReview || (row.status !== 'Archived' ? row.status : 'Pending Safeguarding Lead Review') || 'Pending Safeguarding Lead Review';

      const result = {
        ...extra,
        id: row.id,
        date,
        site: siteName,
        siteName,
        roomNumber: extra.roomNumber || extra.room || '',
        staffReporting,
        raisedBy: staffReporting,
        suName,
        serviceUserName: suName,
        suPortReference: extra.suPortReference || row.su_port_reference || '',
        suDob: extra.suDob || '',
        briefDescriptionActionTaken,
        followUpNotes: extra.followUpNotes || '',
        updates: extra.updates || '',
        sgReview,
        status: sgReview,
        isArchived: extra.isArchived !== undefined ? extra.isArchived : (row.status === 'Archived'),
        dateLeft: extra.dateLeft || row.expires_date || undefined,
        reasonForLeaving: extra.reasonForLeaving || undefined,
        attachments: Array.isArray(extra.attachments) ? extra.attachments : [],
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at,
        createdBy: row.created_by,
        // Legacy compatibility
        checkDate: date,
        declarationDate: date,
        officerName: staffReporting,
        comments: typeof row.comments === 'string' && !row.comments.startsWith('{') ? row.comments : briefDescriptionActionTaken,
        observations: briefDescriptionActionTaken
      };
      return sanitizeRowAttachments(result);
    }

    case 'sites': {
      const extra = parseJsonObject(row.address);
      const dataObj = row.data && typeof row.data === 'object' ? row.data : parseJsonObject(row.data);
      const siteName = row.name || row.site_name || dataObj.name || '';
      const sitePid = row.pid || row.site_code || dataObj.pid || dataObj.code || '';
      return {
        ...extra,
        ...dataObj,
        id: row.id,
        name: siteName,
        pid: sitePid,
        code: sitePid,
        address: extra._text !== undefined ? extra._text : (row.address || row.address_line_1 || dataObj.address || ''),
        addressLine1: extra._text !== undefined ? extra._text : (row.address || row.address_line_1 || dataObj.addressLine1 || ''),
        city: row.city || dataObj.city || 'London',
        totalRooms: Number(row.total_rooms ?? dataObj.totalRooms ?? dataObj.capacity ?? 20),
        capacity: Number(row.total_rooms ?? dataObj.capacity ?? dataObj.totalRooms ?? 20),
        occupiedRooms: Number(row.active_residents ?? dataObj.occupiedRooms ?? dataObj.activeResidents ?? 0),
        activeResidents: Number(row.active_residents ?? dataObj.activeResidents ?? dataObj.occupiedRooms ?? 0),
        status: row.status || dataObj.status || 'Active',
        leadOfficer: row.manager_name || row.lead_officer || dataObj.leadOfficer || dataObj.manager_name || '',
        contactEmail: row.manager_email || dataObj.contactEmail || dataObj.manager_email || '',
        contactNumber: row.manager_phone || dataObj.contactNumber || dataObj.manager_phone || '',
        createdAt: row.created_at || dataObj.createdAt,
        updatedAt: row.updated_at || dataObj.updatedAt
      };
    }

    case 'laundry_logs': {
      let propMeta: any = null;
      if (typeof row.notes === 'string' && row.notes.startsWith('{') && row.notes.includes('property_laundry_log')) {
        try { propMeta = JSON.parse(row.notes); } catch {}
      }
      const isPropLog = propMeta?._type === 'property_laundry_log' || String(row.id || '').startsWith('prop-lau');

      if (isPropLog) {
        return {
          id: row.id,
          site: row.site,
          periodType: propMeta?.periodType || 'Weekly',
          periodLabel: propMeta?.periodLabel || (row.date ? `Period ending ${row.date}` : 'Weekly Log'),
          startDate: propMeta?.startDate || row.date,
          endDate: propMeta?.endDate || row.date,
          dirtyLaundrySent: Number(row.dirty_laundry_sent || 0),
          cleanLaundryReturned: Number(row.clean_laundry_returned || 0),
          discrepanciesCount: Number(row.discrepancy_count || 0),
          hasDiscrepancy: propMeta?.hasDiscrepancy ?? (Number(row.discrepancy_count || 0) > 0),
          discrepancyDetails: propMeta?.discrepancyDetails || row.discrepancies || '',
          remarksActionsTaken: row.remarks_actions_taken || '',
          loggedBy: propMeta?.loggedBy || row.staff_initials || 'Staff',
          notes: propMeta?.rawNotes || '',
          createdAt: row.created_at,
          updatedAt: row.updated_at
        };
      }

      return {
        id: row.id,
        site: row.site,
        roomNumber: row.room_no,
        roomNo: row.room_no,
        serviceUserName: row.resident_name,
        residentName: row.resident_name,
        suPortReference: row.ref,
        ref: row.ref,
        date: row.date,
        dropOffDate: row.date,
        tokensIssued: numberOrNull(row.tokens_issued),
        bagCount: numberOrNull(row.bag_count),
        dirtyLaundrySent: numberOrNull(row.dirty_laundry_sent),
        cleanLaundryReturned: numberOrNull(row.clean_laundry_returned),
        discrepancies: row.discrepancies,
        discrepancyCount: numberOrNull(row.discrepancy_count),
        remarksActionsTaken: row.remarks_actions_taken,
        status: row.status,
        staffInitials: row.staff_initials,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    }

    case 'hot_food_logs': {
      let buffetMeta: any = null;
      if (typeof row.notes === 'string' && row.notes.startsWith('{') && row.notes.includes('vendor_buffet_log')) {
        try { buffetMeta = JSON.parse(row.notes); } catch {}
      }
      const isBuffetLog = buffetMeta?._type === 'vendor_buffet_log' || String(row.id || '').startsWith('vendor-bf');

      if (isBuffetLog) {
        return {
          id: row.id,
          vendor: buffetMeta?.vendor || row.vendor_name || 'A&M',
          site: row.site,
          weekRange: buffetMeta?.weekRange || (row.date ? `Week of ${row.date}` : 'Weekly Matrix'),
          startDate: buffetMeta?.startDate || row.date,
          endDate: buffetMeta?.endDate || row.date,
          dailyCounts: buffetMeta?.dailyCounts || {},
          notes: buffetMeta?.rawNotes || '',
          updatedAt: row.updated_at,
          lastUpdatedBy: buffetMeta?.updatedBy || row.staff_name || 'Staff',
          updatedBy: buffetMeta?.updatedBy || row.staff_name || 'Staff'
        };
      }

      return {
        id: row.id,
        site: row.site,
        date: row.date,
        mealDate: row.date,
        mealType: row.meal_type,
        vendor: row.vendor_name,
        vendorName: row.vendor_name,
        supplierName: row.supplier_name,
        servings: numberOrNull(row.meals_delivered),
        mealsDelivered: numberOrNull(row.meals_delivered),
        tempCheckedCelsius: numberOrNull(row.temperature_c),
        temperatureC: numberOrNull(row.temperature_c),
        qualityCheck: row.quality_check,
        status: row.quality_check || 'Delivered',
        deliveredBy: row.staff_name,
        staffName: row.staff_name,
        staffSignoff: row.staff_signoff,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    }

    case 'escalations': {
      const extra = parseJsonObject(row.description);
      const suName = extra.suName || (row.title && row.title.includes(' - ') ? row.title.split(' - ')[0] : '') || '';
      const incidentType = extra.incidentType || (row.title && row.title.includes(' - ') ? row.title.split(' - ').slice(1).join(' - ') : row.title) || row.category || 'Safeguarding Incident';
      const personReporting = extra.personReporting || row.reported_by || '';
      const reportedAuthorities = extra.reportedAuthorities || row.assigned_to || '';
      const incidentNotes = extra.incidentNotes || (typeof row.description === 'string' && !row.description.trim().startsWith('{') ? row.description : '') || '';
      const actionTaken = extra.actionTaken || row.resolution_notes || '';
      const urgency = extra.urgency || row.severity || 'High';
      const dateOfIncident = extra.dateOfIncident || (row.created_at ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10));

      const result = {
        ...extra,
        id: row.id,
        site: row.site,
        siteName: extra.siteName || row.site,
        title: incidentType,
        incidentTitle: extra.incidentTitle || incidentType,
        category: incidentType,
        incidentCategory: incidentType,
        severity: urgency,
        urgency,
        status: row.status || 'Active',
        suName,
        suPortNassRef: extra.suPortNassRef || '',
        dateOfIncident,
        dateTime: extra.dateTime || dateOfIncident,
        personReporting,
        reportedBy: personReporting,
        submittedBy: extra.submittedBy || personReporting,
        incidentType,
        wlIssued: extra.wlIssued || 'No',
        reportedAuthorities,
        assignedTo: reportedAuthorities,
        escalatedTo: extra.escalatedTo || reportedAuthorities,
        incidentNotes,
        incidentSummary: incidentNotes,
        description: incidentNotes,
        actionTaken,
        resolutionNotes: actionTaken,
        immediateAction: actionTaken,
        attachments: Array.isArray(extra.attachments) ? extra.attachments : [],
        createdAt: extra.createdAt || row.created_at,
        updatedAt: row.updated_at
      };
      return sanitizeRowAttachments(result);
    }

    case 'documents': {
      const sizeKb = parseInt(String(row.file_size || '').replace(/[^0-9]/g, ''), 10);
      let atts = row.attachments;
      if (typeof atts === 'string' && atts.trim().startsWith('[')) {
        try { atts = JSON.parse(atts); } catch { atts = []; }
      }
      return sanitizeRowAttachments({
        id: row.id,
        site: row.site,
        documentTitle: row.title,
        title: row.title,
        category: row.category,
        fileSizeKb: Number.isFinite(sizeKb) ? sizeKb : 0,
        fileSize: row.file_size,
        fileUrl: row.file_url,
        uploadedBy: row.uploaded_by,
        uploadDate: row.uploaded_date,
        uploadedDate: row.uploaded_date,
        version: row.version,
        suName: '',
        refNumber: '',
        fileFormat: 'PDF',
        confidentiality: 'Official',
        attachments: Array.isArray(atts) ? atts : [],
        createdAt: row.created_at,
        updatedAt: row.updated_at
      });
    }

    case 'profiles': {
      return {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        assignedSite: row.assigned_site || 'All Sites',
        assignedSites: [row.assigned_site || 'All Sites'],
        status: row.status || 'Active',
        lastActive: row.updated_at ? 'Recently' : 'Just now'
      };
    }

    case 'user_groups': {
      return {
        id: row.id,
        name: row.name || '',
        description: row.description || '',
        assignedProperty: row.assigned_property || (Array.isArray(row.assigned_properties) ? row.assigned_properties[0] : ''),
        assignedProperties: Array.isArray(row.assigned_properties) ? row.assigned_properties : (row.assigned_property ? [row.assigned_property] : []),
        userIds: Array.isArray(row.user_ids) ? row.user_ids : [],
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    }

    case 'data_change_requests': {
      const payload = row.payload && typeof row.payload === 'object' ? row.payload : {};
      return {
        id: row.id,
        module: row.module,
        requestType: row.action_type,
        requestedBy: row.requested_by,
        requestedByRole: payload.requestedByRole || 'Staff',
        site: row.site,
        status: row.status,
        reason: row.reason,
        recordId: payload.recordId || undefined,
        recordTitle: payload.recordTitle || '',
        proposedChanges: payload.proposedChanges || undefined,
        reviewedBy: payload.reviewedBy || undefined,
        reviewedAt: payload.reviewedAt || undefined,
        reviewNotes: payload.reviewNotes || undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    }

    case 'audit_trails': {
      return {
        id: row.id,
        timestamp: row.timestamp || row.created_at,
        action: row.action,
        module: row.module || moduleLabelFor(row.entity_type),
        targetItem: row.target_label || row.entity_id || '',
        performedByRole: row.role || 'Staff',
        performedByUser: row.user || 'Staff',
        site: row.site || 'All Sites',
        details: row.details || '',
        entityType: row.entity_type,
        entityId: row.entity_id,
        userId: row.user_id
      };
    }

    default: {
      // Generic camelCase transformation
      const obj: any = {};
      for (const [k, v] of Object.entries(row)) {
        const camelKey = k.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        obj[camelKey] = v;
      }
      return obj;
    }
  }
}
