// Before Unity: project history from Master Specification v1.2 §2.2.
// Percentages are shared by the focus plane, hotspot and (for galaxies) optical art.
export const CHAOS_HOTSPOTS = Object.freeze([
  {
    id: 'separate-systems', title: 'Separate systems', marker: 'Star', x: 20, y: 36,
    description: 'Work was spread across separate Microsoft Access databases. Each supported part of the process, but the tools did not share a single view of the work.',
  },
  {
    id: 'manual-steps', title: 'Updates by hand', marker: 'Star', x: 46, y: 22,
    description: 'Keeping production data up to date meant running button sequences in individual databases. People repeated those steps across tools to keep work moving.',
  },
  {
    id: 'file-handoffs', title: 'The handoff was a file', marker: 'Star', x: 68, y: 29,
    description: 'Where systems did not talk to one another, people passed spreadsheets and updates by email. The next person had to find the right file and carry the information into their own workflow.',
  },
  {
    id: 'out-of-sync', title: 'Which record was right?', marker: 'Star', x: 83, y: 39,
    description: 'Duplicate, outdated or inconsistent records made it hard to tell which information to trust. People had to compare sources and clean up data before it could support reliable reporting.',
  },
  {
    id: 'maintenance', title: 'Access was hard to manage', marker: 'Star', x: 69, y: 48,
    description: 'Separate tools meant separate permissions. Access controls were limited, and coordinating who could work with which records added another layer of manual effort.',
  },
  {
    id: 'connectivity', title: 'Work could come to a stop', marker: 'Star', x: 48, y: 40,
    description: 'Some workflows relied on a working VPN connection. Database locks or corruption could interrupt work and require users to exit before it could resume.',
  },
  {
    id: 'shared-visibility', title: 'The case for Unity', marker: 'Galaxy', x: 30, y: 22,
    description: 'Seeing the whole picture meant gathering updates from several places. Unity grew out of the need to bring records, access and workflows together. Foundation picks up the story with how that shared system began.',
  },
].map(topic => Object.freeze(topic)));

export const CHAOS_GALAXIES = Object.freeze({
  primary: CHAOS_HOTSPOTS.at(-1),
  secondary: Object.freeze({ x: 88, y: 19 }),
});
