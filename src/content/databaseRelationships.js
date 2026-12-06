/**
 * Approved conceptual Unity relationship model.
 * Cardinality describes the conceptual model, which includes relationships enforced
 * in the backend and logical relationships implemented in the Canvas app.
 * Keep relationship facts independent from the SVG layout and renderer.
 */

export const DATABASE_TABLE_GROUPS = [
  { id: 'core', label: 'PROJECT DATA BACKBONE', nodeLabel: 'PROJECT CORE', description: 'Shared project identifiers and operational line items.' },
  { id: 'workflow', label: 'OPERATIONAL WORKFLOW', nodeLabel: 'WORKFLOW RECORD', description: 'Project-linked workflow and companion records.' },
  { id: 'people', label: 'USER & ASSIGNMENT MODEL', nodeLabel: 'USER / ACCESS', description: 'Users, roles, district assignments and manager context.' },
  { id: 'communication', label: 'COMMUNICATION CONTEXT', nodeLabel: 'COMMUNICATION', description: 'Communication associated with project and line-item context.' },
];

export const DATABASE_TABLES = [
  {
    id: 'FEDUPCPHASE_MASTER', group: 'core',
    purpose: 'The core Federal-ID / UPC / Phase backbone that supports operational line items.',
    context: 'This is the shared project-data parent in the approved conceptual model.',
  },
  {
    id: 'LINEITEMS', group: 'core',
    purpose: 'Operational line-item records linked to the shared Federal-ID / UPC / Phase backbone.',
    context: 'LINEITEMS is the central junction for task, modification, PED, funding, Accelerated PE, communication and Federal-ID workflow relationships.',
  },
  {
    id: 'TASKITEMS', group: 'workflow',
    purpose: 'Work assignments and actions linked to a specific line item.',
    context: 'The approved model allows multiple task/action records for one line item.',
  },
  {
    id: 'MODFORMS', group: 'workflow',
    purpose: 'Modification form records tied to a line item.',
    context: 'The approved model allows multiple modification form records for one line item.',
  },
  {
    id: 'PEDMAIN', group: 'workflow',
    purpose: 'PED workflow records tied to a line item.',
    context: 'The conceptual model pairs the main PED workflow record with PEDJUST.',
  },
  {
    id: 'FUNDVERMAIN', group: 'workflow',
    purpose: 'Funding verification records tied to a line item.',
    context: 'The conceptual model pairs the main funding verification record with FUNDVERCOM.',
  },
  {
    id: 'ACCELPE', group: 'workflow',
    purpose: 'Accelerated PE authorization and process records linked to a line item.',
    context: 'The relationship is presented at the conceptual level; detailed field lineage is not asserted.',
  },
  {
    id: 'USERTABLE', group: 'people',
    purpose: 'User records connected to role assignments, district assignments, manager context and a user-specific MODE association.',
    context: 'Managers assign roles and districts in the Unity Canvas app. A user may hold several roles or district assignments.',
  },
  {
    id: 'USERROLE', group: 'people',
    purpose: 'Role assignments associated with a user; roles determine responsibility over relevant line items.',
    context: 'Central Office users are linked to relevant line items based on their assigned roles and districts.',
  },
  {
    id: 'USERASSIGN', group: 'people',
    purpose: 'District and assignment records associated with a user.',
    context: 'Users may serve multiple districts. A line item’s district comes from its project data.',
  },
  {
    id: 'MANAGERASSIGN', group: 'people',
    purpose: 'Manager assignment context for users.',
    context: 'One manager may supervise multiple users; each user has one manager in this conceptual model.',
  },
  {
    id: 'GROUPINGSUMMARY', group: 'core',
    purpose: 'A grouping summary associated one-to-one with the core Federal-ID / UPC / Phase record.',
    context: 'The supplied conceptual relationship is one-to-one.',
  },
  {
    id: 'MESSAGECENTER', group: 'communication',
    purpose: 'Communication records may be associated with the core project record and separately with a particular line-item context.',
    context: 'Both approved relationship paths are retained as distinct edges; the communication model also presents District-to-Central Office context.',
  },
  {
    id: 'CREATEFEDID', group: 'workflow',
    purpose: 'Federal-ID creation workflow associated one-to-one with a line item.',
    context: 'The approved model also links this workflow one-to-one with FEDIDPREFIX.',
  },
  {
    id: 'FEDIDPREFIX', group: 'workflow',
    purpose: 'Prefix configuration referenced by the Federal-ID generation workflow.',
    context: 'The supplied conceptual relationship with CREATEFEDID is one-to-one.',
  },
  {
    id: 'FUNDVERCOM', group: 'workflow',
    purpose: 'Companion detail/comment record for the main funding verification record.',
    context: 'The supplied conceptual relationship with FUNDVERMAIN is one-to-one.',
  },
  {
    id: 'PEDJUST', group: 'workflow',
    purpose: 'Justification associated one-to-one with the main PED workflow record.',
    context: 'The supplied conceptual relationship with PEDMAIN is one-to-one.',
  },
  {
    id: 'MODE', group: 'people',
    purpose: 'User-specific operational mode/display association.',
    context: 'The supplied conceptual relationship with USERTABLE is one-to-one.',
  },
];

