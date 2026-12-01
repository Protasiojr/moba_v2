// Reproducible item placement makes autonomous match failures replayable.
export function seededRandom(seed:number){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
