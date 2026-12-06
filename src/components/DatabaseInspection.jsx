import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditorialText, EditorialCTA } from './EditorialElements.jsx';
import {
  DATABASE_ASSIGNMENT_CONTEXT,
  DATABASE_CONTENT_SCOPE,
  DATABASE_RELATIONSHIPS,
  DATABASE_TABLE_GROUPS,
  DATABASE_TABLES,
  DATABASE_TABLE_BY_ID,
  getRelationshipsForTable,
} from '../content/databaseRelationships.js';
import { DATABASE_LAYOUT, DATABASE_VIEWBOX, getRelationshipGeometry } from '../content/databaseLayout.js';
import './DatabaseInspection.css';

const relationLabel = relation => `${relation.parent} ${relation.cardinality} ${relation.child}`;
const focusId = item => item?.type === 'table' ? `db-table-${item.id}` : item?.type === 'relationship' ? `db-rel-${item.id}` : null;
const isActivationKey = event => event.key === 'Enter' || event.key === ' ';

function getContext(active) {
  if (active?.type === 'table') {
    const table = DATABASE_TABLE_BY_ID[active.id];
    return {
      key: `table-${table.id}`,
      code: `${table.group.toUpperCase()} / TABLE`,
      title: table.id,
      summary: table.purpose,
    };
  }
  if (active?.type === 'relationship') {
    const relation = DATABASE_RELATIONSHIPS.find(item => item.id === active.id);
    return {
      key: `relationship-${relation.id}`,
      code: `RELATIONSHIP ${String(relation.id).padStart(2, '0')} / ${relation.cardinality}`,
      title: `${relation.parent}  →  ${relation.child}`,
      summary: relation.description,
    };
  }
  return {
    key: 'database-overview',
    code: 'DATABASE / CONCEPTUAL MODEL',
    title: 'Connected records. Shared context.',
    summary: 'SQL Server supports acquisition, staging, cleaning, normalization and reconciliation. Scheduled backend jobs prepare data for sync. Dataverse stores production records for Canvas app workflows and assignments.',
  };
}

function getActiveModel(active) {
  if (!active) return { relationshipIds: [], tableIds: [] };
  if (active.type === 'relationship') {
    const relation = DATABASE_RELATIONSHIPS.find(item => item.id === active.id);
    return { relationshipIds: [relation.id], tableIds: [relation.parent, relation.child] };
  }
  const relations = getRelationshipsForTable(active.id);
  return {
    relationshipIds: relations.map(item => item.id),
    tableIds: [...new Set([active.id, ...relations.flatMap(item => [item.parent, item.child])])],
  };
}

function ContextCallout({ active }) {
  const reduced = useReducedMotion();
  const info = getContext(active);
  const content = <>
    <p className="db-context-kicker">{info.code}</p>
    <h3 className={`db-context-heading${info.key==='database-overview' ? ' db-human-title' : ''}`}>{info.title}</h3>
    <p className="db-context-copy">{info.summary}</p>
  </>;
  return <div className="db-context" aria-live="polite" aria-atomic="true">
    {reduced ? <div className="db-context-state">{content}</div> : <AnimatePresence mode="wait" initial={false}>
      <motion.div key={info.key} className="db-context-state"
        initial={{ opacity: 0, y: 7, x: -3, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, x: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -3, filter: 'blur(2px)' }}
        transition={{ duration: 0.48, ease: [0.16, 0.84, 0.22, 1] }}>
        {content}
      </motion.div>
    </AnimatePresence>}
  </div>;
}

