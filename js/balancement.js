// Balancement au grappin, partagé par la roue de l'accueil (planete.js) et les tees des pages (tees.js).
// Chaque appel tire une durée, une ampleur et un sens différents, pour ne jamais voir deux fois le même.
// Départ et arrivée se fondent dans la position de repos : aucun à-coup.
// (x, y) : le tee au repos ; plafond : où la chaîne s'accroche ; max : écart horizontal maximal, en pixels.
window.balancement=(x,y,plafond,max)=>{
  const entre=(a,b)=>a+Math.random()*(b-a),doux=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
  const LANCER=.6,LACHER=.5,sens=Math.random()<.5?-1:1;
  const periode=entre(3,3.8),duree=LANCER+periode*entre(2,3.1)+1.6,haut=y-plafond;
  const ax=x+sens*entre(-.15,.35)*max,longueur=haut*entre(.68,.8),ample=Math.min(.42,max*entre(.6,1)/longueur);
  return {
    duree:duree+LACHER,
    etat(t){
      const s=Math.max(0,t-LANCER),fondu=doux(s/1.7)*doux((duree-t)/1.9);
      const a=sens*ample*Math.exp(-s*.07)*Math.sin(s/periode*Math.PI*2);
      const px=x+(ax+Math.sin(a)*longueur-x)*fondu,py=y+(plafond+Math.cos(a)*longueur-y)*fondu;
      return {
        x:px,y:py,ax,ay:plafond,fondu,
        angle:Math.atan2(px-ax,py-plafond),          // inclinaison de la chaîne
        longueur:Math.hypot(px-ax,py-plafond),
        sortie:t<LANCER?doux(t/LANCER):1-doux((t-duree)/LACHER) // part de chaîne visible, depuis le tee
      };
    }
  };
};
