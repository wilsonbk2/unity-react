import './SceneLineStudy.css';

// Conceptual studies: traces, outlines and junctions support the copy without
// adding product claims. Coordinates share a quiet, wide XMB-like signal plane.
const studies = {
  'separate-systems': {
    outlines: 'M54 27h49v37H54z M155 47h50v40h-50z M253 23h49v37h-49z M63 37h31m-31 7h24m77 15h32m-32 8h23m75-34h32m-32 8h24',
    threads: 'M19 71C39 71 40 47 54 47 M103 47C116 47 121 62 133 62 M155 68c-9 0-12 6-19 6 M205 68c15 0 19-15 32-15 M253 44c-8 0-11 4-17 4 M302 43c17 0 22-13 38-13',
    signal: 'M19 71C39 71 40 47 54 47H103C116 47 121 62 133 62 M155 68H205C220 68 224 53 237 53 M253 44H302C319 44 324 30 340 30',
    nodes: [[54,47],[103,47],[155,68],[205,68],[253,44],[302,44]],
  },
  'manual-steps': {
    outlines: 'M74 65h22v22H74z M126 52h22v22h-22z M177 40h22v22h-22z M228 28h22v22h-22z M80 76l4 4 7-8m41-9 4 4 7-8m40-8 4 4 7-8m40-8 4 4 7-8',
    threads: 'M27 89h30l17-13h22l30-13h22l29-12h22l29-12h22l27-12h54 M270 53c40 0 46 45-17 45H112',
    signal: 'M27 89h30l17-13h22l30-13h22l29-12h22l29-12h22l27-12h54',
    nodes: [[56,89],[112,98],[277,27],[331,27]],
  },
  'file-handoffs': {
    outlines: 'M40 38h37l10 10v34H40z M77 38v11h10 M49 58h28m-28 8h21 M152 37h55v34h-55z M152 38l27.5 19L207 38 M276 35h37l10 10v34h-47z M313 35v11h10 M285 55h28m-28 8h21',
    threads: 'M87 60c18 0 23-13 43-13h22 M207 58h11c23 0 34 8 58 8',
    signal: 'M87 60c18 0 23-13 43-13h22L179.5 57 207 38 M207 58h11c23 0 34 8 58 8',
    nodes: [[87,60],[152,47],[207,58],[276,66]],
  },
  'out-of-sync': {
    outlines: 'M53 26h59v58H53z M65 35h59v58H65z M76 44h59v58H76z M87 56h36m-36 9h28m-28 9h32m-32 9h22 M276 25h37v50h-37z M283 36h23m-23 8h19m-19 8h22',
    threads: 'M135 57H160C182 57 184 39 210 39h66 M135 73h35c20 0 18 15 45 15h46 M135 88h27c23 0 27 16 44 16',
    signal: 'M135 57H160C182 57 184 39 210 39h66 M135 73h35c20 0 18 15 45 15h46',
    nodes: [[160,57],[210,39],[261,88],[206,104]],
  },
  maintenance: {
    outlines: 'M80 27h61v65H80z M219 27h61v65h-61z M97 61h27v18H97z M103 61v-8a8 8 0 0 1 16 0v8 M236 61h27v18h-27z M242 61v-8a8 8 0 0 1 16 0v8 M110 68v4m139-4v4 M168 44l24 33m0-33-24 33',
    threads: 'M25 60h55m61 0h20m38 0h20m61 0h55 M63 44v32M297 44v32',
    signal: 'M25 60h55 M141 60h20 M199 60h20 M280 60h55',
    nodes: [[63,60],[80,60],[161,60],[199,60],[280,60],[297,60]],
  },
  connectivity: {
    outlines: 'M151 31v59m9-59v59 M194 31v59m9-59v59 M173 53l8 14m0-14-8 14',
    threads: 'M22 59h35l10-17 15 30 12-13h57 M203 59h38m7 0h18m7 0h18m7 0h18m7 0h13 M135 42h16m52 34h15',
    signal: 'M22 59h35l10-17 15 30 12-13h57 M203 59h38',
    nodes: [[22,59],[151,59],[203,59],[241,59],[336,59]],
  },
  'shared-visibility': {
    outlines: 'M179 28 225 50v26l-46 22-46-22V50z M133 50l46 22 46-22m-46 22v26 M159 53l20-10 20 10-20 10z',
    threads: 'M26 32h25c30 0 48 23 82 23 M27 59h106 M26 86h25c30 0 47-20 82-20 M225 62h28c26 0 43-16 64-16h18 M225 70h28c26 0 43 16 64 16h18',
    signal: 'M26 32h25c30 0 48 23 82 23 M27 59h106 M26 86h25c30 0 47-20 82-20 M225 62h28c26 0 43-16 64-16h18',
    nodes: [[26,32],[27,59],[26,86],[133,59],[225,62],[335,46],[335,86]],
  },
  centralized: {
    outlines: 'M180 35l39 22v22l-39 22-39-22V57z M141 57l39 22 39-22m-39 22v22 M158 57l22-12 22 12-22 13z M45 23h34v16H45z M23 59h33v16H23z M53 92h34v16H53z M280 23h34v16h-34z M304 59h33v16h-33z M273 92h34v16h-34z',
    threads: 'M79 31h27l35 26 M56 67h85 M87 100h25l29-21 M219 57l34-26h27 M219 67h85 M219 79l29 21h25 M180 35V14',
    signal: 'M180 35V14 M141 57l-35-26H79 M141 67H56 M141 79l-29 21H87 M219 57l34-26h27 M219 67h85 M219 79l29 21h25',
    nodes: [[180,14],[79,31],[56,67],[87,100],[280,31],[304,67],[273,100]],
  },
  data: {
    outlines: 'M174 51l66-28 75 29-67 28z M174 62l74 29 67-28m-141 10 74 29 67-28 M196 41l74 30m-51-40 74 30m-46-35-66 28m88-19-67 29m89-21-67 29',
    threads: 'M24 23h21c31 0 52 32 91 32h37 M24 43h21c31 0 52 18 91 18h37 M24 64h149 M24 86h21c31 0 52-15 91-15h37 M24 104h21c31 0 52-26 91-26h37',
    signal: 'M24 23h21c31 0 52 32 91 32h37l75 25 67-28 M24 86h21c31 0 52-15 91-15h37l75 20 67-28',
    nodes: [[24,23],[24,43],[24,64],[24,86],[24,104],[173,55],[248,80],[315,52]],
  },
  interface: {
    outlines: 'M119 18h155v86H119z m0 17h155 M127 26h4m5 0h4m5 0h4 M130 46h31v46h-31z M170 46h92v19h-92z M170 73h41v19h-41z M220 73h42v19h-42z M30 30h50v19H30z M47 73h46v19H47z M298 52h31v18h-31z',
    threads: 'M80 39c22 0 18 15 39 15 M93 83h26 M274 61h24 M108 18v86m177-86v86',
    signal: 'M30 39h50c22 0 18 15 39 15h42m9 0h92 M47 83h46l26 0h42m9 0h41m9 0h42m12-22h55',
    nodes: [[80,39],[93,83],[119,54],[274,61],[298,61]],
  },
  workflow: {
    outlines: 'M34 49h42v27H34z M112 27h42v27h-42z M192 62h42v27h-42z M278 38h42v27h-42z M45 62h20m58-21h20m60 35h20m66-25h20',
    threads: 'M76 62h13c12 0 10-21 23-21 M154 41h14c14 0 9 35 24 35 M234 76h19c13 0 12-25 25-25 M55 76v21h244V65',
    signal: 'M45 62h44c12 0 10-21 23-21h56c14 0 9 35 24 35h61c13 0 12-25 25-25h31',
    nodes: [[76,62],[112,41],[154,41],[192,76],[234,76],[278,51]],
  },
  analytics: {
    outlines: 'M135 37l34 18v24l-34 18-34-18V55z M101 55l34 18 34-18m-34 18v24 M225 26h99v60h-99z M235 73h79m-68 0V62h9v11m11 0V54h9v19m10 0V44h9v29m10 0V38h9v35',
    threads: 'M23 47h36l18 14h24 M23 67h78 M23 88h36l18-13h24 M169 67h24l15-12h17 M324 56h15v47H169 M178 98l-9 5 9 5',
    signal: 'M23 67h78l34 6 34-6h24l15-12h17 M324 56h15v47H169',
    nodes: [[23,47],[23,67],[23,88],[101,67],[169,67],[225,55],[324,56],[169,103]],
  },
};

const wake = [-2, -1, 0, 1, 2];
export default function SceneLineStudy({ study, className = '' }) {
  const diagram = studies[study];
  if (!diagram) return null;
  return <svg className={`scene-line-study ${className}`} data-line-study={study}
    viewBox="0 0 360 120" aria-hidden="true" focusable="false">
    <g className="scene-line-study__wake">
      {wake.map(i => <path key={i} d="M13 83C76 112 103 93 144 86S209 71 247 84 310 113 347 96"
        transform={`translate(0 ${i * 3})`} opacity={i === 0 ? .32 : .13}/>)}
    </g>
    <path className="scene-line-study__threads" d={diagram.threads}/>
    <path className="scene-line-study__outline" d={diagram.outlines}/>
    <path className="scene-line-study__signal" pathLength="100" d={diagram.signal}/>
    <g className="scene-line-study__nodes">
      {diagram.nodes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.1 : 1.45}/>)}
    </g>
  </svg>;
}
