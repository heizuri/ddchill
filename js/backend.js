// Appels au serveur DDChill, avec une distinction nette entre « serveur en panne »
// (error.unavailable = true) et « demande refusée » (error.message = code du serveur).
window.ddchillBackend=(()=>{
const isLocal=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function unavailable(){const e=Error('unavailable');e.unavailable=true;return e;}
async function call(url,method='GET',data,delai=15000){
  let r,result;
  try{
    r=await fetch(url,{method,headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(delai),...(data?{body:JSON.stringify(data)}:{})});
    result=await r.json();
  }catch{throw unavailable();}
  if([502,503,504].includes(r.status))throw unavailable();
  if(!r.ok)throw Error(result?.error||'refused');
  return result;
}
return {isLocal,call};
})();
