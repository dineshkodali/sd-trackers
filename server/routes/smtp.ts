import { Router, Request, Response } from 'express';
import { isSmtpConfigured, testSmtpConnection, sendEmail, getSmtpConfigSummary } from '../mailer.js';
import { getSupabaseAdmin } from '../supabase.js';
import { requireRole } from '../middleware/requireAuth.js';
import { userCanAccessAllSites, getUserAssignedSites, ENTITY_REGISTRY } from './db.js';
import { TABLE_COLUMNS } from '../schemaAdapter.js';
import { isMandatoryPropertyRule, effectiveRecipientRoles, resolveRoleRecipients } from '../../src/utils/notificationRecipients.js';
import {
  buildModuleRegistry, changedFields, updateMatchesTrigger, genericEventCode, genericRuleId,
  LEGACY_CREATED_RULES, type NotificationModuleInfo
} from '../notificationRegistry.js';

const router = Router();

const ADMIN_ROLES = ['Super Admin', 'Admin'];
const isAdmin = (req: Request) => !!req.user && ADMIN_ROLES.includes(req.user.role);

// Canonical default notification rules
export const DEFAULT_RULES = [
  {
    id: 'rule-sched-1',
    eventCode: 'mh.complaint.due_soon',
    module: 'Safeguarding',
    title: 'MH Complaint Due Date Reminder',
    description: 'Automatic reminder before an MH complaint due date, sent to the person responsible and the property team.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Super Admin', 'Admin'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[MH COMPLAINT DUE] {{complaintRef}} due {{dueDate}} ({{site}})',
    bodyTemplate: 'Complaint {{complaintRef}} for {{suName}} is due on {{dueDate}} ({{daysLeft}} day(s) left). Responsible person: {{responsiblePerson}} {{responsibleEmail}}. Category: {{complaintCategory}}. Status: {{status}}. Please resolve and close it within the required timeframe.',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-12-07T00:00:00Z',
    updatedAt: '2026-12-07T00:00:00Z'
  },
  {
    id: 'rule-sched-2',
    eventCode: 'dispersal.scheduled_today',
    module: 'Operations',
    title: 'Dispersal Scheduled Today',
    description: 'Sent from 07:00 on the scheduled dispersal date.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Super Admin', 'Admin'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[DISPERSAL TODAY] {{suName}} - {{dispersalDate}} ({{site}})',
    bodyTemplate: 'A dispersal is scheduled for today. Dispersal date: {{dispersalDate}}. Service user: {{suName}}.',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-12-07T00:00:00Z',
    updatedAt: '2026-12-07T00:00:00Z'
  },
  {
    id: 'rule-sched-3',
    eventCode: 'compliance.expiring_month',
    module: 'Compliance',
    title: 'SDC Compliance Expiring in One Month',
    description: 'Sent one month before a compliance item expires.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Super Admin', 'Admin'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[COMPLIANCE EXPIRY] {{complianceType}} expires {{expiryDate}} ({{site}})',
    bodyTemplate: '{{complianceType}} at {{suName}} expires on {{expiryDate}} (contractor: {{contractorName}}). Please review and renew it before expiry.',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-12-07T00:00:00Z',
    updatedAt: '2026-12-07T00:00:00Z'
  },
  {
    id: 'rule-sched-4',
    eventCode: 'gp.appointment_today',
    module: 'Healthcare',
    title: 'GP Appointment Today',
    description: 'Sent on the morning of a scheduled GP appointment.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Super Admin', 'Admin'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[GP TODAY] {{suName}} - {{appointmentDate}} {{appointmentTime}} ({{site}})',
    bodyTemplate: '{{suName}} has a GP appointment today. Date: {{appointmentDate}}. Time: {{appointmentTime}}. Details: {{appointmentDetails}}. Please remind the service user.',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-12-07T00:00:00Z',
    updatedAt: '2026-12-07T00:00:00Z'
  },
  {
    id: 'rule-sched-5',
    eventCode: 'ops.daily_digest',
    module: 'Operations',
    title: 'Operations Digest (09:00 and 17:00)',
    description: 'Sent to General Managers at 09:00 and 17:00 (London time): what is overdue and what expires or falls due soon, for their properties.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['General Manager'],
    notifySiteManager: false,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[DAILY DIGEST] {{overdueCount}} overdue, {{dueSoonCount}} due soon - {{date}}',
    bodyTemplate: 'Overdue: {{overdueCount}}. Due today or this week: {{dueSoonCount}}. Upcoming in the next 30 days: {{upcomingCount}}.',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-6',
    eventCode: 'maintenance.overdue',
    module: 'Maintenance',
    title: 'Maintenance Defect Overdue',
    description: 'Sent once when a maintenance defect passes its target completion time without being closed.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] Maintenance defect at {{site}}',
    bodyTemplate: '{{task}} was due {{due}} and is not closed ({{remaining}}).',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-7',
    eventCode: 'housekeeping.weekly_overdue',
    module: 'Operations',
    title: 'Weekly Housekeeping Overdue',
    description: 'Sent when a property has not completed its weekly housekeeping for every room by the end of the week.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] Weekly housekeeping at {{site}}',
    bodyTemplate: '{{task}} (due {{due}}).',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-8',
    eventCode: 'escalation.overdue',
    module: 'Safeguarding',
    title: 'Escalation Overdue',
    description: 'Sent once when an escalation passes its response deadline without being resolved.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] Escalation at {{site}}',
    bodyTemplate: '{{task}} was due {{due}} ({{remaining}}).',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-9',
    eventCode: 'defect.overdue',
    module: 'Maintenance',
    title: 'CRH / HO Defect Overdue',
    description: 'Sent once when a CRH / HO maintenance defect passes its close-due date without being closed.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] CRH / HO defect at {{site}}',
    bodyTemplate: '{{task}} was due {{due}}.',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-10',
    eventCode: 'action_plan.overdue',
    module: 'Compliance',
    title: 'Action Plan Overdue',
    description: 'Sent once when an action plan passes its target completion date without being completed.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] Action plan at {{site}}',
    bodyTemplate: '{{task}} was due {{due}}.',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-11',
    eventCode: 'order.not_received_overdue',
    module: 'Operations',
    title: 'Order / Delivery Not Received',
    description: 'Sent once when an order or delivery has not been received by its requested delivery date.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[OVERDUE] Delivery not received at {{site}}',
    bodyTemplate: '{{task}} was requested for {{due}}.',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  },
  {
    id: 'rule-sched-12',
    eventCode: 'welfare.absence_alert',
    module: 'Safeguarding',
    title: 'No Meal Taken: Absent and Welfare Check Raised',
    description: 'Sent when a resident takes no meal (breakfast, lunch, dinner or fruit box) in a day: attendance is set to Absent, a welfare check is raised and a follow-up is opened. Goes to the property users and manager.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Staff', 'Area Manager', 'General Manager'],
    notifySiteManager: true,
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[WELFARE CHECK] {{suName}} took no meals on {{date}} ({{site}})',
    bodyTemplate: '{{suName}} (room {{room}}, ref {{portRef}}) took no meal on {{date}}, so attendance is Absent and a welfare check has been raised. {{followUp}}',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z'
  },
  // Safeguarding
  {
    id: 'rule-sg-01',
    eventCode: 'referral.created',
    module: 'Safeguarding',
    title: 'New Safeguarding Referral Logged',
    description: 'Triggered whenever a staff member submits a new safeguarding referral record.',
    enabled: true,
    minSeverity: 'All',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[SAFEGUARDING] New Referral: {{suName}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-02',
    eventCode: 'referral.urgent',
    module: 'Safeguarding',
    title: 'Urgent / Immediate Risk Referral',
    description: 'Triggered when a referral is flagged with High or Immediate risk level.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '⚠️ [URGENT REFERRAL] {{suName}} at {{site}} - High Safeguarding Risk',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-03',
    eventCode: 'referral.status_changed',
    module: 'Safeguarding',
    title: 'Referral Status Transition',
    description: 'Triggered when a referral moves to In Review, Closed, or Escalated to Authority.',
    enabled: false,
    minSeverity: 'Medium',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[SAFEGUARDING] Status Update: {{suName}} is now {{status}}',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-04',
    eventCode: 'vulnerable.created',
    module: 'Safeguarding',
    title: 'New Vulnerable Resident Identified',
    description: 'Triggered when a resident is added to the Vulnerable Service Users tracker.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[VULNERABLE SU] Registered: {{suName}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-05',
    eventCode: 'challenging.critical',
    module: 'Safeguarding',
    title: 'Challenging Behaviour / Violence Incident',
    description: 'Triggered when a severe behavioural incident, weapon, or police involvement is recorded.',
    enabled: true,
    minSeverity: 'Critical',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🚨 [CRITICAL INCIDENT] Challenging Behaviour at {{site}}: {{suName}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-06',
    eventCode: 'escalation.created',
    module: 'Safeguarding',
    title: 'Operational Escalation Raised',
    description: 'Triggered when a formal escalation is raised to external authorities or senior managers.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🚨 [FORMAL ESCALATION] {{urgency}}: {{site}} - {{suName}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-sg-07',
    eventCode: 'escalation.critical',
    module: 'Safeguarding',
    title: 'Critical Emergency Escalation',
    description: 'High-priority alert sent immediately when an escalation has Critical severity.',
    enabled: true,
    minSeverity: 'Critical',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🚨🚨 [CRITICAL ESCALATION] IMMEDIATE ACTION REQUIRED - {{site}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Compliance & Property Safety
  {
    id: 'rule-cp-01',
    eventCode: 'compliance.created',
    module: 'Compliance',
    title: 'New Compliance Certificate Registered',
    description: 'Triggered when a contractor or site officer uploads a new safety/compliance certificate.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[COMPLIANCE] Certificate Registered: {{complianceType}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-cp-02',
    eventCode: 'compliance.expiring_soon',
    module: 'Compliance',
    title: 'Compliance Certificate Expiring in ≤30 Days',
    description: 'Alerts operations when a statutory certificate (Gas, EICR, Fire, EPC) approaches expiration.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '⚠️ [COMPLIANCE WARNING] {{complianceType}} Expiring Soon at {{site}} ({{daysRemaining}} days left)',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-cp-03',
    eventCode: 'compliance.expired',
    module: 'Compliance',
    title: 'Compliance Certificate Overdue / Expired',
    description: 'Immediate alert when a mandatory statutory certification has passed its expiry date.',
    enabled: true,
    minSeverity: 'Critical',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🛑 [BREACH RISK] Compliance Certificate EXPIRED: {{complianceType}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Maintenance & Defects
  {
    id: 'rule-mnt-01',
    eventCode: 'maintenance.created',
    module: 'Maintenance',
    title: 'New Maintenance Defect Reported',
    description: 'Triggered when any new defect or repair job is logged in the maintenance system.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[MAINTENANCE] New Defect: Room {{roomNo}} at {{site}} ({{priority}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-mnt-02',
    eventCode: 'maintenance.cat1_emergency',
    module: 'Maintenance',
    title: 'CAT 1 Emergency Defect (4hr SLA)',
    description: 'Dispatches urgent notification when a Category 1 emergency (gas leak, flooding, electrical hazard) is raised.',
    enabled: true,
    minSeverity: 'Critical',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🚨 [CAT 1 EMERGENCY REPAIR] {{site}} Room {{roomNo}} - {{defectType}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-mnt-03',
    eventCode: 'maintenance.completed',
    module: 'Maintenance',
    title: 'Defect Resolved / Work Completed',
    description: 'Triggered when a contractor marks a defect as Completed or works signed off.',
    enabled: false,
    minSeverity: 'Low',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '✅ [REPAIR COMPLETED] {{site}} Room {{roomNo}} - Job Closed',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Public Transport
  {
    id: 'rule-tr-01',
    eventCode: 'transport.created',
    module: 'Transport',
    title: 'Public Transport Journey Booked',
    description: 'Triggered when travel or journey authorization is logged.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[TRANSPORT] Journey Logged: {{suName}} (URN: {{urn}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-tr-02',
    eventCode: 'transport.exceptional_circumstance',
    module: 'Transport',
    title: 'Exceptional Circumstances Travel Authorisation',
    description: 'Triggered when a travel request includes medical escort, exceptional budget, or emergency justification.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🚆 [TRAVEL APPROVAL] Exceptional Circumstances: {{suName}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Health & Welfare
  {
    id: 'rule-hw-01',
    eventCode: 'gp.created',
    module: 'Health & Welfare',
    title: 'New GP Appointment Booked',
    description: 'Triggered when a healthcare appointment is scheduled for a service user.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[HEALTHCARE] GP Appointment: {{portRef}} on {{appointmentDate}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-hw-02',
    eventCode: 'gp.dna_missed',
    module: 'Health & Welfare',
    title: 'Service User DNA (Did Not Attend) Appointment',
    description: 'Alerts key workers and admin when a vulnerable resident misses a scheduled clinical appointment.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '⚠️ [APPOINTMENT MISSED - DNA] Room {{roomNo}} - {{portRef}} missed GP visit',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-hw-03',
    eventCode: 'welfare.created',
    module: 'Health & Welfare',
    title: 'RFA Welfare Check Conducted',
    description: 'Triggered when a routine or targeted welfare check is documented.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[WELFARE CHECK] Room {{roomNo}} at {{site}}: {{name}}',
    includeMetadata: false,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-hw-04',
    eventCode: 'welfare.mental_health_ticket',
    module: 'Health & Welfare',
    title: 'Mental Health Ticket Raised During Welfare Check',
    description: 'Triggered when a resident exhibits acute psychiatric distress or an MH ticket is logged.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🧠 [MENTAL HEALTH ALERT] MH Ticket Logged: {{name}} (Room {{roomNo}}, {{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Operations & Dispersal
  {
    id: 'rule-ops-01',
    eventCode: 'dispersal.created',
    module: 'Operations',
    title: 'Service User Dispersal / Departure Recorded',
    description: 'Triggered when a resident moves out or Home Office dispersal is scheduled.',
    enabled: false,
    minSeverity: 'All',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '[DISPERSAL] Departure Logged: {{suPortNassRef}} at {{site}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-ops-02',
    eventCode: 'dispersal.failed_to_travel',
    module: 'Operations',
    title: 'Resident Failed to Travel / Refused Dispersal',
    description: 'Dispatches operational warning when a resident fails or refuses scheduled transfer.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin', 'Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '⚠️ [FAILED TO TRAVEL] Dispersal Aborted: {{suPortNassRef}} ({{site}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-ops-03',
    eventCode: 'laundry.variance_flagged',
    module: 'Operations',
    title: 'Laundry Delivery Count Discrepancy Flagged',
    description: 'Triggered when collected bags vs clean returned items differ beyond tolerance.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🧺 [LAUNDRY DISCREPANCY] Variance Detected at {{site}} (Slip #{{slipNo}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-ops-04',
    eventCode: 'food.temp_breach',
    module: 'Operations',
    title: 'Hot Food Catering Temperature Breach',
    description: 'Alerts operations when food service temperatures fail HACCP guidelines (<63°C hot hold or >8°C cold).',
    enabled: true,
    minSeverity: 'Critical',
    recipientRoles: ['Super Admin', 'Admin', 'Regional Manager'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🌡️ [FOOD HYGIENE BREACH] Temperature Out of Range at {{site}} ({{vendor}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },

  // Governance & Security
  {
    id: 'rule-gov-01',
    eventCode: 'change_request.created',
    module: 'Governance',
    title: 'Data Change Request Submitted',
    description: 'Alerts Super Admins when staff request edits to locked or historic records.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Super Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '📝 [APPROVAL NEEDED] Data Change Request by {{requestedBy}} for {{targetTable}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-gov-02',
    eventCode: 'change_request.reviewed',
    module: 'Governance',
    title: 'Change Request Approved or Rejected',
    description: 'Notifies the requesting staff member and site leads of the approval decision.',
    enabled: true,
    minSeverity: 'Low',
    recipientRoles: ['Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '📋 [CHANGE REQUEST {{decision}}] Your request #{{requestId}} has been {{decision}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-gov-03',
    eventCode: 'user.created',
    module: 'Governance',
    title: 'New Staff Account Provisioned',
    description: 'Triggered when a new user is invited or registered in the system.',
    enabled: true,
    minSeverity: 'Medium',
    recipientRoles: ['Super Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '👤 [USER REGISTERED] New Account Created: {{userName}} ({{role}})',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  },
  {
    id: 'rule-gov-04',
    eventCode: 'user.role_changed',
    module: 'Governance',
    title: 'Security Alert: User Role / Access Permissions Altered',
    description: 'Immediate alert when a user role is promoted, demoted, or property scope is modified.',
    enabled: true,
    minSeverity: 'High',
    recipientRoles: ['Super Admin'],
    customRecipients: [],
    customCc: [],
    subjectTemplate: '🔐 [SECURITY NOTICE] Role Modified: {{targetEmail}} is now {{newRole}}',
    includeMetadata: true,
    dispatchCount: 0,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z'
  }
];

/**
 * Notification rules and delivery logs are persisted in
 * email_notification_rules / email_notification_logs.
 *
 * `runtimeRules` is a read-through cache of the rules table, used by /trigger
 * on every record save so that dispatch does not cost a database round trip.
 * It is only a source of truth when the table does not exist yet (migration
 * pending); responses then say `persisted: false` so the UI can warn.
 */
let runtimeRules: any[] = JSON.parse(JSON.stringify(DEFAULT_RULES));
let runtimeLogs: any[] = [];
let rulesLoadedFromDb = false;

/** Adds what the Notifications page needs to lock the property team on expiry / overdue / alert rules. */
function withMandatoryFlag(rule: any) {
  return { ...rule, mandatoryProperty: isMandatoryPropertyRule(rule) };
}

export function notificationRuleToRow(rule: any) {
  return {
    id: rule.id,
    event_code: rule.eventCode,
    module: rule.module,
    title: rule.title,
    description: rule.description ?? null,
    enabled: rule.enabled !== false,
    min_severity: rule.minSeverity || 'All',
    recipient_roles: Array.isArray(rule.recipientRoles) ? rule.recipientRoles : [],
    custom_recipients: Array.isArray(rule.customRecipients) ? rule.customRecipients : [],
    custom_cc: Array.isArray(rule.customCc) ? rule.customCc : [],
    subject_template: rule.subjectTemplate ?? null,
    include_metadata: rule.includeMetadata !== false,
    last_dispatched_at: rule.lastDispatchedAt ?? null,
    dispatch_count: Number(rule.dispatchCount || 0),
    ...extraColumns(rule),
  };
}

/** Columns added by migration 036. Kept apart so a database that has not run it yet still saves everything else. */
const EXTRA_COLUMNS = ['body_template', 'include_link', 'trigger_fields', 'recipient_users', 'notify_site_manager', 'entity_table', 'event_kind', 'updated_by'] as const;
function extraColumns(rule: any) {
  return {
    body_template: rule.bodyTemplate ?? null,
    include_link: rule.includeLink !== false,
    trigger_fields: Array.isArray(rule.triggerFields) ? rule.triggerFields : [],
    recipient_users: Array.isArray(rule.recipientUsers) ? rule.recipientUsers : [],
    notify_site_manager: !!rule.notifySiteManager,
    entity_table: rule.entityTable ?? null,
    event_kind: rule.eventKind ?? null,
    updated_by: rule.updatedBy ?? null,
  };
}

const isMissingColumn = (error: any) => error?.code === 'PGRST204' || error?.code === '42703' || /could not find the .* column|column .* does not exist/i.test(String(error?.message || ''));

/** Upsert rule rows; if migration 036 is pending, retry without its columns so toggles, recipients and subjects still persist. */
async function upsertRuleRows(admin: any, rows: any[], options: { onConflict: string; ignoreDuplicates?: boolean }) {
  let res = await admin.from('email_notification_rules').upsert(rows, options);
  if (res.error && isMissingColumn(res.error)) {
    extraColumnsMissing = true;
    const slim = rows.map(r => { const c = { ...r }; for (const k of EXTRA_COLUMNS) delete c[k]; return c; });
    res = await admin.from('email_notification_rules').upsert(slim, options);
  }
  return res;
}
let extraColumnsMissing = false;

function rowToNotificationRule(r: any) {
  return {
    id: r.id,
    eventCode: r.event_code,
    module: r.module,
    title: r.title,
    description: r.description,
    enabled: r.enabled,
    minSeverity: r.min_severity,
    recipientRoles: r.recipient_roles || [],
    customRecipients: r.custom_recipients || [],
    customCc: r.custom_cc || [],
    subjectTemplate: r.subject_template,
    includeMetadata: r.include_metadata,
    lastDispatchedAt: r.last_dispatched_at,
    dispatchCount: r.dispatch_count || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    bodyTemplate: r.body_template ?? '',
    includeLink: r.include_link !== false,
    triggerFields: r.trigger_fields || [],
    recipientUsers: r.recipient_users || [],
    notifySiteManager: !!r.notify_site_manager,
    entityTable: r.entity_table ?? undefined,
    eventKind: r.event_kind ?? undefined,
    updatedBy: r.updated_by ?? undefined
  };
}

function logToRow(log: any) {
  return {
    id: log.id,
    rule_id: log.ruleId ?? null,
    event_code: log.eventCode,
    module: log.module,
    subject: log.subject,
    recipients: log.recipients || [],
    site: log.site ?? null,
    status: log.status,
    error_message: log.errorMessage ?? null,
    entity_id: log.entityId != null ? String(log.entityId) : null,
    payload_summary: log.payloadSummary ?? null,
    dispatched_at: log.dispatchedAt
  };
}

const isMissingTable = (error: any) => error?.code === '42P01' || error?.code === 'PGRST205';

let moduleCache: NotificationModuleInfo[] | null = null;
/** Modules that can send record emails, discovered from the entity registry every page saves through. */
export function getNotificationModules(): NotificationModuleInfo[] {
  if (!moduleCache) moduleCache = buildModuleRegistry(ENTITY_REGISTRY as any, TABLE_COLUMNS as any);
  return moduleCache;
}

const GENERIC_BODY = {
  created: ['A new {{moduleLabel}} record has been created.', '', 'Property: {{site}}', 'Created by: {{actor}}', 'Date: {{timestamp}}'].join('\n'),
  updated: ['A {{moduleLabel}} record has been updated.', '', 'Property: {{site}}', 'Updated by: {{actor}}', 'Changed: {{changedFields}}', 'Date: {{timestamp}}'].join('\n')
};

/** One "New record" and one "Record updated" rule per discovered module (a module with a legacy created rule reuses it). */
export function buildGenericRules(): any[] {
  const now = new Date().toISOString();
  const out: any[] = [];
  for (const m of getNotificationModules()) {
    for (const kind of ['created', 'updated'] as const) {
      if (kind === 'created' && LEGACY_CREATED_RULES[m.table]) continue;
      out.push({
        id: genericRuleId(m.table, kind),
        eventCode: genericEventCode(m.table, kind),
        module: m.label,
        title: kind === 'created' ? `New ${m.label} record` : `${m.label} record updated`,
        description: kind === 'created' ? `Sent when a new record is created in ${m.label}.` : `Sent when an existing ${m.label} record is changed.`,
        enabled: false,
        minSeverity: 'All',
        recipientRoles: ['Super Admin'],
        customRecipients: [],
        customCc: [],
        subjectTemplate: kind === 'created' ? `New ${m.label} record - {{site}}` : `${m.label} updated - {{site}}`,
        includeMetadata: false,
        bodyTemplate: GENERIC_BODY[kind],
        includeLink: true,
        triggerFields: [],
        recipientUsers: [],
        notifySiteManager: false,
        entityTable: m.table,
        eventKind: kind === 'created' ? 'record_created' : 'record_updated',
        dispatchCount: 0,
        createdAt: now,
        updatedAt: now
      });
    }
  }
  return out;
}

/** Tag the hand-written rules that act as a module's "New record" rule so the page can group them. */
function decorateLegacy(rule: any) {
  const entry = Object.entries(LEGACY_CREATED_RULES).find(([, code]) => code === rule.eventCode);
  if (entry && !rule.entityTable) return { ...rule, entityTable: entry[0], eventKind: 'record_created' };
  return rule;
}

/**
 * Load rules from the database into the cache. Any rule the code knows about but the table lacks (the
 * defaults, and one pair per discovered module) is inserted, so every event has a row to read and update.
 * Existing rows are never overwritten.
 */
async function loadRulesFromDb(): Promise<{ persisted: boolean; error?: string }> {
  const admin = getSupabaseAdmin();
  if (!admin) return { persisted: false, error: 'Database not configured' };

  const { data, error } = await admin.from('email_notification_rules').select('*').order('module', { ascending: true });
  if (error) {
    return { persisted: false, error: isMissingTable(error) ? 'email_notification_rules table missing - run the database migration' : error.message };
  }

  const existing = data || [];
  const haveId = new Set(existing.map((r: any) => r.id));
  const haveCode = new Set(existing.map((r: any) => r.event_code));
  const missing = [...DEFAULT_RULES, ...buildGenericRules()].filter(r => !haveId.has(r.id) && !haveCode.has(r.eventCode));

  let rows = existing.map(rowToNotificationRule);
  if (missing.length > 0) {
    const { error: seedError } = await upsertRuleRows(admin, missing.map(notificationRuleToRow), { onConflict: 'id', ignoreDuplicates: true });
    if (seedError) return { persisted: false, error: seedError.message };
    rows = [...rows, ...missing];
  }
  runtimeRules = rows.map(decorateLegacy);
  rulesLoadedFromDb = true;
  return { persisted: true };
}

async function persistLog(logEntry: any) {
  runtimeLogs.unshift(logEntry);
  if (runtimeLogs.length > 150) runtimeLogs.pop();
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { error } = await admin.from('email_notification_logs').insert(logToRow(logEntry));
  if (error) console.warn(`[Notifications] delivery log not persisted: ${error.message}`);
}

// Helper: Replace template tokens like {{suName}} with values
function interpolateTemplate(template: string, data: Record<string, any>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_match, key) => {
    return data[key] !== undefined && data[key] !== null ? String(data[key]) : '';
  });
}

// Helper: Severity weight
function severityRank(sev?: string): number {
  switch ((sev || '').toLowerCase()) {
    case 'critical': return 4;
    case 'high': return 3;
    case 'medium': return 2;
    case 'low': return 1;
    default: return 0; // 'All'
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper: Render modern, professional HTML notification email
function renderNotificationHtml(options: {
  title: string;
  module: string;
  severity: string;
  message?: string;
  details: { label: string; value: string }[];
  actionRequired?: string;
  metadata?: Record<string, any>;
  link?: string;
  /** Trusted, server-built HTML (already escaped by its builder). Never pass request data here. */
  extraHtml?: string;
}): string {
  // Every value can originate from a request body, so all of it is HTML-escaped:
  // otherwise any signed-in user could inject links or markup into mail sent
  // from the organisation's own SMTP account.
  const title = escapeHtml(options.title);
  const module = escapeHtml(options.module);
  const rawSeverity = String(options.severity ?? '');
  const severity = escapeHtml(rawSeverity);
  const message = options.message ? escapeHtml(options.message).replace(/\r?\n/g, '<br/>') : '';
  const actionRequired = options.actionRequired ? escapeHtml(options.actionRequired) : '';
  const details = options.details.map(d => ({ label: escapeHtml(d.label), value: d.value ? escapeHtml(d.value) : '' }));
  const metadata = options.metadata;

  let bannerBg = '#0d9488'; // Teal
  let bannerTextColor = '#ffffff';

  if (rawSeverity === 'Critical') {
    bannerBg = '#b91c1c'; // Red
  } else if (rawSeverity === 'High') {
    bannerBg = '#c2410c'; // Amber-orange
  } else if (rawSeverity === 'Medium') {
    bannerBg = '#0369a1'; // Sky blue
  }

  const detailRows = details
    .filter(d => d.value)
    .map(
      d => `
      <tr>
        <td style="padding: 9px 14px; font-weight: 600; color: #4b5563; border-bottom: 1px solid #f3f4f6; width: 34%; font-size: 13px;">${d.label}:</td>
        <td style="padding: 9px 14px; color: #111827; font-weight: 500; border-bottom: 1px solid #f3f4f6; font-size: 13px;">${d.value}</td>
      </tr>`
    )
    .join('');

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
      <!-- Header Bar -->
      <div style="background-color: #0f172a; padding: 16px 20px; display: flex; align-items: center; justify-content: space-between;">
        <span style="color: #ffffff; font-weight: bold; font-size: 15px; letter-spacing: 0.5px;">SD OPERATIONS</span>
        <span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Compliance &amp; Operations Portal</span>
      </div>

      <!-- Severity Banner -->
      <div style="background-color: ${bannerBg}; color: ${bannerTextColor}; padding: 10px 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">
        ${severity.toUpperCase()} ALERT &bull; ${module.toUpperCase()} MODULE
      </div>

      <!-- Body Content -->
      <div style="padding: 24px 20px;">
        <h2 style="color: #111827; margin: 0 0 8px 0; font-size: 18px; line-height: 1.3;">${title}</h2>
        ${message ? `<p style="color: #374151; font-size: 14px; line-height: 1.5; margin: 0 0 18px 0;">${message}</p>` : ''}

        <!-- Details Table -->
        <table style="width: 100%; border-collapse: collapse; background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 4px; margin-bottom: 18px;">
          <tbody>
            ${detailRows}
            <tr>
              <td style="padding: 9px 14px; font-weight: 600; color: #4b5563; width: 34%; font-size: 13px;">Timestamp:</td>
              <td style="padding: 9px 14px; color: #111827; font-size: 13px;">${new Date().toLocaleString('en-GB', { timeZone: 'UTC' })} UTC</td>
            </tr>
          </tbody>
        </table>

        ${options.link && /^https?:\/\//i.test(options.link) ? `<p style="margin: 0 0 18px 0;"><a href="${escapeHtml(options.link)}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 4px; font-size: 13px; font-weight: 600;">View Record</a></p>` : ''}

        ${options.extraHtml || ''}

        <!-- Action Required Box -->
        ${actionRequired ? `
          <div style="margin-bottom: 18px; padding: 14px; background-color: #f0fdfa; border-left: 4px solid #0d9488; border-radius: 2px;">
            <strong style="color: #0f766e; display: block; font-size: 13px; margin-bottom: 4px;">Immediate Remedial Action Required:</strong>
            <span style="color: #134e4a; font-size: 13px; line-height: 1.4;">${actionRequired}</span>
          </div>
        ` : ''}

        <!-- Additional Metadata -->
        ${metadata && Object.keys(metadata).length > 0 ? `
          <div style="margin-top: 14px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; font-size: 12px; color: #475569;">
            <strong style="display: block; margin-bottom: 6px; color: #1e293b;">Additional Event Metadata:</strong>
            ${Object.entries(metadata).map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Footer -->
      <div style="background-color: #f9fafb; padding: 14px 20px; border-top: 1px solid #f3f4f6; font-size: 11px; color: #6b7280; line-height: 1.4;">
        This automated notification was generated by the <strong>SD Operations Management System</strong>. Please do not reply directly to this email address. Access the web portal to review live operational records.
      </div>
    </div>
  `;
}

// -------------------------------------------------------------
// ROUTES
// -------------------------------------------------------------

// GET /api/smtp/status
// Public: configuration flags only. The mail account and host are not disclosed.
router.get('/status', (_req: Request, res: Response) => {
  res.json({ configured: getSmtpConfigSummary().configured, mode: 'production' });
});

// Mail server and account details, for administrators' settings screens.
router.get('/account', requireRole(...ADMIN_ROLES), (_req: Request, res: Response) => {
  const summary = getSmtpConfigSummary();
  res.json({
    configured: summary.configured,
    mode: 'production',
    host: summary.host,
    port: summary.port,
    from: summary.from,
    user: summary.user ? `${summary.user.split('@')[0]}@...` : null,
    fullUser: summary.user
  });
});

// POST /api/smtp/test — sends mail to an arbitrary address, so administrators only
router.post('/test', requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  const { testRecipient } = req.body;
  const targetEmail = testRecipient || process.env.SMTP_USER;

  if (!targetEmail) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a test recipient email address or set SMTP_USER in root .env'
    });
  }

  if (!isSmtpConfigured()) {
    return res.status(400).json({
      success: false,
      message: 'Production SMTP is not configured. Please ensure SMTP_HOST, SMTP_USER, and SMTP_PASSWORD exist in the root .env file.'
    });
  }

  const verifyResult = await testSmtpConnection();
  if (!verifyResult.success) {
    return res.status(500).json(verifyResult);
  }

  const result = await sendEmail({
    to: targetEmail,
    subject: 'SD Trackers - Production SMTP Live Verification',
    html: renderNotificationHtml({
      title: 'Production SMTP Verified',
      module: 'System Operations',
      severity: 'Low',
      message: 'This live notification confirms that SD Trackers is operating in Production SMTP Mode using the credentials configured in the root .env file.',
      details: [
        { label: 'Mode', value: 'Live Production' },
        { label: 'SMTP Server', value: process.env.SMTP_HOST || 'smtp.gmail.com' },
        { label: 'Port', value: String(process.env.SMTP_PORT || 587) },
        { label: 'Sender Address', value: process.env.SMTP_FROM || process.env.SMTP_USER || 'N/A' },
        { label: 'Recipient', value: targetEmail }
      ]
    })
  });

  res.json(result);
});

// GET /api/smtp/rules - Fetch all configured notification rules
router.get('/rules', async (req: Request, res: Response) => {
  const loaded = await loadRulesFromDb();
  if (!loaded.persisted) {
    return res.status(503).json({ success: false, rules: [], persisted: false, error: loaded.error || 'Notification settings could not be read from the database.' });
  }
  res.json({ success: true, rules: runtimeRules.map(withMandatoryFlag), source: 'database', persisted: true });
});

// PUT /api/smtp/rules/:id - Update an individual notification rule
router.put('/rules/:id', requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!rulesLoadedFromDb) await loadRulesFromDb();

  const current = runtimeRules.find(r => r.id === id);
  if (!current) {
    return res.status(404).json({ success: false, error: `Notification rule ${id} not found` });
  }

  // Only configuration fields are client-editable; identity and counters are not.
  const { enabled, minSeverity, recipientRoles, customRecipients, customCc, subjectTemplate, includeMetadata,
    bodyTemplate, includeLink, triggerFields, recipientUsers, notifySiteManager } = req.body || {};
  const strList = (v: unknown) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean) : undefined);
  const merged = {
    ...current,
    ...(bodyTemplate !== undefined ? { bodyTemplate: String(bodyTemplate).slice(0, 5000) } : {}),
    ...(includeLink !== undefined ? { includeLink: !!includeLink } : {}),
    ...(strList(triggerFields) ? { triggerFields: strList(triggerFields) } : {}),
    ...(strList(recipientUsers) ? { recipientUsers: strList(recipientUsers) } : {}),
    ...(notifySiteManager !== undefined ? { notifySiteManager: !!notifySiteManager } : {}),
    updatedBy: req.user?.email || req.user?.id || null,
    ...(enabled !== undefined ? { enabled: !!enabled } : {}),
    ...(minSeverity !== undefined ? { minSeverity } : {}),
    ...(recipientRoles !== undefined ? { recipientRoles } : {}),
    ...(customRecipients !== undefined ? { customRecipients } : {}),
    ...(customCc !== undefined ? { customCc } : {}),
    ...(subjectTemplate !== undefined ? { subjectTemplate } : {}),
    ...(includeMetadata !== undefined ? { includeMetadata: !!includeMetadata } : {}),
    updatedAt: new Date().toISOString()
  };
  // Expiry / overdue / alert rules always reach the property's staff, managers and General Managers: they cannot be removed.
  if (isMandatoryPropertyRule(merged)) {
    merged.recipientRoles = effectiveRecipientRoles(merged);
    merged.notifySiteManager = true;
  }

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ success: false, error: 'Database not configured' });

  // Upsert the whole rule: an UPDATE silently touched zero rows when the rule
  // had never been written to the table, so edits were lost on restart.
  const { error } = await upsertRuleRows(admin, [notificationRuleToRow(merged)], { onConflict: 'id' });
  if (error) {
    return res.status(isMissingTable(error) ? 503 : 500).json({
      success: false,
      error: isMissingTable(error) ? 'email_notification_rules table missing - run the database migration' : error.message
    });
  }

  runtimeRules = runtimeRules.map(r => (r.id === id ? merged : r));
  res.json({ success: true, rule: merged });
});

// POST /api/smtp/rules/reset - Reset rules to system defaults
router.post('/rules/reset', requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ success: false, error: 'Database not configured' });

  const defaults = JSON.parse(JSON.stringify([...DEFAULT_RULES, ...buildGenericRules()]));
  const { error } = await upsertRuleRows(admin, defaults.map(notificationRuleToRow), { onConflict: 'id' });
  if (error) {
    return res.status(isMissingTable(error) ? 503 : 500).json({ success: false, error: error.message });
  }

  runtimeRules = defaults;
  rulesLoadedFromDb = true;
  res.json({ success: true, rules: runtimeRules.map(withMandatoryFlag), message: 'Notification rules successfully reset to system defaults.' });
});

// ---------------------------------------------------------------------------------------------
// Dispatch core. Shared by POST /trigger (hand-written events) and notifyRecordEvent (every save).
// ---------------------------------------------------------------------------------------------
const MASTER_KEY = 'email_notifications_master';
const DEDUPE_WINDOW_MS = 30_000;
const recentDispatch = new Map<string, number>();

/** Master switch: when OFF no notification email leaves the system. Read fresh each time, so every server instance agrees. */
async function readMasterEnabled(): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return true;
  const { data, error } = await admin.from('app_settings').select('value').eq('id', MASTER_KEY).maybeSingle();
  if (error || !data) return true;
  const v: any = data.value;
  return !(v && typeof v === 'object' && v.enabled === false);
}

/**
 * The rule for an event, read from the database on every dispatch. A cached copy let one server instance keep
 * sending (or not sending) after another instance had saved the toggle, which looked like the ON/OFF switch not working.
 */
export async function readRule(eventCode: string): Promise<any | null> {
  const admin = getSupabaseAdmin();
  if (admin) {
    const { data, error } = await admin.from('email_notification_rules').select('*').eq('event_code', eventCode).maybeSingle();
    if (!error && data) {
      const fresh = decorateLegacy(rowToNotificationRule(data));
      runtimeRules = runtimeRules.some(r => r.id === fresh.id) ? runtimeRules.map(r => (r.id === fresh.id ? fresh : r)) : [...runtimeRules, fresh];
      return fresh;
    }
    if (!error && !data) {
      // Not in the table yet (a rule added in code after the table was seeded): create the missing rows once.
      await loadRulesFromDb();
      return runtimeRules.find(r => r.eventCode === eventCode) || null;
    }
  }
  if (!rulesLoadedFromDb) await loadRulesFromDb();
  return runtimeRules.find(r => r.eventCode === eventCode) || null;
}

const isRealDomainEmail = (email: string) => {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean)) return false;
  const domain = clean.split('@')[1];
  return !(domain.endsWith('.local') || domain === 'localhost' || domain.endsWith('.test') || domain.endsWith('.invalid'));
};

const labelOf = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).trim();

/** "Include relevant record information": the record's own simple fields, in a readable list. */
function recordDetails(payload: Record<string, any>, changed: string[] = []): { label: string; value: string }[] {
  const skip = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'data', 'auditTrail', 'history', 'statusHistory', 'dailyCounts', 'attachments']);
  const out: { label: string; value: string }[] = [];
  for (const [k, v] of Object.entries(payload || {})) {
    if (skip.has(k) || v === null || v === undefined || v === '' || typeof v === 'object') continue;
    const text = String(v);
    if (text.length > 300) continue;
    out.push({ label: changed.includes(k) ? `${labelOf(k)} (changed)` : labelOf(k), value: text });
    if (out.length >= 12) break;
  }
  return out;
}

interface DispatchInput {
  eventCode: string;
  payload?: Record<string, any>;
  site?: string;
  severity?: string;
  entityId?: string;
  targetRecipients?: string[];
  callerIsAdmin?: boolean;
  actor?: string;
  rule?: any;
  changed?: string[];
  /** Record events honour the admin's switch only, not a severity threshold. */
  ignoreSeverity?: boolean;
  /** Mail exactly `targetRecipients` (no role / site-manager lookup): used for per-person digests. */
  onlyTargetRecipients?: boolean;
  /** Server-built HTML (already escaped) shown below the message, e.g. the daily digest table. */
  bodyHtml?: string;
}
interface DispatchOutcome { status: number; body: any }

export async function dispatchNotification(input: DispatchInput): Promise<DispatchOutcome> {
  const { eventCode, payload = {}, site, severity = 'Medium', entityId, targetRecipients = [], callerIsAdmin = false, actor, changed = [] } = input;
  if (!eventCode) return { status: 400, body: { success: false, error: 'eventCode is required.' } };

  // 1. Master switch
  if (!(await readMasterEnabled())) {
    return { status: 200, body: { success: true, skipped: true, reason: 'Email notifications are switched off (master switch).' } };
  }

  // 2. Rule (fresh from the database)
  const rule = input.rule || await readRule(eventCode);
  if (!rule) return { status: 404, body: { success: false, error: `No notification rule registered for event: ${eventCode}` } };

  // 3. Enabled?
  if (!rule.enabled) {
    return { status: 200, body: { success: true, skipped: true, reason: `Rule '${rule.title}' (${eventCode}) is currently disabled in notification settings.` } };
  }

  // 4. Severity threshold
  if (!input.ignoreSeverity && rule.minSeverity && rule.minSeverity !== 'All' && severityRank(severity) < severityRank(rule.minSeverity)) {
    return { status: 200, body: { success: true, skipped: true, reason: `Event severity '${severity}' is below rule minimum threshold '${rule.minSeverity}'.` } };
  }

  // 5. Duplicate guard: the same event for the same record (and the same changed fields) inside the window is sent once
  const dedupeKey = entityId ? `${eventCode}|${entityId}|${[...changed].sort().join(',')}` : '';
  if (dedupeKey) {
    const now = Date.now();
    for (const [k, t] of recentDispatch) if (now - t > DEDUPE_WINDOW_MS) recentDispatch.delete(k);
    if (recentDispatch.has(dedupeKey)) {
      return { status: 200, body: { success: true, skipped: true, reason: 'Duplicate notification suppressed.' } };
    }
    recentDispatch.set(dedupeKey, now);
  }

  // 6. Recipients
  const resolvedRecipients = new Set<string>();
  const add = (email: unknown) => { if (typeof email === 'string' && email.includes('@')) resolvedRecipients.add(email.trim()); };
  if (!input.onlyTargetRecipients) (Array.isArray(rule.customRecipients) ? rule.customRecipients : []).forEach(add);
  // Ad-hoc recipients let a caller mail any address through the organisation's SMTP account, so only administrators may supply them.
  if (callerIsAdmin) {
    (Array.isArray(targetRecipients) ? targetRecipients : []).forEach(add);
    add(payload.recipientEmail);
  }
  try {
    const admin = getSupabaseAdmin();
    if (admin && !input.onlyTargetRecipients) {
      const siteName = String(site || payload.site || payload.siteName || payload.propertyName || '').trim();
      const roles = effectiveRecipientRoles(rule);
      if (roles.length > 0 || (siteName && rule.notifySiteManager)) {
        // Roles are resolved per property: organisation-wide roles reach everyone, property roles only that property's team.
        const [profilesRes, assignRes, siteRes] = await Promise.all([
          admin.from('profiles').select('email, role, assigned_site, status'),
          siteName ? admin.from('property_user_assignments').select('property_name, user_email, role') : Promise.resolve({ data: [] as any[] }),
          siteName ? admin.from('sites').select('manager_email').eq('name', siteName) : Promise.resolve({ data: [] as any[] })
        ]);
        resolveRoleRecipients({
          rule,
          site: siteName,
          profiles: ((profilesRes as any).data || []).map((p: any) => ({ email: p.email, role: p.role, assignedSite: p.assigned_site, status: p.status })),
          assignments: ((assignRes as any).data || []).map((a: any) => ({ propertyName: a.property_name, userEmail: a.user_email, role: a.role })),
          siteManagerEmails: ((siteRes as any).data || []).map((x: any) => x.manager_email).filter(Boolean)
        }).forEach(add);
      }
      if (Array.isArray(rule.recipientUsers) && rule.recipientUsers.length > 0) {
        const { data } = await admin.from('profiles').select('email').in('id', rule.recipientUsers).eq('status', 'Active');
        (data || []).forEach((p: any) => add(p.email));
      }
    }
  } catch {}

  if (resolvedRecipients.size === 0 && input.onlyTargetRecipients) return { status: 200, body: { success: true, skipped: true, reason: 'No recipient.' } };
  if (resolvedRecipients.size === 0) add(process.env.SMTP_USER || 'admin@sdcommercial.co.uk');
  const validRecipients = Array.from(resolvedRecipients).filter(isRealDomainEmail);
  const recipientList = validRecipients.length > 0 ? validRecipients : [process.env.SMTP_USER || 'admin@sdcommercial.co.uk'];
  const ccList = (Array.isArray(rule.customCc) ? rule.customCc : []).filter(isRealDomainEmail);

  // 7. Subject and body
  const appUrl = (process.env.APP_URL || process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const mergedContext: Record<string, any> = {
    ...payload,
    site: site || payload.site || payload.siteName || payload.propertyName || 'All Sites',
    severity,
    entityId: entityId || payload.id || payload.urn || payload.portRef || 'N/A',
    timestamp: new Date().toLocaleDateString('en-GB'),
    moduleLabel: rule.module,
    actor: actor || payload.updatedBy || payload.createdBy || payload.reportedBy || 'SDTracker user',
    changedFields: changed.map(labelOf).join(', '),
    link: appUrl
  };
  const subject = interpolateTemplate(rule.subjectTemplate || `[${severity.toUpperCase()}] ${rule.title}`, mergedContext);
  const isRecordEvent = !!rule.entityTable;
  const customBody = rule.bodyTemplate ? interpolateTemplate(rule.bodyTemplate, mergedContext) : '';

  const details: { label: string; value: string }[] = [
    { label: 'Accommodation Site', value: mergedContext.site },
    { label: 'Reference / Identifier', value: mergedContext.entityId }
  ];
  if (isRecordEvent) {
    const have = new Set(details.map(d => d.label));
    recordDetails(payload, changed).forEach(d => { if (!have.has(d.label)) details.push(d); });
  } else {
    if (payload.suName) details.push({ label: 'Service User Name', value: payload.suName });
    if (payload.roomNo || payload.flatRoomNumber) details.push({ label: 'Room / Flat Number', value: payload.roomNo || payload.flatRoomNumber });
    if (payload.defectType) details.push({ label: 'Defect Type', value: payload.defectType });
    if (payload.complianceType) details.push({ label: 'Compliance Item', value: payload.complianceType });
    if (payload.priority) details.push({ label: 'Priority', value: payload.priority });
    if (payload.actionTaken) details.push({ label: 'Action Recorded', value: payload.actionTaken });
    if (payload.reportedBy || payload.assignedOfficer) details.push({ label: 'Staff / Key Worker', value: payload.reportedBy || payload.assignedOfficer });
  }

  const html = renderNotificationHtml({
    title: rule.title,
    module: rule.module,
    severity,
    message: customBody || payload.incidentNotes || payload.reason || payload.description || payload.message || rule.description,
    details,
    actionRequired: isRecordEvent ? undefined : (payload.actionRequired || payload.actionTaken),
    metadata: rule.includeMetadata && !isRecordEvent ? payload : undefined,
    link: rule.includeLink !== false && appUrl ? appUrl : undefined,
    extraHtml: input.bodyHtml
  });

  // 8. Dispatch
  const baseLog = {
    id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    ruleId: rule.id, eventCode, module: rule.module, subject, recipients: recipientList,
    site: mergedContext.site, entityId: mergedContext.entityId,
    payloadSummary: JSON.stringify({ site: mergedContext.site, severity, entity: mergedContext.entityId }),
    dispatchedAt: new Date().toISOString()
  };

  if (!isSmtpConfigured()) {
    const errorMsg = 'Production SMTP Error: SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) not found in root .env';
    console.error(`[Production SMTP] ${errorMsg}`);
    if (dedupeKey) recentDispatch.delete(dedupeKey);
    await persistLog({ ...baseLog, status: 'failed' as const, errorMessage: errorMsg });
    return { status: 500, body: { success: false, delivered: false, error: errorMsg, ruleId: rule.id } };
  }

  const dispatchResult = await sendEmail({
    to: recipientList.join(', '),
    cc: ccList.length > 0 ? ccList.join(', ') : undefined,
    subject,
    html
  });
  if (!dispatchResult.success) {
    console.error(`[Production SMTP Error] Failed dispatching ${eventCode} to ${recipientList.join(', ')}:`, dispatchResult.message);
    if (dedupeKey) recentDispatch.delete(dedupeKey); // allow a retry of a failed send
  }

  // 9. Dispatch statistics
  rule.dispatchCount = (rule.dispatchCount || 0) + 1;
  rule.lastDispatchedAt = new Date().toISOString();
  try {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { error: statsError } = await admin.from('email_notification_rules').update({
        dispatch_count: rule.dispatchCount,
        last_dispatched_at: rule.lastDispatchedAt
      }).eq('id', rule.id);
      if (statsError) console.warn(`[Notifications] dispatch stats not persisted: ${statsError.message}`);
    }
  } catch {}

  // 10. Audit log with the real delivery outcome
  await persistLog({
    ...baseLog,
    status: dispatchResult.success ? ('delivered' as const) : ('failed' as const),
    errorMessage: dispatchResult.success ? undefined : dispatchResult.message
  });

  return {
    status: 200,
    body: { success: dispatchResult.success, delivered: dispatchResult.success, recipients: recipientList, subject, messageId: dispatchResult.messageId, logId: baseLog.id }
  };
}

/**
 * Called by the generic database routes after a record is saved. Reads the module's rule fresh, applies the
 * enabled flag and the selected trigger fields, then sends. Never throws: a notification problem must not fail a save.
 */
export async function notifyRecordEvent(opts: {
  table: string;
  kind: 'created' | 'updated';
  record: Record<string, any>;
  before?: Record<string, any> | null;
  incoming?: Record<string, any>;
  user?: { email?: string; name?: string } | null;
}): Promise<void> {
  try {
    const { table, kind, record, before, incoming, user } = opts;
    const code = kind === 'created' ? (LEGACY_CREATED_RULES[table] || genericEventCode(table, 'created')) : genericEventCode(table, 'updated');
    if (!getNotificationModules().some(m => m.table === table)) return;
    const rule = await readRule(code);
    if (!rule || !rule.enabled) return;
    const changed = kind === 'updated' ? changedFields(before, incoming || record) : [];
    if (kind === 'updated' && !updateMatchesTrigger(changed, rule.triggerFields)) return;
    await dispatchNotification({
      eventCode: code,
      payload: { ...record },
      site: record.site || record.siteName || record.propertyName,
      severity: 'Medium',
      entityId: record.id ? String(record.id) : undefined,
      actor: user?.name || user?.email,
      rule,
      changed,
      ignoreSeverity: true
    });
  } catch (err: any) {
    console.warn(`[Notifications] ${opts.kind} notification for ${opts.table} failed: ${err?.message || err}`);
  }
}

// POST /api/smtp/trigger - Unified event notification dispatcher (events raised by the app for special cases)
router.post('/trigger', async (req: Request, res: Response) => {
  const { eventCode, payload = {}, site, severity = 'Medium', entityId, targetRecipients = [] } = req.body || {};
  const out = await dispatchNotification({
    eventCode, payload, site, severity, entityId, targetRecipients,
    callerIsAdmin: isAdmin(req), actor: req.user?.name || req.user?.email
  });
  res.status(out.status).json(out.body);
});

// GET /api/smtp/modules - Modules discovered from the entity registry, with the fields a rule can react to
router.get('/modules', requireRole(...ADMIN_ROLES), (_req: Request, res: Response) => {
  res.json({ success: true, modules: getNotificationModules() });
});

// GET/PUT /api/smtp/master - Master ON/OFF switch for every notification email
router.get('/master', async (_req: Request, res: Response) => {
  res.json({ success: true, enabled: await readMasterEnabled() });
});
router.put('/master', requireRole('Super Admin'), async (req: Request, res: Response) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ success: false, error: 'Database not configured' });
  const enabled = !!req.body?.enabled;
  const { error } = await admin.from('app_settings').upsert(
    { id: MASTER_KEY, value: { enabled }, updated_by: req.user?.email || null },
    { onConflict: 'id' }
  );
  if (error) return res.status(500).json({ success: false, error: error.message });
  res.json({ success: true, enabled });
});

