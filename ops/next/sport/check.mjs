import {validateSports} from '../../sports-ranks.mjs';

// Reuse only the pure validation routine from the existing sports rules.
// No database/network paths or user profile fields enter a league record.
export function verifySport(game,mode,proof,score){
  try{
    if(!Array.isArray(proof)||proof.length!==10)return false;
    if(game==='bowling'&&mode==='standard'){
      return validateSports({board:'bowling-standard-v1',mode:'ranked',
        weight:13,oil:'house',assist:false,bumpers:false,frames:proof,score}).score===score;
    }
    if(game==='homerun-impact'&&['normal','hard'].includes(mode)){
      const types=['normal','silver','gold','diamond'];
      const rank=mode==='hard'?'E':'S';
      if(!proof.every(s=>Array.isArray(s)&&s.length===3&&Number.isInteger(s[0])&&types[s[0]]))return false;
      const shots=proof.map(([n,distance,bases])=>({rarity:types[n],distance,bases}));
      const hrs=shots.filter(s=>s.bases===4).length;
      const maxDistance=Math.max(0,...shots.filter(s=>s.bases>0).map(s=>s.distance));
      return validateSports({board:'impact-'+mode+'-v1',mode,meet:rank,power:rank,shots,score,hrs,maxDistance}).score===score;
    }
  }catch{}
  return false;
}