function RelationshipIndicators({ active, onHover, onInspect }) {
  const activeIds = new Set(getActiveModel(active).relationshipIds);
  const current = active?.type === 'relationship' ? active.id : null;
  const label = active?.type === 'table'
    ? `${activeIds.size} of 18 relationships connect to ${active.id}`
    : current
      ? `Relationship ${current} of 18 selected: ${relationLabel(DATABASE_RELATIONSHIPS.find(item => item.id === current))}`
      : '18 approved conceptual relationships; no table or relationship selected';

  return <div className="db-relationship-index" role="group" aria-label={label}>
    <div className="db-index-heading"><span>RELATIONSHIP TRACE</span><span>{activeIds.size.toString().padStart(2, '0')} / 18</span></div>
    <div className="db-index-bars">
      {DATABASE_RELATIONSHIPS.map(relation => {
        const selected = current === relation.id;
        const connected = activeIds.has(relation.id);
        return <button key={relation.id} type="button"
          className={`db-index-marker${connected ? ' is-connected' : ''}${selected ? ' is-selected' : ''}`}
          data-db-indicator={relation.id}
          aria-label={`Inspect relationship ${relation.id}: ${relationLabel(relation)}`}
          aria-pressed={selected}
          title={`${String(relation.id).padStart(2, '0')} · ${relationLabel(relation)}`}
          onPointerEnter={() => onHover({ type: 'relationship', id: relation.id })}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover({ type: 'relationship', id: relation.id })}
          onBlur={() => onHover(null)}
          onClick={() => onInspect({ type: 'relationship', id: relation.id })}>
          <i aria-hidden="true" />
        </button>;
      })}
    </div>
    <small>Each marker opens its numbered relationship.</small>
  </div>;
}

function TableIcon({ id, x, y }) {
 const drawings = {
  FEDUPCPHASE_MASTER: <><ellipse cx="16" cy="6" rx="11" ry="4"/><path d="M5 6v20c0 5 22 5 22 0V6M5 15c0 5 22 5 22 0"/></>,
  LINEITEMS: <><rect x="4" y="3" width="24" height="26"/><path d="M4 11h24M11 11v18M15 17h8M15 23h8"/></>,
  TASKITEMS: <><rect x="5" y="3" width="22" height="26"/><path d="m9 12 2 2 4-5M18 12h5m-14 9 2 2 4-5M18 21h5"/></>,
  MODFORMS: <><path d="M7 2h13l6 6v22H7zM20 2v7h6M11 15h11M11 20h11M11 25h7"/></>,
  PEDMAIN: <><path d="M6 2h14l6 6v22H6zM20 2v7h6M10 16h11M10 21h7"/><circle cx="21" cy="24" r="4"/></>,
  FUNDVERMAIN: <><rect x="4" y="5" width="24" height="22"/><path d="M4 12h24M9 18h6M9 22h4m6-2 3 3 5-6"/></>,
  ACCELPE: <><path d="m4 10 9 6-9 6m10-12 9 6-9 6M28 7v18"/></>,
  USERTABLE: <><circle cx="16" cy="10" r="6"/><path d="M5 29v-4c0-10 22-10 22 0v4"/></>,
  USERROLE: <><path d="m16 3 11 4v9c0 7-11 13-11 13S5 23 5 16V7z"/><path d="m10 15 4 4 8-8"/></>,
  USERASSIGN: <><circle cx="11" cy="9" r="5"/><path d="M2 27v-4c0-8 16-8 16 0m4-14h8m-4-4v8m-6 10 3 3 7-8"/></>,
  MANAGERASSIGN: <><rect x="11" y="2" width="10" height="8"/><path d="M16 10v7M6 17h20M6 17v5m20-5v5"/><rect x="1" y="22" width="10" height="8"/><rect x="21" y="22" width="10" height="8"/></>,
  GROUPINGSUMMARY: <><rect x="2" y="5" width="11" height="9"/><rect x="19" y="5" width="11" height="9"/><rect x="10" y="22" width="12" height="8"/><path d="M7 14v4h18v-4m-9 4v4"/></>,
  MESSAGECENTER: <><path d="M3 4h26v20H14l-7 5v-5H3zM8 10h16M8 16h12"/></>,
  CREATEFEDID: <><rect x="3" y="7" width="26" height="18"/><path d="M8 12h8M8 18h5m10-7v10m-5-5h10"/></>,
  FEDIDPREFIX: <><path d="m5 9-4 7 4 7m22-14 4 7-4 7M11 8v16M21 8v16M8 13h16M8 19h16"/></>,
  FUNDVERCOM: <><path d="M3 5h26v20H14l-7 5v-5H3zM8 11h13m-13 6h9"/><path d="m21 15 3 3 5-6"/></>,
  PEDJUST: <><path d="M6 2h20v28H6zM10 9h12M10 15h12M10 21h8"/></>,
  MODE: <><path d="M4 9h24M4 23h24"/><circle cx="12" cy="9" r="4"/><circle cx="22" cy="23" r="4"/></>,
 };
 return <g className="db-node-icon" transform={`translate(${x-16} ${y-16})`} aria-hidden="true">{drawings[id]}</g>;
}