// POST /api/smtp/preview - Render the subject and email for a rule using sample data (nothing is sent)
router.post('/preview', requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  const { subjectTemplate, bodyTemplate, module: moduleLabel = 'Module', title = 'Notification', includeLink = true } = req.body || {};
  const ctx: Record<string, any> = {
    moduleLabel, site: 'Seven Kings Hotel', roomNo: '104', priority: 'High', status: 'Open', description: 'Sample description of the record.',
    actor: 'Sample User', createdBy: 'Sample User', timestamp: new Date().toLocaleDateString('en-GB'), changedFields: 'Status, Priority'
  };
  const appUrl = (process.env.APP_URL || process.env.PUBLIC_URL || 'https://sdtracker.example').replace(/\/$/, '');
  res.json({
    success: true,
    subject: interpolateTemplate(String(subjectTemplate || ''), ctx),
    html: renderNotificationHtml({
      title: String(title), module: String(moduleLabel), severity: 'Low',
      message: interpolateTemplate(String(bodyTemplate || ''), ctx),
      details: [{ label: 'Accommodation Site', value: ctx.site }, { label: 'Room', value: ctx.roomNo }, { label: 'Priority', value: ctx.priority }],
      link: includeLink ? appUrl : undefined
    })
  });
});

// GET /api/smtp/logs - Fetch recent delivery logs
router.get('/logs', async (req: Request, res: Response) => {
  // Delivery logs name sites and service users in their subjects, so
  // site-restricted staff only see logs for their own sites.
  const visible = (logs: any[]) => {
    if (!req.user || userCanAccessAllSites(req.user)) return logs;
    const sites = new Set(getUserAssignedSites(req.user).map(s => s.toLowerCase()));
    return logs.filter(l => sites.has(String(l.site || '').trim().toLowerCase()));
  };
  try {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data, error } = await admin
        .from('email_notification_logs')
        .select('*')
        .order('dispatched_at', { ascending: false })
        .limit(100);

      // An empty table is a real answer; only a missing table falls back to memory.
      if (!error && data) {
        const mapped = data.map(l => ({
          id: l.id,
          ruleId: l.rule_id,
          eventCode: l.event_code,
          module: l.module,
          subject: l.subject,
          recipients: l.recipients || [],
          site: l.site,
          status: l.status,
          errorMessage: l.error_message,
          entityId: l.entity_id,
          payloadSummary: l.payload_summary,
          dispatchedAt: l.dispatched_at
        }));
        return res.json({ success: true, logs: visible(mapped), persisted: true });
      }
    }
  } catch {}

  res.json({ success: true, logs: visible(runtimeLogs), persisted: false });
});

