(()=>{
// Équipe : remplace la liste simple des fondateurs par des groupes traduits.
const grid=document.querySelector('#fondateurs .founders');
if(grid){
  // Titres dans l'ordre fr, en, de, ar, ru.
  const roles=[
    {titles:['Fondateurs','Founders','Gründer','المؤسسون','Основатели'],names:['Shengai','Heizuri']},
    {titles:['Co-fondateurs','Co-founders','Mitgründer','المؤسسون المشاركون','Сооснователи'],names:['Noval','Rayden']}
  ];
  const box=document.createElement('div');box.className='ddchill-team-groups';
  const headings=roles.map(role=>{
    const group=document.createElement('div'),title=document.createElement('h3'),row=document.createElement('div');
    for(const name of role.names){const chip=document.createElement('span');chip.textContent=name;row.append(chip);}
    group.append(title,row);box.append(group);return title;
  });
  grid.replaceWith(box);
  const translate=()=>{const k=({fr:0,en:1,de:2,ar:3,ru:4})[document.documentElement.lang]??0;headings.forEach((h,i)=>h.textContent=roles[i].titles[k]);};
  translate();
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}

// Chiffres du serveur sur la carte d'invitation, lus sur l'invitation publique toutes les 60 secondes. Sans réponse, ils sont cachés.
const bar=document.getElementById('heroDiscordCounts');
if(bar){
  bar.innerHTML='<span class="en-ligne"><b translate="no"></b><small>en ligne</small></span><span><b translate="no"></b><small>membres</small></span><span><b translate="no"></b><small>boosts</small></span>';
  collectTexts(bar);
  let invite=null;
  const show=()=>{
    const values=[invite?.approximate_presence_count,invite?.approximate_member_count,invite?.guild?.premium_subscription_count];
    bar.hidden=!Number.isInteger(values[0])||!Number.isInteger(values[1]);
    bar.querySelectorAll('b').forEach((b,i)=>{b.textContent=values[i]?.toLocaleString(siteLanguage)??'';b.parentElement.hidden=!values[i];});
  };
  const refresh=async()=>{try{const r=await fetch('https://discord.com/api/v10/invites/gegrQYrmt7?with_counts=true',{cache:'no-store'});if(!r.ok)throw Error();invite=await r.json();}catch{invite=null;}show();};
  document.getElementById('siteLanguage').addEventListener('change',show);
  refresh();setInterval(refresh,60000);
}
document.getElementById('copierInvitation').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText('https://discord.gg/gegrQYrmt7');toast(tr('Lien copié. Envoie-le à un ami !'));}
  catch{toast('discord.gg/gegrQYrmt7');}
});
})();