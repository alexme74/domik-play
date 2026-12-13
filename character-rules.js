// Shared by the editor, saved games, the 3D rig and the multiplayer relay.
export const MIN_AGE=14, MAX_AGE=80;
export const ageInRange=value=>Number.isFinite(value)?Math.min(MAX_AGE,Math.max(MIN_AGE,Math.round(value))):25;
const womensHair=new Set(['bob','long','ponytail','bun','braid','waves']);
const womensOutfits=new Set(['sun-daisy','garden-dress','berry-dress','party-dress','iris-dress','cherry-dress']);
export const fitHair=(hair,sex)=>sex!=='female'&&womensHair.has(hair)?'swept':hair;
export const fitOutfit=(id,sex)=>sex!=='female'&&womensOutfits.has(id)?'forest-explorer':id;