export const DATABASE_RELATIONSHIPS = [
  { id: 1, parent: 'FEDUPCPHASE_MASTER', cardinality: '1:N', child: 'LINEITEMS', group: 'core', description: 'The core Federal-ID / UPC / Phase backbone supports operational line items.' },
  { id: 2, parent: 'LINEITEMS', cardinality: '1:N', child: 'TASKITEMS', group: 'workflow', description: 'Work assignments and actions are linked to a specific line item.' },
  { id: 3, parent: 'LINEITEMS', cardinality: '1:N', child: 'MODFORMS', group: 'workflow', description: 'Modification form records are tied to a line item.' },
  { id: 4, parent: 'LINEITEMS', cardinality: '1:N', child: 'PEDMAIN', group: 'workflow', description: 'PED workflow records are tied to a line item.' },
  { id: 5, parent: 'LINEITEMS', cardinality: '1:N', child: 'FUNDVERMAIN', group: 'workflow', description: 'Funding verification records are tied to a line item.' },
  { id: 6, parent: 'LINEITEMS', cardinality: '1:N', child: 'ACCELPE', group: 'workflow', description: 'Accelerated PE authorization and process records are linked to a line item.' },
  { id: 7, parent: 'USERTABLE', cardinality: '1:N', child: 'USERROLE', group: 'people', description: 'A user may have multiple role assignments.' },
  { id: 8, parent: 'USERTABLE', cardinality: '1:N', child: 'USERASSIGN', group: 'people', description: 'A user may serve different districts or assignments.' },
  { id: 9, parent: 'MANAGERASSIGN', cardinality: '1:N', child: 'USERTABLE', group: 'people', description: 'A manager may supervise multiple users; each user has one manager in this model.' },
  { id: 10, parent: 'USERROLE', cardinality: '1:N', child: 'LINEITEMS', group: 'people', description: 'Roles determine responsibility over relevant line items.' },
  { id: 11, parent: 'FEDUPCPHASE_MASTER', cardinality: '1:1', child: 'GROUPINGSUMMARY', group: 'core', description: 'A core project record relates to its grouping summary.' },
  { id: 12, parent: 'FEDUPCPHASE_MASTER', cardinality: '1:N', child: 'MESSAGECENTER', group: 'communication', description: 'Communication can be tied to the core project record.' },
  { id: 13, parent: 'LINEITEMS', cardinality: '1:N', child: 'MESSAGECENTER', group: 'communication', description: 'Communication may also be tied to a particular line-item context.' },
  { id: 14, parent: 'LINEITEMS', cardinality: '1:1', child: 'CREATEFEDID', group: 'workflow', description: 'A line item is associated with the Federal-ID creation workflow.' },
  { id: 15, parent: 'CREATEFEDID', cardinality: '1:1', child: 'FEDIDPREFIX', group: 'workflow', description: 'Federal-ID generation references prefix configuration.' },
  { id: 16, parent: 'FUNDVERMAIN', cardinality: '1:1', child: 'FUNDVERCOM', group: 'workflow', description: 'The main funding verification record has a companion detail/comment record.' },
  { id: 17, parent: 'PEDMAIN', cardinality: '1:1', child: 'PEDJUST', group: 'workflow', description: 'The main PED workflow record has an associated justification.' },
  { id: 18, parent: 'USERTABLE', cardinality: '1:1', child: 'MODE', group: 'people', description: 'A user has a user-specific operational mode/display association.' },
];

export const DATABASE_TABLE_BY_ID = Object.fromEntries(DATABASE_TABLES.map(table => [table.id, table]));
export const DATABASE_RELATIONSHIP_BY_ID = Object.fromEntries(DATABASE_RELATIONSHIPS.map(relation => [relation.id, relation]));
export const DATABASE_CONTENT_SCOPE = 'A conceptual link need not be a SQL foreign key.';
export const DATABASE_ASSIGNMENT_CONTEXT = 'Multiple records can share a district and role. During processing and Load, backend queries retrieve Dataverse assignments to link data and line items to the appropriate employees.';

export function getRelationshipsForTable(tableId) {
  return DATABASE_RELATIONSHIPS.filter(relation => relation.parent === tableId || relation.child === tableId);
}
