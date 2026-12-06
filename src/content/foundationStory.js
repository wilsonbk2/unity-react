// Editorial reconstruction grounded in Master v1.2 §§2.3/5.4, not a verbatim
// quotation. The unrecovered original §7A/7B paragraph remains an owner review item.
export const FOUNDATION_STORY = Object.freeze([
  { stage: 'The Motivation', title: 'Building the whole system.', paragraphs: [
    'Unity grew out of a personal interest in building complete, thoughtfully engineered software: understanding the work, shaping the data, designing the experience and connecting the pieces into a working whole.',
    'The ambition was to go beyond improving a single task. Each useful workflow could become part of something more comprehensive, with a durable architecture behind it and a consistent experience for the people doing the work.',
  ] },
  { stage: 'The Vision', title: 'One place to move work forward.', paragraphs: [
    'The opportunity was to bring related work into one centralized enterprise platform for District and Central Office personnel. Different responsibilities would still have their own tools and processes, but they could share a coherent foundation.',
    'That meant thinking about the experience across a process: finding the right information, understanding its status, knowing what needs attention and moving between connected workflows without having to reconstruct the larger picture each time.',
  ] },
  { stage: 'The Foundation', title: 'Designed to keep growing.', paragraphs: [
    'Unity’s foundation was designed around an extensible data backbone, including the relationships between FedID, UPC and Phase. The intention was to give new functionality a place to connect, rather than treating every new requirement as an isolated application.',
    'Modules, integrations, automation and reporting could then build on shared information and definitions. The five pillars below describe that architectural direction: what supports the system today and the principles guiding its continued development.',
  ] },
].map(Object.freeze));

export const FOUNDATION_PILLARS = Object.freeze([
  { id: 'centralized', title: 'Centralized & Scalable', summary: 'One connected platform, with room to grow.',
    description: 'Centralization gives related workflows a common home while allowing individual modules to serve different needs. A modular approach matters because new requirements should be able to connect to the system’s foundation instead of creating another disconnected destination.',
    examples: ['Module examples include PED, MOD Forms, Task Items and STIP Groupings support.', 'Shared enterprise data provides a consistent starting point across connected workflows.', 'Future direction: extend the platform with additional workflows and integrations as they are approved.'] },
  { id: 'data', title: 'Smart Data Infrastructure', summary: 'Relationships that give information context.',
    description: 'The FedID / UPC / Phase backbone organizes how project and phase information relates across the system. Curated data and common definitions help modules work from an understandable structure, and give automation and reporting meaningful relationships to follow.',
    examples: ['FedID, UPC and Phase provide the organizing relationships described in Unity’s architecture.', 'Data preparation and curation support consistent information across downstream uses.', 'Design direction: preserve extensible relationships as new modules and sources are introduced.'] },
  { id: 'interface', title: 'User-Friendly Interface', summary: 'An experience shaped around the work.',
    description: 'An enterprise platform is useful when people can find what they need and understand what to do next. Unity’s interface direction brings District and Central Office experiences into a coherent system, with practical navigation, search, filtering and status visibility.',
    examples: ['District and Central Office dashboards provide role-relevant entry points.', 'Search, filters and task status help users locate work and understand its current state.', 'Planned or evolving capabilities: theme appearance, live status/ticker elements and further interface refinements.'] },
  { id: 'workflow', title: 'Communication & Workflow', summary: 'Keep the next step connected to the context.',
    description: 'Connected workflows need more than a place to store information. Assignments and notifications help make responsibility and the next action visible. This pillar brings task coordination and communication into the same architectural story, while leaving room for clearer onboarding and feedback.',
    examples: ['Task Items, assignments and Power Automate notifications support workflow coordination.', 'Planned communication capabilities include MESSAGECENTER, onboarding and feedback/bug pathways.', 'Design direction: connected onboarding, feedback and bug-report pathways rather than detached follow-up channels.'] },
  { id: 'analytics', title: 'Analytics & Automation', summary: 'Make connected data useful beyond the transaction.',
    description: 'The same foundation that supports daily work should also support analysis and repeatable processing. Power BI reporting, Python ETL and integrated internal sources connect operational information to reporting and automation, with access appropriate to the work being performed.',
    examples: ['Power BI provides reporting and dashboard capabilities.', 'Python ETL and scheduled processing prepare and refresh information from integrated sources.', 'Design direction: align reporting and operational access with user responsibilities as the platform evolves.'] },
].map(Object.freeze));
