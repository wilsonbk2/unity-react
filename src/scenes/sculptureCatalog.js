/** Retained first-pass scene compositions. Established scenes are not catalog entries. */
const sculptureCatalog = {
 database: { shape:'torus', color:'#7ADCEB', accent:'#B6A5F4', bottom:'#112C38', wave:'#55B3CA', opacity:.16, rotationX:58,rotationY:-18,rotationZ:12,scaleX:.92,scaleY:.68,scaleZ:.7,positionZ:-.35 },
 etl: { shape:'helix', color:'#90CDFC', accent:'#EFC795', bottom:'#15243D', wave:'#63AAEF', opacity:.24, rotationX:12,rotationY:15,rotationZ:-72,scaleX:.9,scaleY:1.65,scaleZ:.9,positionZ:-.22 },
 application: { shape:'fold', color:'#A8DCD9', accent:'#ECD1AA', bottom:'#17322F', wave:'#72A9A5', opacity:.15, rotationX:62,rotationY:4,rotationZ:-5,scaleX:1.08,scaleY:.48,scaleZ:.85,positionY:-.55,positionZ:-.25 },
 evolution: { shape:'fold', color:'#87DBD4', accent:'#9AB8FB', bottom:'#123637', wave:'#72C7D2', opacity:.27, rotationX:28,rotationY:-12,rotationZ:14,scaleX:1.85,scaleY:.85,scaleZ:.8,positionZ:-.24 },
};

// Compatibility alias; no geometry or palette changes in D1.1.
export const SCULPTURES = Object.freeze({ ...sculptureCatalog, ecosystem: sculptureCatalog.evolution });
