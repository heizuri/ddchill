# Bot DDChill

Il compte les membres du serveur et les personnes en ligne.

- **Statut du bot :** « 71 en ligne sur 353 membres », mis à jour toutes les 10 minutes.
- **Commande `/stats` :** donne les chiffres du moment.
- **`historique.csv` :** un relevé toutes les 10 minutes (date, membres, en ligne). S'ouvre dans Excel.

Les bots du serveur sont comptés dans les membres, comme sur Discord. Aucun message ni pseudo n'est lu.

## Le créer (une seule fois)

1. Ouvre https://discord.com/developers/applications et clique sur **New Application**. Nomme-le, par exemple « DDChill Stats ».
2. Va dans **Bot**, clique sur **Reset Token**, puis copie le jeton. Ne coche aucune option « Intent ».
3. Double-clique sur `lancer-bot.cmd` et colle le jeton dans la petite fenêtre (Ctrl+V), puis clique sur **Lancer le bot**.
4. La fenêtre affiche un lien : ouvre-le, choisis ton serveur et valide.

Le bot passe en ligne quelques secondes après.

## À savoir

- **Le jeton est le mot de passe du bot.** Ne l'envoie à personne. Il est gardé chiffré dans `bot/.jeton`, lisible seulement par ton compte Windows.
- **Jeton perdu ou montré par erreur :** refais **Reset Token**, puis lance `lancer-bot.cmd -NouveauJeton`.
- **Il démarre avec Windows**, réduit dans la barre des tâches, grâce à la tâche planifiée « Bot DDChill ». Fermer sa fenêtre l'arrête ; `lancer-bot.cmd` le relance.
- **Ne plus le lancer avec Windows :** ouvre le Planificateur de tâches et supprime « Bot DDChill ».
- **Si tu déplaces le dossier du site**, il faut recréer cette tâche.
