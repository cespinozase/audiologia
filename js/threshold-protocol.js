export function createThresholdTracker(startLevel = 70) {
  return { level: Math.max(10, Math.min(90, Number(startLevel) || 70)), phase:"familiarization", candidateLevels:[], ascendingSeries:0, trials:0, finished:false, result:null };
}
export function answerThresholdTrial(state, heard) {
  if (!state || state.finished) throw new Error("La secuencia de umbral ya terminó.");
  const n={...state,candidateLevels:[...state.candidateLevels],trials:state.trials+1};
  const done=(status,level=null)=>{n.finished=true;n.result={status,level,candidateLevels:[...n.candidateLevels],ascendingSeries:n.ascendingSeries};return n;};
  if(n.trials>40)return done("inconclusive");
  if(n.phase==="familiarization"){
    if(heard){n.phase="descending";n.level=Math.max(0,n.level-10);}
    else {
      if(n.level>=100)return done("no_response_at_max_output");
      n.level=Math.min(100,n.level+10);
    }
    return n;
  }
  if(n.phase==="descending"){
    if(heard){n.level=Math.max(0,n.level-10);/* En el piso digital no se avanza por una respuesta afirmativa: se exige detectar el silencio y luego recuperar el tono. */}
    else {
      if(n.level>=100)return done("no_response_at_max_output");
      n.phase="ascending";
      n.level=Math.min(100,n.level+5);
    }
    return n;
  }
  if(!heard){
    if(n.level>=100)return done("no_response_at_max_output");
    n.level=Math.min(100,n.level+5);
    return n;
  }
  if(n.level===0){return n;} // El nivel 0 es silencio digital: no puede contarse como umbral audible.
  n.ascendingSeries++;n.candidateLevels.push(n.level);
  if(n.candidateLevels.filter(v=>v===n.level).length>=2)return done("threshold_found",n.level);
  if(n.ascendingSeries>=4)return done("variable_responses");
  n.level=Math.max(0,n.level-10);
  return n;
}