function DatabaseDiagram({ active, selected, detail, zoom, onHover, onInspect, onClear }) {
  const { relationshipIds, tableIds } = getActiveModel(active);
  const activeRelations = new Set(relationshipIds);
  const activeTables = new Set(tableIds);
  const selectedGroup = selected?.type === 'table' ? DATABASE_TABLE_BY_ID[selected.id]?.group : null;
  const groupLabel = Object.fromEntries(DATABASE_TABLE_GROUPS.map(group => [group.id, group.nodeLabel]));

  return <svg className="db-diagram" viewBox={DATABASE_VIEWBOX} role="group"
    aria-label="Interactive Unity conceptual entity relationship diagram with 18 directed relationships"
    style={{ width: `${1560 * zoom}px`, minWidth: `${1560 * zoom}px` }} onClick={event => { if (!event.target.closest('[data-db-table],[data-db-relationship]')) onClear(); }}>
    <g className="db-diagram-frames" aria-hidden="true">
      {DATABASE_LAYOUT.groupLabels.map(group => <path key={group.id} d={group.outline}
        className={`db-group-frame${selectedGroup === group.id ? ' is-selected' : ''}`}
        vectorEffect="non-scaling-stroke" />)}
    </g>
    <g className="db-diagram-guides" aria-hidden="true">
      {DATABASE_LAYOUT.groupLabels.map(group => <text key={group.id} x={group.x} y={group.y}
        className={`db-group-label${selectedGroup === group.id ? ' is-selected' : ''}`}>{group.label}</text>)}
      <text x="55" y="1145" className="db-diagram-footnote">PARENT → RELATED TABLE / CONCEPTUAL CARDINALITY</text>
    </g>

    <g className="db-edges">
      {DATABASE_RELATIONSHIPS.map(relation => {
        const connected = activeRelations.has(relation.id);
        const unrelated = Boolean(active) && !connected;
        const geometry = getRelationshipGeometry(relation);
        const path = geometry.path;
        const many = relation.cardinality === '1:N';
        const inspect = () => onInspect({ type: 'relationship', id: relation.id });
        return <g key={relation.id} id={`db-rel-${relation.id}`}
          className={`db-edge${connected ? ' is-connected' : ''}${unrelated ? ' is-unrelated' : ''}${detail?.type === 'relationship' && detail.id === relation.id ? ' is-selected' : ''}`}
          role="button" tabIndex={0}
          aria-label={`Relationship ${relation.id}: ${relation.parent}, one ${many ? 'to many' : 'to one'}, ${relation.child}. ${relation.description}`}
          aria-pressed={detail?.type === 'relationship' && detail.id === relation.id}
          data-db-relationship={relation.id}
          onPointerEnter={() => onHover({ type: 'relationship', id: relation.id })}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover({ type: 'relationship', id: relation.id })}
          onBlur={() => onHover(null)}
          onClick={inspect}
          onKeyDown={event => { if (isActivationKey(event)) { event.preventDefault(); inspect(); } }}>
          <title>{`${relation.id}. ${relationLabel(relation)} — ${relation.description}`}</title>
          <path d={path} className="db-edge-hit" />
          <path d={path} className="db-edge-line" />
          <path d={geometry.cardinality} className="db-cardinality-mark" data-db-cardinality={relation.cardinality} />
          <polygon points={geometry.arrow} className="db-direction-arrow" />
          <path d={path} pathLength="100" className="db-edge-signal" />
          <text className="db-edge-number" textAnchor="middle" dominantBaseline="middle" x={geometry.label[0]} y={geometry.label[1]}>
            {String(relation.id).padStart(2, '0')} · {relation.cardinality}
          </text>
        </g>;
      })}
    </g>

    <g className="db-tables">
      {DATABASE_TABLES.map(table => {
        const position = DATABASE_LAYOUT.tables[table.id];
        const connected = activeTables.has(table.id);
        const unrelated = Boolean(active) && !connected;
        const inspect = () => onInspect({ type: 'table', id: table.id });
        return <g key={table.id} id={`db-table-${table.id}`}
          className={`db-table-node${position.core ? ' is-core' : ''}${connected ? ' is-connected' : ''}${unrelated ? ' is-unrelated' : ''}${detail?.type === 'table' && detail.id === table.id ? ' is-selected' : ''}`}
          role="button" tabIndex={0}
          aria-label={`Inspect table ${table.id}. ${table.purpose}`}
          aria-pressed={detail?.type === 'table' && detail.id === table.id}
          data-db-table={table.id}
          onPointerEnter={() => onHover({ type: 'table', id: table.id })}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover({ type: 'table', id: table.id })}
          onBlur={() => onHover(null)}
          onClick={inspect}
          onKeyDown={event => { if (isActivationKey(event)) { event.preventDefault(); inspect(); } }}>
          <title>{`${table.id}: ${table.purpose}`}</title>
          <rect className="db-node-hit" x={position.x - position.w / 2} y={position.y - position.h / 2}
            width={position.w} height={position.h} />
          <path className="db-node-topline" d={`M${position.x - position.w / 2} ${position.y - position.h / 2} H${position.x + position.w / 2}`} />
          <text className="db-node-name" textAnchor="middle" x={position.x} y={position.y - 42}>
            {(table.id === 'FEDUPCPHASE_MASTER' ? ['FEDUPCPHASE_', 'MASTER'] : table.id === 'GROUPINGSUMMARY' ? ['GROUPING', 'SUMMARY'] : [table.id]).map((line,i) => <tspan key={line} x={position.x} dy={i ? 18 : 0}>{line}</tspan>)}
          </text>
          <TableIcon id={table.id} x={position.x} y={position.y + 6} />
          <text className="db-node-category" textAnchor="middle" x={position.x} y={position.y + 49}>{groupLabel[table.group]}</text>
        </g>;
      })}
    </g>
  </svg>;
}