// POST /api/smtp/test-rule - Test dispatch a specific rule with mock payload
router.post('/test-rule', requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  const { ruleId, targetEmail } = req.body;
  if (!rulesLoadedFromDb) await loadRulesFromDb();
  const rule = runtimeRules.find(r => r.id === ruleId);

  if (!rule) {
    return res.status(404).json({ success: false, error: 'Rule not found' });
  }

  const recipient = targetEmail || process.env.SMTP_USER || 'admin@sdcommercial.co.uk';
  const mockPayload = {
    suName: 'Sample Service User',
    site: 'Seven Kings Hotel',
    roomNo: '104',
    defectType: 'Plumbing / Water Leak',
    complianceType: 'Gas Safety Certificate (CP12)',
    urgency: 'High',
    actionRequired: 'Key worker to review and verify property contractor notes.',
    incidentNotes: 'This is a test notification generated to verify the layout, tokens, and delivery for this notification rule.',
    recipientEmail: recipient
  };

  const subject = interpolateTemplate(rule.subjectTemplate, mockPayload);
  const html = renderNotificationHtml({
    title: `[TEST] ${rule.title}`,
    module: rule.module,
    severity: rule.minSeverity === 'All' ? 'Low' : rule.minSeverity,
    message: 'This is a verification test dispatch confirming that the rule configuration and formatting work properly.',
    details: [
      { label: 'Rule Name', value: rule.title },
      { label: 'Event Code', value: rule.eventCode },
      { label: 'Accommodation Site', value: mockPayload.site },
      { label: 'Room / Unit', value: mockPayload.roomNo },
      { label: 'Target Recipient', value: recipient }
    ],
    actionRequired: mockPayload.actionRequired
  });

  if (!isSmtpConfigured()) {
    return res.status(400).json({
      success: false,
      delivered: false,
      message: 'Production SMTP Error: SMTP credentials are not configured in root .env'
    });
  }

  const result = await sendEmail({
    to: recipient,
    subject: `[PROD TEST] ${subject}`,
    html
  });

  // Record in logs
  const logEntry = {
    id: 'test-log-' + Date.now(),
    ruleId: rule.id,
    eventCode: rule.eventCode,
    module: rule.module,
    subject: `[PROD TEST] ${subject}`,
    recipients: [recipient],
    site: mockPayload.site,
    status: result.success ? ('delivered' as const) : ('failed' as const),
    errorMessage: result.success ? undefined : result.message,
    dispatchedAt: new Date().toISOString()
  };
  await persistLog(logEntry);

  res.json({
    success: result.success,
    delivered: result.success,
    messageId: result.messageId,
    message: result.success 
      ? `Live production email successfully dispatched to ${recipient}.`
      : `Failed to dispatch test email to ${recipient}: ${result.message}`
  });
});

