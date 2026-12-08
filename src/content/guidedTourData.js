import { APPLICATION_FEATURES } from './applicationFeatures.js';

const base = import.meta.env.BASE_URL;
const approved = (path, width, height) => {
  const asset = APPLICATION_FEATURES.flatMap(({ media }) => media).find(item => item.id === path);
  return { src: asset?.src, width, height, source: 'Approved screenshot · ' + path };
};
const recording = (name, number, time, width) => ({
  src: base + 'guided-tour/' + name + '.webp', width, height: 804,
  source: 'Recording ' + number + ' · ' + time + ' · sanitized still',
});

// Hotspot regions are percentages of the uncropped published asset: [left, top, width, height].
const point = (label, region, detail) => ({ label, region, detail });
const screen = (id, title, perspective, asset, description, hotspots, note) =>
  ({ id, title, perspective, asset, description, hotspots, note });

const districtQueue = recording('dqueue', 1, '01:53', 1538);
const districtForm = recording('dform', 2, '00:53', 1536);
const filters = recording('filters', 2, '00:17', 1536);
const centralReview = recording('coreview', 2, '02:54', 1536);
const agreement = recording('agreement', 2, '01:28', 1536);
const modReview = recording('modreview', 1, '00:42', 1538);
const modEdit = recording('modedit', 1, '03:23', 1538);
const approvedReview = approved('ped/2026-11-23-141814.png', 1326, 749);
const assignmentQueue = approved('ped/2026-11-23-141847.png', 1328, 749);
const history = approved('taskhistory/2026-11-23-141239.png', 1325, 747);