function DetailPanel({ detail, onBack, onInspect, headingRef, reduced }) {
  const table = detail?.type === 'table' ? DATABASE_TABLE_BY_ID[detail.id] : null;
  const relation = detail?.type === 'relationship' ? DATABASE_RELATIONSHIPS.find(item => item.id === detail.id) : null;
  const connected = table ? getRelationshipsForTable(table.id) : [];
  const specialAssignmentContext = table && ['USERTABLE', 'USERROLE', 'USERASSIGN', 'MANAGERASSIGN'].includes(table.id);
  const title = table?.id || (relation ? `Relationship ${String(relation.id).padStart(2, '0')}` : 'Inspection');

  return <motion.aside className="db-detail-panel" aria-labelledby="db-detail-title"
      initial={reduced ? false : { opacity: 0, x: 12, filter: 'blur(3px)' }}
      animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 10, filter: 'blur(2px)' }}
      transition={{ duration: reduced ? 0 : 0.38, ease: [0.16, 0.82, 0.24, 1] }}>
      <button type="button" className="db-console-button db-back-button" onClick={onBack}>← Back to diagram</button>
      <p className="db-detail-code">{table ? `${table.group.toUpperCase()} / TABLE INSPECTION` : `RELATIONSHIP ${String(relation.id).padStart(2, '0')} / ${relation.cardinality}`}</p>
      <h3 ref={headingRef} id="db-detail-title" className={table ? undefined : "db-human-title"} tabIndex={-1}>{title}</h3>

      {table ? <>
        <p className="db-detail-summary">{table.purpose}</p>
        <dl className="db-detail-facts">
          <dt>Operational context</dt><dd>{table.context}</dd>
          <dt>Connected relationships</dt><dd>{connected.length} approved conceptual relationship{connected.length === 1 ? '' : 's'}.</dd>
        </dl>
        <div className="db-detail-links">
          <p className="db-detail-subhead">DIRECT RELATIONSHIPS / {String(connected.length).padStart(2, '0')}</p>
          {connected.map(item => <button type="button" key={item.id} className="db-relation-link" onClick={() => onInspect({ type: 'relationship', id: item.id })}>
            <span>{String(item.id).padStart(2, '0')}</span><strong>{item.parent} <i>{item.cardinality}</i> {item.child}</strong><b>↗</b>
          </button>)}
        </div>
        {specialAssignmentContext && <p className="db-assignment-note"><span>ROLE AND DISTRICT ASSIGNMENTS</span>{DATABASE_ASSIGNMENT_CONTEXT}</p>}
        {table.id === 'MESSAGECENTER' && <p className="db-assignment-note"><span>DUAL COMMUNICATION CONTEXT</span>Both the FEDUPCPHASE_MASTER path and the separate LINEITEMS path are retained. The model also presents District-to-Central Office communication context.</p>}
      </> : <>
        <dl className="db-detail-facts">
          <dt>Parent table</dt><dd>{relation.parent}</dd>
          <dt>Cardinality</dt><dd><strong className="db-cardinality-value">{relation.cardinality}</strong><span>{relation.cardinality === '1:N' ? 'Single parent record to multiple related records.' : 'One parent record to one related record.'}</span></dd>
          <dt>Related table</dt><dd>{relation.child}</dd>
          <dt>Relationship purpose</dt><dd>{relation.description}</dd>
        </dl>
        <p className="db-assignment-note"><span>RELATIONSHIP MODEL</span>The diagram includes relationships enforced in the backend and logical links in Canvas app formulas.</p>
      </>}
      <p className="db-detail-scope">{DATABASE_CONTENT_SCOPE}</p>
    </motion.aside>;
}