// Existing dedicated alert endpoints preserved for backward compatibility
router.post('/alert', async (req: Request, res: Response) => {
  const { recipient, title, message, entityId, site, severity = 'Urgent', metadata } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required.' });
  // Only administrators may direct an alert to an arbitrary address.
  const targetRecipient = (isAdmin(req) && recipient) || process.env.SMTP_USER || 'admin@sdcommercial.co.uk';

  if (!isSmtpConfigured()) {
    return res.status(500).json({ success: false, message: 'Production SMTP Error: SMTP is not configured in root .env' });
  }

  const result = await sendEmail({
    to: targetRecipient,
    subject: `[${severity.toUpperCase()} ALERT] SD Operations: ${title}`,
    html: renderNotificationHtml({
      title,
      module: 'Safeguarding',
      severity,
      message,
      details: [
        { label: 'Site / Accommodation', value: site || 'All Sites' },
        { label: 'Incident Reference', value: entityId || 'N/A' },
        { label: 'Priority / Risk', value: severity }
      ],
      metadata
    })
  });
  res.json(result);
});

router.post('/escalation-alert', async (req: Request, res: Response) => {
  const { suName, site, roomNo, incidentTitle, urgency = 'Critical', escalatedTo, reason, actionRequired, reportedBy, recipientEmail } = req.body;
  const targetEmail = (isAdmin(req) && recipientEmail) || process.env.SMTP_USER || 'admin@sdcommercial.co.uk';

  if (!isSmtpConfigured()) {
    return res.status(500).json({ success: false, message: 'Production SMTP Error: SMTP is not configured in root .env' });
  }

  const result = await sendEmail({
    to: targetEmail,
    subject: `🚨 [ESCALATION ALERT - ${urgency.toUpperCase()}] ${site}: ${suName} - ${incidentTitle || 'Immediate Attention Required'}`,
    html: renderNotificationHtml({
      title: incidentTitle || 'Safeguarding Escalation Notice',
      module: 'Safeguarding',
      severity: urgency,
      message: reason,
      details: [
        { label: 'Service User', value: `${suName || 'Confidential'} ${roomNo ? `(Room ${roomNo})` : ''}` },
        { label: 'Accommodation Site', value: site || 'Unspecified Property' },
        { label: 'Escalated To', value: escalatedTo || 'Assigned Lead Officer' },
        { label: 'Reported By', value: reportedBy || 'Duty Staff' }
      ],
      actionRequired
    })
  });
  res.json(result);
});

export default router;
