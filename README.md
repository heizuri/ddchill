# DDChill

Site communautaire DDChill.

## Structure

- `index.html` : structure principale de la page
- `css/` : feuilles de styles externes
- `js/` : scripts modulaires
- `assets/` : images, vidéos et ressources locales
- `docs/` : documentation complémentaire
- `tools/serve.ps1` : serveur de développement local
- `vercel.json` : configuration de déploiement

## Développement local

Sous Windows, sans rien installer :

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
```

Ouvrir ensuite http://localhost:3000/. 
Sur `localhost`, les profils et les idées sont
gardés dans le navigateur (« Aperçu local ») pour pouvoir tester les formulaires.
Sur le site en ligne, un message d'indisponibilité s'affiche à la place.

## Scripts principaux

- `js/translations.js` : traductions complémentaires (en, de, ar, ru)
- `js/backend.js` : appels au serveur et détection des pannes
- `js/kog-stats.js`, `css/kog.css` : statistiques au choix, RavenKoG (page intégrée), DDStats (heures de jeu) ou KoG.tw (lien)
- `js/team.js` : affichage de l’équipe et compteurs Discord
- `js/pages.js` : navigation, une catégorie affichée à la fois (liens de `#navlinks`)
- `js/planete.js` : planète de l'accueil (la roue sert de menu)
- `css/fond.css` : couleurs et lueurs du fond
- `js/balancement.js` : mouvement du grappin, partagé par la roue et les tees
- `js/tees.js` : le tee 3D de chaque page, qui s'y promène, se balance au grappin et réagit à la souris
- `js/scene3d.js` : chaîne du grappin et petits objets 3D du fond, three.js chargé depuis jsDelivr
- `tools/blender/build_tees.py` : construit les modèles `assets/models/*.glb`
- `tools/blender/build_armes.py` : construit les armes, `assets/models/armes.glb`, et les images de la roue `assets/tees/`
- `tools/blender/build_decor.py` : construit les objets du fond, `assets/models/decor.glb`
- `tools/blender/render_versions.py` : images des tees et des objets (copiées dans `assets/tees/` pour l'accueil)
- `versions/` : les cinq essais d'accueil, pas nécessaires au site
- `css/animations.css` : animations de l'interface
- `css/theme.css` : police, boutons, formulaires
- `css/planete.css` : planète de l'accueil, en-tête des pages
- `css/invitation.css` : invitation Discord de l'accueil
- `assets/partage.jpg` : image de l'aperçu quand on partage le lien (balises `og:` d'`index.html`)
- `css/partenaires.css` : catégorie Partenaires
- `css/evenements.css`, `js/propositions.js` : page Événements (formulaire et liste d'idées)
- `css/nav.css` : styles du menu principal
- `css/team.css` : styles de l’équipe

## Joueurs inscrits

`api/joueurs.js` garde les profils dans une base Redis (Upstash) reliée au projet Vercel, onglet Storage.
Vercel fournit lui-même les variables `KV_REST_API_URL` et `KV_REST_API_TOKEN`.
Chaque inscription, et chaque changement de pseudo ou de niveau, attend la validation du staff avant d'être affichée.

L'espace staff est à l'adresse `/staff` (`staff.html`, `js/staff.js`, `css/staff.css`, `api/staff.js`) : accepter, refuser, modifier.
Le code d'accès est la variable `STAFF_CODE` du projet Vercel (12 caractères au moins). Le changer déconnecte tout le monde ; il faut republier le site ensuite.
En local, la page s'ouvre sur `/staff.html` mais n'a pas de base.

## Idées envoyées sur Discord

Les idées de la page Événements partent dans un salon Discord, avec quatre images au plus (réduites dans le navigateur).
`api/proposition.js` utilise le webhook du salon, gardé dans la variable `DISCORD_WEBHOOK_URL` du projet Vercel.
En local, rien n'est envoyé : l'idée reste dans le navigateur.

Protection contre le spam : une minute entre deux idées, cinq par jour, jamais deux fois la même en 24 h (dans la base Redis).

## Bot Discord

`bot/` : bot qui compte les membres et les personnes en ligne. Guide : [bot/LISEZMOI.md](bot/LISEZMOI.md). Il n'est pas mis en ligne avec le site.