function InspectionWindow({ onClose, closing, onExited }) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [zoom, setZoom] = useState(1);
  const closeRef = useRef(null);
  const windowRef = useRef(null);
  const detailHeadingRef = useRef(null);
  const previousDetailRef = useRef(null);
  const scrollRef = useRef(null);
  const active = detail || hovered || selected;

  useLayoutEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => {
    if (detail) detailHeadingRef.current?.focus({ preventScroll: true });
    else if (previousDetailRef.current) {
      const id = focusId(selected || previousDetailRef.current);
      if (id) document.getElementById(id)?.focus({ preventScroll: true });
    }
    previousDetailRef.current = detail;
  }, [detail, selected]);
  useEffect(() => {
    if (!closing) return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    const settle = () => { if (media.matches) frame = window.requestAnimationFrame(onExited); };
    media.addEventListener('change', settle);
    settle();
    return () => { media.removeEventListener('change', settle); if (frame) window.cancelAnimationFrame(frame); };
  }, [closing, onExited]);
  useEffect(() => {
    const escape = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [onClose]);

  const inspect = item => { setSelected(item); setDetail(item); setHovered(null); };
  const back = () => setDetail(null);
  const fit = () => { setZoom(Math.min(1, Math.max(.2, Math.min((scrollRef.current?.clientWidth || 1560) / 1560, (scrollRef.current?.clientHeight || 1160) / 1160)))); scrollRef.current?.scrollTo({left:0,top:0}); };
  const clear = (restoreView = false) => { previousDetailRef.current = null; setSelected(null); setDetail(null); setHovered(null); windowRef.current?.focus({preventScroll:true}); if (restoreView) fit(); };
  const changeZoom = amount => setZoom(current => Math.min(1.8, Math.max(0.2, Math.round((current + amount) * 100) / 100)));

  return createPortal(<div className={`db-inspection-layer${closing ? ' is-closing' : ''}`} data-db-overlay onWheel={event => event.stopPropagation()}>
    <div className="db-atmosphere" aria-hidden="true" />
    <section ref={windowRef} id="database-inspection-window" className="db-inspection-window"
      role="dialog" aria-modal="false" aria-labelledby="db-window-title" aria-describedby="db-window-description"
      tabIndex={-1} data-db-scroll data-no-particle-burst
      onAnimationEnd={event => { if (event.target === windowRef.current && event.animationName === 'db-window-out') onExited(); }}>
      <header className="db-window-header">
        <div>
          <p className="db-console-kicker">UNITY ENGINEERING / 05</p>
          <h2 id="db-window-title">Database <span>/ Relationships</span></h2>
        </div>
        <div className="db-window-tools">
          <span>18 CONCEPTUAL RELATIONSHIPS</span>
          <div className="db-zoom-tools" role="group" aria-label="Diagram zoom controls">
            <button type="button" className="db-console-button db-zoom-button" onClick={() => changeZoom(-0.1)} aria-label="Zoom out" disabled={zoom <= 0.2}>−</button>
            <output aria-live="polite">{Math.round(zoom * 100)}%</output>
            <button type="button" className="db-console-button db-zoom-button" onClick={() => changeZoom(0.1)} aria-label="Zoom in" disabled={zoom >= 1.8}>+</button>
            <button type="button" className="db-console-button db-fit-button" onClick={fit}>Fit to View</button>
            <button type="button" className="db-console-button db-reset-button" onClick={() => clear(true)}>Reset Diagram</button>
          </div>
          <button ref={closeRef} type="button" className="db-console-button db-close-button" onClick={onClose}>Close <i aria-hidden="true">×</i></button>
        </div>
      </header>
      <p id="db-window-description" className="db-window-description">Unity combines backend relationships with Canvas app logic to link projects, workflows and assignments. Single ticks mark one; crow’s feet mark many. Filled arrows point from parent to related records.</p>
      <p className="db-pan-hint">Scroll or pan at a readable scale. Fit to View shows the complete topology; zoom in to inspect labels.</p>

      <div className="db-workspace">
        <div ref={scrollRef} className="db-diagram-scroll" data-db-scroll onClick={event => { if(event.target === event.currentTarget) clear(); }}>
          <DatabaseDiagram active={active} selected={selected} detail={detail} zoom={zoom} onHover={setHovered} onInspect={inspect} onClear={() => clear()} />
        </div>
        <AnimatePresence>
          {detail && <DetailPanel key={`${detail.type}-${detail.id}`} detail={detail} onBack={back} onInspect={inspect} headingRef={detailHeadingRef} reduced={Boolean(reduced)} />}
        </AnimatePresence>
      </div>

      <footer className="db-console-footer">
        <ContextCallout active={active} />
        <div className="db-console-scope">
          <RelationshipIndicators active={active} onHover={setHovered} onInspect={inspect} />
          <small>{DATABASE_CONTENT_SCOPE}</small>
        </div>
      </footer>
    </section>
  </div>, document.body);
}

export default function DatabaseChapter({ intro }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef(null);
  const wasOpenRef = useRef(false);

  useLayoutEffect(() => {
    if (!open && wasOpenRef.current) triggerRef.current?.querySelector('button')?.focus({ preventScroll: true });
    wasOpenRef.current = open;
  }, [open]);

  const finishClose = useCallback(() => { setOpen(false); setClosing(false); }, []);
  const requestClose = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finishClose();
    else setClosing(true);
  }, [finishClose]);

  return <>
    <section ref={triggerRef} className={`chapter-presentation chapter-editorial editorial-${intro.placement}`}
      data-chapter-intro="database" aria-label="Database introduction" inert={open}
      style={open ? { visibility: 'hidden' } : undefined} data-no-particle-burst>
      <EditorialText {...intro}>
        <EditorialCTA onClick={() => setOpen(true)} controls={open ? 'database-inspection-window' : undefined}
          expanded={open} hasPopup="dialog">{intro.cta}</EditorialCTA>
      </EditorialText>
    </section>
    {open && <InspectionWindow onClose={requestClose} closing={closing} onExited={finishClose} />}
  </>;
}
