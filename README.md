# Minuit Club

Cinq jeux multijoueurs en français, dans des salons privés de 2 à 12 personnes. Les invités ouvrent un lien dans leur navigateur. Ils choisissent un pseudo et un fantôme, sans installer d’application ni créer de compte.

| Jeu | Joueurs | Principe |
| --- | --- | --- |
| Hôtel Mystère | 3 à 12 | Déduction sociale en 3D. Survivez à la nuit dans les neuf pièces de l’hôtel. |
| Foot Fantôme | 2 à 12 | Deux équipes, trois tailles de terrain, passes et tirs en temps réel. |
| Golf Lunaire | 2 à 12 | Trois trous simultanés, rebonds et collisions entre balles au choix de l’hôte. |
| Petit Bac | 2 à 12 | Huit catégories, réponses privées et correction collective. |
| Croquis Magique | 2 à 12 | Chacun dessine à son tour. Les autres devinent le mot. |

## Lancer sur cet ordinateur

Installer [Node.js](https://nodejs.org/) si nécessaire. La version retenue pour le déploiement est **24.24.0**. Le serveur exécute directement les fichiers TypeScript grâce au support natif de Node. Utiliser Node 22.18 ou supérieur, de préférence la version indiquée dans `.node-version`.

Dans PowerShell, depuis le dossier du projet, exécuter les commandes suivantes. La première réinstalle les dépendances à partir du fichier de verrouillage. Elle est utile sur un nouveau poste ou après une modification des dépendances.

```powershell
npm.cmd ci
npm.cmd run dev
```

Ouvrir [http://localhost:5173/](http://localhost:5173/). Laisser le terminal ouvert. Arrêter avec **Ctrl+C**. Sur macOS et Linux, remplacer `npm.cmd` par `npm`.

- Le port **5173** sert l’interface Vite. Les connexions Socket.IO passent par un proxy vers le port **3001**. Le navigateur recharge les modifications de l’interface. Après modification du serveur, relancer la commande.
- Pour jouer sur le même Wi-Fi, ouvrir sur chaque appareil l’adresse réseau affichée par Vite, si le pare-feu local autorise ce réseau. Créer le lien depuis cette adresse. Un lien avec `localhost` désigne toujours la machine de celui qui l’ouvre.
- Pour un essai à plusieurs sur le même ordinateur, ouvrir plusieurs profils de navigateur et choisir des pseudos distincts. Trois participants sont nécessaires pour Hôtel Mystère.
- En local, aucun fichier `.env` n’est nécessaire. Les deux variables d’adresse peuvent rester vides. En cas de besoin, copier `.env.example` vers `.env` et relancer.
- Pour essayer la version compilée, arrêter le serveur de développement puis exécuter les deux commandes suivantes et ouvrir [http://localhost:3001/](http://localhost:3001/).

```powershell
npm.cmd run build
npm.cmd start
```

## Organiser une soirée

1. Choisir un pseudo, une couleur et un accessoire. Utiliser **Les jeux** ou les flèches sur l’affiche pour choisir un jeu. Cliquer sur **Créer un salon**.
2. Partager le lien ou le code à six caractères. Un lien préremplit le code. L’invité saisit son pseudo et clique sur **Rejoindre**.
3. L’hôte peut changer le jeu, ses paramètres, exclure un participant ou lui passer la couronne. Un changement de jeu ou de paramètres demande aux invités de confirmer de nouveau leur disponibilité.
4. Les invités cliquent sur **Je suis prêt**. Quand le nombre minimal est atteint et que tout le monde est connecté, l’hôte lance la partie.
5. Les résultats s’affichent 14 secondes. L’hôte peut revenir immédiatement au salon. Dans Hôtel Mystère, une nouvelle manche programmée démarre automatiquement si les joueurs sont encore assez nombreux et connectés.
6. **Classement** affiche la position, les parties, les victoires et les points. L’hôte peut le remettre à zéro depuis le salon.

Le code est privé par convention. Toute personne qui le connaît peut entrer pendant l’attente. Une exclusion retire la session actuelle sans interdire définitivement une nouvelle inscription. Les nouvelles entrées sont bloquées pendant les parties. Une actualisation du même onglet ou une reconnexion rapide reprend la session à l’aide d’un jeton privé, jamais inclus dans le lien.

Le rôle d’hôte passe dès la déconnexion à un autre participant connecté. Une place reste réservée 15 secondes après la détection de la coupure. Pendant ce délai, un personnage de l’hôtel demeure présent et vulnérable. Une fois le délai passé, son départ est définitif. Quitter volontairement est immédiat et supprime le score individuel du salon. La fermeture du salon ou le redémarrage du serveur efface les données en mémoire.

## Jouer

### Hôtel Mystère

Un ordinateur, un clavier, une souris et un navigateur compatible WebGL 2 sont nécessaires. La manche dure 3 à 6 minutes, avec 1 à 5 manches par série. Elle commence après une présentation privée du rôle. L’hôte règle aussi la vitesse et la présence des cristaux.

- **Meurtrier**. Éliminer les témoins à courte portée avec l’orbe avant la fin du temps. L’orbe peut rester caché. À partir de 7 joueurs, l’hôte peut choisir deux meurtriers, qui ne peuvent pas s’éliminer entre eux.
- **Détective**. Neutraliser le ou les meurtriers à distance avec le sceptre. Toucher un innocent retourne le sort contre soi. Le sceptre tombe à terre à l’élimination de son porteur.
- **Innocent**. Surveiller les autres et survivre. Ramasser un sceptre abandonné ou collecter trois cristaux pour en obtenir un. Les innocents et le détective gagnent si tous les meurtriers disparaissent ou si au moins un témoin survit jusqu’à l’aube.

| Commande | Action |
| --- | --- |
| ZQSD ou WASD | Marcher |
| Maj, Espace, C | Courir, sauter, s’accroupir |
| Clic dans la vue, souris | Capturer le pointeur et regarder autour de soi |
| Échap | Libérer la souris pour les règles et les réglages |
| Glisser avec le bouton droit | Tourner la vue si la capture est indisponible |
| M | Afficher ou masquer le plan |
| E | Ramasser l’objet accessible le plus proche |
| F, clic gauche | Sortir ou cacher l’objet, puis l’utiliser quand il est visible |
| Espace en spectateur | Changer de joueur observé |

Une victoire rapporte 30 points, la survie 5, un cristal 2, un témoin éliminé 5 et un meurtrier neutralisé 12. Les joueurs éliminés ne peuvent plus agir.

### Foot Fantôme

Choisir Menthe ou Framboise avant le départ. L’hôte peut répartir les équipes au hasard. Les compositions impaires et inégales sont possibles si les deux équipes comptent au moins une personne. Choisir la taille du terrain et une durée de 3 à 6 minutes.

Se déplacer avec les flèches, ZQSD ou WASD. Pousser le ballon au contact. À portée, utiliser **Espace** pour tirer dans le sens du mouvement, **clic gauche** pour viser ou **E** pour passer au partenaire le plus proche. Après chaque but, la remise en jeu est automatique. Une équipe vide perd par forfait. Victoire +30, nul +15, défaite +5 et chaque but +3.

### Golf Lunaire

La balle cerclée de blanc est la vôtre. Quand elle est à l’arrêt, appuyer sur le terrain et glisser **vers la cible**. La longueur du geste règle la puissance. Relâcher pour tirer. Une balle trop rapide peut dépasser le trou. Les joueurs jouent en parallèle avec ou sans contacts physiques entre les balles.

Trois parcours, 90 secondes par trou et une limite de 5, 8 ou 12 coups. Un trou manqué vaut la limite plus un. Le total le plus bas gagne 30 points, les autres en reçoivent 5.

### Petit Bac

Choisir 1 à 5 manches et 60, 90 ou 120 secondes de rédaction. Chaque joueur peut terminer avant le temps imparti. Les autres ne voient ses réponses qu’à la correction. La coche valide, la croix conteste, un second clic retire le vote. Personne ne vote pour soi. Une majorité de votes négatifs parmi les suffrages exprimés invalide la réponse. En cas d’égalité ou d’abstention, la réponse est conservée si son initiale convient.

Un mot unique vaut 10 points, un doublon 5, une réponse absente, contestée avec succès ou commençant par une mauvaise lettre vaut 0. Le classement intermédiaire s’affiche après chaque vote. Les points des manches s’ajoutent au classement du salon en fin de partie.

### Croquis Magique

Chaque joueur dessine une fois par manche. L’artiste choisit parmi trois mots en 10 secondes. Sans choix, le serveur prend le premier. Utiliser les couleurs, les quatre épaisseurs, la gomme blanche, **Annuler** ou **Effacer**. Les autres saisissent leurs propositions et les valident avec Entrée. Les indices dévoilent progressivement deux lettres. Le mot est révélé à tous à la fin du tour.

Une réponse correcte rapporte de 11 à 20 points selon la rapidité. L’artiste reçoit 5 points par personne ayant trouvé. Le cumul de la partie rejoint le classement commun.

## Publier gratuitement avec GitHub Pages et Render

Le dépôt inclut [le workflow Pages](.github/workflows/pages.yml) et [le plan de déploiement Render](render.yaml). Aucun compte de joueur, hébergement local permanent ou service de base de données n’est requis. La publication demande un compte GitHub et un compte Render. Le code source d’un dépôt public est visible de tous. Ne jamais déposer de secrets dans le projet ou dans une variable `VITE_*`.

### 1. Envoyer le projet sur GitHub

Créer un dépôt **public vide** nommé `PartyGames` sur [GitHub](https://github.com/new), sans README, licence ni fichier gitignore générés par GitHub. GitHub Pages est disponible pour les dépôts publics avec l’offre gratuite. Le projet livré contient déjà ses commits sur la branche `main`.

Dans PowerShell, à la racine du dossier, remplacer `VOTRE_COMPTE` par l’identifiant GitHub.

```powershell
git remote add origin https://github.com/VOTRE_COMPTE/PartyGames.git
git push -u origin main
```

Si le dépôt distant est déjà configuré, vérifier `git remote -v` et utiliser seulement la deuxième commande si l’adresse est correcte. Se connecter à GitHub à la demande. Dans le dépôt, ouvrir **Settings → Pages → Build and deployment → Source** et choisir **GitHub Actions**. La première exécution vérifie les tests et la compilation. La publication est ignorée tant que la variable du serveur est absente.

### 2. Créer le serveur Render

1. Ouvrir le [tableau de bord Render](https://dashboard.render.com/). Sélectionner **New → Blueprint**, connecter GitHub et choisir le dépôt `PartyGames`, branche `main`. Le fichier `render.yaml` est à la racine.
2. Donner un nom au déploiement. Renseigner `CLIENT_ORIGIN` avec **`https://VOTRE_COMPTE.github.io`**, en minuscules, sans barre finale et sans `/PartyGames`. Pour un domaine personnalisé, utiliser son origine exacte.
3. Vérifier le plan **Free** et le seul service Node. Ne choisir aucune option payante. Appliquer le plan. Si le nom est indisponible, choisir un nom unique.
4. Une fois le service actif, copier son adresse HTTPS réelle, par exemple `https://minuit-club-xxxx.onrender.com`. Ouvrir cette adresse suivie de `/health`. La réponse attendue est `ok`. Sur Render seul, la racine peut répondre 404 car les fichiers du navigateur sont publiés par Pages.

Pour une création manuelle, choisir **New → Web Service**, sélectionner le dépôt, le runtime **Node**, la région Francfort et l’instance **Free**. Saisir `npm ci --omit=dev` comme commande de construction et `npm start` comme commande de lancement. Définir `NODE_ENV=production`, `CLIENT_ORIGIN` comme ci-dessus et le contrôle de santé `/health`. Garder le port fourni par Render. Le fichier `.node-version` fixe la version de Node.

### 3. Publier l’interface

1. Dans GitHub, ouvrir **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Nommer la variable **`VITE_SERVER_URL`**. Coller l’adresse HTTPS de Render, sans barre finale, sans chemin et sans `/health`. C’est une variable publique de compilation.
3. Ouvrir **Actions → Publier Minuit Club → Run workflow**, sélectionner `main` et lancer. Attendre la réussite de `build` puis de `deploy`.
4. Ouvrir **`https://VOTRE_COMPTE.github.io/PartyGames/`**, vérifier « En ligne », créer un salon, puis ouvrir le lien copié sur un second appareil. Les prochains envois sur `main` redéploient le projet. Si l’adresse du serveur change, mettre à jour la variable et relancer le workflow.

Le navigateur utilise une adresse HTTPS et Socket.IO négocie une connexion WebSocket sécurisée WSS, avec repli HTTP sécurisé si besoin. La base relative de Vite et les liens construits à partir de la page actuelle conservent le chemin du dépôt. Le serveur accepte plusieurs origines exactes séparées par une virgule. CORS limite les origines de navigateur et ne tient pas lieu d’authentification.

### Limites de l’offre gratuite et diagnostic

- Une fois les deux services publiés, le PC personnel peut être éteint. Selon [les limites de Render Free](https://render.com/docs/free), une instance sans trafic entrant pendant 15 minutes peut être mise en veille. Le réveil peut prendre environ une minute. Laisser la page ouverte pendant les nouvelles tentatives de connexion. Surveiller le quota gratuit du compte.
- Si la page reste sur « Connexion » ou « Réveil du serveur », vérifier `/health`, les journaux Render, la casse et les barres finales des deux adresses. L’origine ne contient jamais le chemin du dépôt. La variable Pages nécessite une nouvelle compilation.
- Utiliser une seule instance Node. Les sessions, chronomètres et classements ne sont pas persistants. Un redéploiement interrompt les parties. Programmer les mises à jour hors des soirées.
- Les appareils mobiles peuvent accéder au salon. Pour l’hôtel et le football, privilégier un ordinateur. En cas de ralentissements 3D, choisir **Paramètres → Graphismes → Économiques**. Activer WebGL 2 dans un navigateur compatible.
- Aucun chat vocal intégré. Pour une partie à distance, vous pouvez utiliser votre appel de groupe habituel.
- Les informations personnelles du navigateur se limitent au profil et aux réglages locaux, ainsi qu’au jeton de reprise dans le stockage de l’onglet. Les hébergeurs ont leurs propres journaux techniques.

Références de déploiement utiles dans les documentations [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [Render WebSockets](https://render.com/docs/websocket), [Render Blueprints](https://render.com/docs/blueprint-spec) et [Render Node.js](https://render.com/docs/node-version).

## Tests reproductibles

Lancer les tests depuis le dossier racine avec les dépendances de développement installées. Laisser les adresses de `.env` vides pour les scénarios locaux. Le scénario navigateur sert le dernier dossier `dist`. Les scripts ouvrent des serveurs temporaires sur la boucle locale.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run test:pages
npm.cmd run test:browser
npm.cmd run test:soak
```

Playwright utilise Chrome installé sous Windows quand il est trouvé. Sinon, installer son navigateur de test avec `npx.cmd playwright install chromium`. On peut préciser `$env:BROWSER_CHANNEL="chrome"` pour une installation système de Chrome.

| Commande | Vérification |
| --- | --- |
| `npm run build` | Contrôle TypeScript strict puis production Vite avec chemins relatifs |
| `npm test` | Clients Socket.IO indépendants, droits, erreurs, rôles, mouvements, carte, scores, départs, vérifications propres à chaque jeu |
| `npm run test:pages` | Compilation séparée, hébergement sous `/PartyGames/`, appels entre deux origines, ressources, 6 largeurs, plein écran et reprise après coupure |
| `npm run test:browser` | Trois contextes Chrome, lien et code, reconnexion, hôtel, spectateur, résultats, puis quatre jeux à deux dans le même salon. Captures dans `test-results/` |
| `npm run test:soak` | Douze clients réseau en mouvement pendant une manche réelle de trois minutes, puis retour automatique au salon. Compter environ 201 secondes |

Les scénarios courts fixent certaines positions côté serveur et accélèrent ponctuellement les fins de manche ou de trou pour vérifier des situations reproductibles. Les interactions de jeu passent par le réseau. Le test de durée conserve le temps réel. Ces essais locaux ne remplacent pas une validation depuis plusieurs fournisseurs d’accès ou un test de charge en production.

## Organisation et droits

- `server/network.ts` initialise le serveur HTTP, Socket.IO et le pas de simulation fixe. Les commandes sont limitées en fréquence et en taille.
- `server/room.ts` conserve les sessions, l’hôte, les transitions, les règles de l’hôtel et le classement. Les scores et les rôles sont attribués sur le serveur. Les entrées de mouvement sont simulées à 30 pas par seconde. L’hôtel diffuse 15 mises à jour compactes par seconde en régime normal.
- `shared/hotel.ts` décrit la géométrie, les collisions et la visibilité utilisées côté serveur et côté navigateur. `shared/transport.ts` encode les mouvements. La prédiction locale est corrigée à réception et les avatars distants sont interpolés.
- `src/main.ts` gère les sessions, les salons et les écrans. `src/game.ts`, `src/scenery.ts` et `src/models.ts` chargent Three.js à la demande. Les autres jeux sont dans leurs modules homonymes sous `src/`, `server/` et `shared/`.
- Pour ajouter une activité, compléter `shared/types.ts`, implémenter `Activity` dans `server/activity.ts`, choisir sa classe dans `Room`, ajouter sa vue, ses règles et ses tests. Les données privées doivent être filtrées dans la projection envoyée à chaque participant.
- Les cinq affiches ont été générées pour ce projet avec ImageGen. Les fantômes, accessoires, décors et textures de jeu sont dessinés par le code. Les sons sont synthétisés avec Web Audio. Aucune ressource de Garry’s Mod n’est utilisée.
- [Licences et mentions des dépendances distribuées](public/LICENCES.txt). Three.js et Socket.IO utilisent des licences MIT, Lucide inclut les mentions ISC et MIT, Lilita One et Nunito sont sous SIL Open Font License 1.1. Les dépendances de développement conservent leurs licences dans les paquets npm.