export const GUIDED_TOUR_MODULES = [
  {
    id: 'ped', title: 'PED Workflow', type: 'Workflow walkthrough',
    summary: 'Follow a Project End Date request from a District queue to Central Office review.',
    steps: [
      screen('queue', 'Locate the line item', 'District perspective', districtQueue,
        'The District queue shows which items need attention. Open a PED line item to work in the context of the right project and phase.',
        [
          point('Queue search', [27.5,15,19,6], 'Use the search field to narrow the visible line items.'),
          point('Work status', [32,24,11,7], 'Outstanding marks work still awaiting action. In the live queue, the status appears alongside expiry information.'),
        ]),
      screen('project', 'Confirm the project and phase', 'District perspective', districtForm,
        'The agreement panel places the Federal ID, UPC and phase beside the request. The connected-system links provide another way to check project context when needed.',
        [
          point('Agreement identifiers', [4.5,18.5,37,18], 'Confirm the Federal ID, UPC and phase before working on the request. Record values have been removed from this capture.'),
          point('Connected systems', [70,14,19,5], 'PCO, POOL and PCES are visible links in the application. This walkthrough does not open those systems.'),
        ]),
      screen('request', 'Prepare the District submission', 'District perspective', districtForm,
        'Choose whether to request an extension, specify the justification type, and explain the request. This view shows the entry form; it does not submit a request.',
        [
          point('Extension choice', [48,35,13,12], 'Indicate whether to extend the PED. The duration field is shown to the right.'),
          point('Justification type', [48,49,38,13], 'Choose the category that best explains the request before entering the supporting narrative.'),
          point('Submit area', [85.5,68,9,5], 'This is the live application’s submission control. The tour only explains it.'),
        ]),
      screen('handoff', 'Read the District submission', 'Central Office perspective', approvedReview,
        'Central Office sees the submitted task type and justification beside the agreement. This role transition uses a separate approved example; the screens are not one continuous record.',
        [
          point('District submission details', [49,20,42,30], 'Read the task type and justification before deciding how to respond.'),
        ]),
      screen('decision', 'Review the decision and comments', 'Central Office perspective', centralReview,
        'The reviewer can choose a decision and add comments. Work status and action history can be reviewed separately; this walkthrough does not apply a decision or simulate its outcome.',
        [
          point('Accept or Deny', [49,58,25,8], 'This field records the review decision before submission. A choice visible in a still does not prove a completed decision.'),
          point('Review comments', [49,74,44,20], 'Review comments can accompany the decision and provide context for any follow-up.'),
        ],
        'PED rule: View Revision Reason is available only when the line item is in Revision Needed status and its corresponding check button has been selected.'),
      screen('follow-up', 'Follow status and history', 'Record review', agreement,
        'Use the agreement view to distinguish a line item’s current status from the history of related task actions.',
        [
          point('Line item history', [48,13,46,22], 'The rows show individual work items and their status. Complete and Outstanding refer to separate rows here, not a simulated status change.'),
          point('Task item history', [48,52,46,15], 'The lower section surfaces task activity tied to the agreement.'),
        ]),
    ],
  },
  {
    id: 'mod', title: 'MOD Forms', type: 'Workflow walkthrough',
    summary: 'Inspect form questions, a submitted form, review choices and a follow-up edit view.',
    steps: [
      screen('entry', 'Inspect the form entry', 'District perspective', approved('mod/2026-11-23-141623.png',1325,747),
        'A modification form sits alongside agreement details so the user can review what is changing in the context of the selected project.',
        [
          point('Modification questions', [48,23,31,30], 'The form asks about scope, project limits, the original estimate, and overrun or underrun.'),
          point('Justification', [48,55,46,34], 'The narrative provides review context for the answers above.'),
        ]),
      screen('submission', 'Review a submitted form', 'Central Office perspective', approved('mod/2026-11-23-142000.png',1326,747),
        'The submitted information and the review controls sit side by side. Review the request and its justification before recording a decision.',
        [point('Submitted information', [17,25,33,48], 'The reviewer can inspect the submitted fields and scroll the live form to see more context.')]),
      screen('decision', 'Inspect the review choices', 'Central Office perspective', modReview,
        'The recording shows Approve, Deny and On Hold in the review menu. These are visible choices, not outcomes applied by this demo.',
        [point('Decision menu', [51.5,26,13,29], 'The reviewer selects a decision and can add comments. Opening this hotspot does not record a decision.')]),
      screen('follow-up', 'See the follow-up edit view', 'District perspective', modEdit,
        'The recording shows an editable MOD form reached from a District line item that needed revision. This is a separate example from the review screen.',
        [
          point('Form fields', [22,28,23,58], 'The edit screen retains project context and the change questions. Identifiers are hidden in this still.'),
          point('Submit Changes', [66,19,13,6], 'The live control sends changes. The walkthrough neither edits nor submits a form.'),
        ]),
    ],
  },
  {
    id: 'routing', title: 'Task Management & Workflow Routing', type: 'Workflow walkthrough',
    summary: 'Find work in a queue and see how assignment, status and history provide context.',
    steps: [
      screen('filters', 'Narrow the work queue', 'District perspective', filters,
        'Open the filters to narrow the list by module, task status or project manager. In the recording, switching the module changed which work the queue displayed.',
        [
          point('Module filter', [63,24,13,11], 'Choose the work category, such as PED or MOD.'),
          point('Task status filter', [63,37,13,11], 'Narrow the list using the workflow status instead of scanning every row.'),
        ]),
      screen('assigned', 'Review the assignments', 'Central Office perspective', assignmentQueue,
        'The assignment screen places the queue beside its filters. That makes it easier to distinguish work assigned for review from items still with the District.',
        [
          point('Assigned queue', [5,20,55,28], 'The list shows the items and their status for the selected assignment view.'),
          point('Assignment filters', [62,21,32,58], 'Assignment status, District, completion status and UPC search help locate the work.'),
        ]),
      screen('trail', 'Trace a line item and its actions', 'Record review', history,
        'A project agreement can have several line items and several task actions. The history view keeps those two levels distinct.',
        [point('History panels', [48,13,46,73], 'Line Item History describes the work records; Task Item History shows the supporting actions.')]),
    ],
  },
  {
    id: 'information', title: 'Project & Federal Agreement Information', type: 'Guided exploration',
    summary: 'See how project identifiers and federal agreement information support workflow decisions.',
    steps: [
      screen('project', 'Read project context in place', 'Project information', approved('ped/2026-11-23-141708.png',1325,747),
        'The phase screen puts key agreement information beside the work so the visitor can see how context supports a request.',
        [
          point('Project context', [4,12,40,48], 'Federal ID, UPC, phase, dates and eligibility context appear together.'),
          point('System references', [69,12,24,7], 'The application exposes references to other VDOT systems without requiring this tour to connect to them.'),
        ]),
      screen('agreement', 'Open the federal agreement context', 'Agreement information', agreement,
        'The agreement view separates federal status, associated project phases and related work history.',
        [
          point('Status information', [4,47,40,20], 'Federal and PED status are separate fields for the selected agreement.'),
          point('Associated project phases', [4,73,40,12], 'This section lists the project phases linked to the federal agreement.'),
        ]),
    ],
  },
  {
    id: 'accelerate', title: 'Accelerate PE', type: 'Guided exploration',
    summary: 'Look at readiness checks, supporting information and a submitted request.',
    steps: [
      screen('checks', 'Inspect readiness checks', 'Readiness', approved('accelpe/2026-11-25-094002.png',590,371),
        'The indicators provide a quick view of the checks used to prepare an Accelerated Preliminary Engineering request.',
        [point('Readiness indicators', [2,15,55,71], 'Checks include STIP presence, job number, schedule, funding and whether a project is locally administered.')]),
      screen('review', 'Review a submitted request', 'Request review', approved('accelpe/2026-11-23-140102.png',1326,747),
        'The reviewer sees information supporting the request alongside the task and comments controls.',
        [
          point('Request information', [16,28,34,58], 'The panel collects readiness context relevant to the request.'),
          point('Task and comments', [52,23,32,62], 'The reviewer has separate space for the task decision and accompanying comments.'),
        ]),
    ],
  },
  {
    id: 'fedid', title: 'FedID Creator', type: 'Guided exploration',
    summary: 'Explore how agreement records show readiness, identifiers and projected Federal IDs.',
    steps: [
      screen('agreements', 'Find an agreement record', 'Agreement queue', approved('fedidcreate/2026-11-23-142241.png',1327,747),
        'The queue shows candidate records and contextual filters. The tour explains the screen without creating identifiers.',
        [
          point('Agreement search', [34,12,24,9], 'Search the agreement list to locate the project to inspect.'),
          point('Queue filters', [61,22,34,49], 'Filters include District, assignment status and phase.'),
        ]),
      screen('readiness', 'Read identifier and readiness details', 'Agreement context', approved('fedidcreate/2026-11-25-094320.png',621,244),
        'Rows show relevant project details, warnings and projected Federal IDs where available.',
        [point('Readiness and projected ID', [49,3,43,91], 'A warning signals a record to inspect; a projected ID is information shown on the row, not a new identifier generated by this tour.')]),
    ],
  },
  {
    id: 'messages', title: 'Message Center', type: 'Guided exploration',
    summary: 'See how Unity keeps a conversation alongside the project it concerns.',
    steps: [
      screen('thread', 'Inspect a project conversation', 'Project communication', approved('messagecentr/2026-11-23-135507.png',1096,618),
        'The project and the conversation share the same view, keeping the discussion tied to the work.',
        [
          point('Conversation history', [48,20,47,41], 'Messages are shown in sequence, alongside the related agreement. These are approved example messages.'),
          point('Response area', [49,65,47,25], 'In the live application the response area is where the user replies. This demo does not send messages.'),
        ]),
    ],
  },
  {
    id: 'history', title: 'Task Notes / Record History', type: 'Guided exploration',
    summary: 'Distinguish related line-item status from individual task notes and actions.',
    steps: [
      screen('notes', 'Read the record trail', 'Record review', approved('taskhistory/2026-11-25-094739.png',590,346),
        'This detail view places line items above task-level activity, preserving the difference between work status and actions recorded against it.',
        [
          point('Line-item rows', [1,2,96,62], 'Each row identifies a separate item, module and status in the approved example.'),
          point('Task item history', [1,70,96,28], 'The lower list shows actions connected to the record. The example uses a public-neutral demonstration account.'),
        ]),
    ],
  },
  {
    id: 'roles', title: 'Role-Based Access', type: 'Guided exploration',
    summary: 'See the distinction between module responsibilities and District assignments.',
    steps: [
      screen('assignments', 'Inspect role and District assignments', 'Administrative view', approved('userroles/2026-11-25-094828.png',485,354),
        'This administrative screen connects account responsibilities to roles and Districts. Ordinary users do not change their role as a workflow step.',
        [
          point('Module roles', [2,2,52,49], 'Roles and module access describe responsibilities assigned to the user.'),
          point('District assignment', [59,2,40,94], 'The list identifies Districts associated with the user’s responsibilities.'),
        ]),
    ],
  },
  {
    id: 'bugs', title: 'Bug Reporting', type: 'Guided exploration',
    summary: 'Inspect the issue entry fields and the list used to check progress.',
    steps: [
      screen('tickets', 'Report and follow an issue', 'Support workflow', approved('bugreport/2026-11-23-140256.png',1325,747),
        'Unity provides an issue form and a status list so users can describe a problem and follow it in the same area.',
        [
          point('Ticket form', [4,24,47,50], 'Choose the issue type and describe the problem. The tour does not submit tickets.'),
          point('Issue status list', [54,14,40,60], 'The list shows examples of issues and resolution status.'),
        ]),
    ],
  },
  {
    id: 'display', title: 'Themes & Display', type: 'Guided exploration',
    summary: 'Compare approved light and dark application views.',
    steps: [
      screen('light', 'Explore the light presentation', 'Application display', approved('lightdarkmode/2026-11-19-133038.png',1389,783),
        'Compare Unity’s light and dark presentation on the same kind of entrance screen. Next shows the approved dark example.',
        [point('Display control', [0.5,0.5,5,7], 'The appearance control is separate from your Unity React website theme.')]),
      screen('dark', 'Compare the dark presentation', 'Application display', approved('lightdarkmode/2026-09-14-125724.png',1395,785),
        'Dark mode changes the presentation of the interface. The walkthrough does not change application settings.',
        [point('Display control', [0.5,0.5,5,7], 'The sun icon is visible in this dark-mode example.')]),
    ],
  },
];
