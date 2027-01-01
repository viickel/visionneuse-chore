# Visionneuse Chorégraphie ASL-FFE

Lire une chorégraphie sur **téléphone ou tablette**, et répéter son rôle action par action.

**Ouvrir la visionneuse : https://viickel.github.io/visionneuse-chore/**

Elle lit les fichiers `.chore` et les archives `.zip` (projet + lexique + PDF) créés avec
l'[Éditeur Chorégraphique ASL-FFE](https://github.com/viickel/Editeur-Chor-graphique-ASL-FFE).
Les fichiers des versions 1, 2 et 3 de l'éditeur sont acceptés.

- **Lecture seule** : rien n'est modifié dans le fichier. Pour modifier, utilisez l'éditeur.
- **Rien n'est envoyé sur internet** : le fichier est lu directement sur l'appareil.
- **Fonctionne hors connexion** une fois ouverte une première fois (pratique dans un gymnase sans réseau).
- Rien à installer ; peut s'ajouter à l'écran d'accueil comme une application.

| Accueil | Projet | Lecture d'une phrase | Mode « Mon rôle » | Thème sombre |
|---|---|---|---|---|
| ![](captures/1_accueil.png) | ![](captures/2_projet.png) | ![](captures/3_phrase.png) | ![](captures/5_role.png) | ![](captures/7_role_sombre.png) |

*(captures réalisées avec un projet d'exemple, noms fictifs)*

## Utilisation

1. Ouvrez la visionneuse dans le navigateur du téléphone ou de la tablette.
2. **Ouvrir un fichier** : choisissez le `.chore` ou le `.zip` reçu (e-mail, messagerie, cloud...).
   Le bouton **Essayer avec un exemple** permet de découvrir la visionneuse sans fichier.
3. La fiche du projet affiche le titre, le club, les durées, l'intrigue, les combattants avec leur
   couleur, les assistants et la liste des phrases d'armes. Si l'archive contient le PDF,
   le bouton **Ouvrir le PDF de l'archive** l'affiche.

### Lire une phrase d'armes

Chaque action est une carte, avec les mouvements de chaque combattant dans sa couleur :
main droite, main gauche (avec zone et **cible**), déplacement, commentaire.
En haut, touchez le nom d'un ou plusieurs combattants pour n'afficher qu'eux (re-toucher pour tout réafficher).

### Mode « Mon rôle » (répétition)

Choisissez votre combattant : **vos mouvements s'affichent en grand, une action à la fois**,
à la suite sur toutes les phrases.

- **Suivant / Préc.** (gros boutons en bas), ou **glisser le doigt** vers la gauche / la droite.
  Avec un clavier : flèches ou barre d'espace.
- Les actions où vous ne faites rien sont indiquées (« Pas de mouvement pour vous »), pour garder le rythme.
- **Les autres sur cette action** : ce que font les autres au même moment ; « vous vise » signale
  un combattant qui vous prend pour cible. Ce bloc se replie si vous voulez seulement vos mouvements.
- L'écran reste allumé pendant la répétition (si le navigateur le permet).

### Réglages

En haut à droite : **A− / A+** pour la taille du texte, et le bouton thème clair / sombre.
Par défaut, le thème suit celui du téléphone.

### Ajouter à l'écran d'accueil

- **Android (Chrome)** : menu ⋮ › *Ajouter à l'écran d'accueil* (ou *Installer l'application*).
- **iPhone / iPad (Safari)** : bouton *Partager* › *Sur l'écran d'accueil*.

### Fichiers mémorisés sur l'appareil

Chaque fichier ouvert est copié dans le stockage du navigateur de l'appareil (jamais sur internet),
pour le relire sans connexion : liste **Fichiers récents** sur l'accueil (8 au maximum, les plus
anciens sont retirés automatiquement). Rouvrir une nouvelle version du même fichier remplace l'ancienne copie.

- **Retirer** (à droite d'un fichier récent) : supprime cette copie de l'appareil.
- **Tout effacer de cet appareil** : supprime toutes les copies (et leurs PDF), par exemple sur un
  téléphone partagé ou après une compétition.

Le fichier d'origine (e-mail, messagerie, dossier...) n'est jamais touché. Les copies sont propres à
chaque navigateur et à chaque appareil ; elles disparaissent aussi si l'on efface les données du site.
Sur iPhone / iPad, ajoutez la visionneuse à l'écran d'accueil : Safari peut sinon effacer les données
d'un site non ouvert depuis quelques jours.

## Pour les développeurs

Page statique sans dépendance (HTML, CSS, JavaScript), publiée avec GitHub Pages
(*Settings › Pages › Deploy from a branch › `main` / root*).

| Fichier | Rôle |
|---|---|
| `index.html`, `css/style.css` | Page et mise en forme (thème clair / sombre) |
| `js/app.js` | Écrans : accueil, projet, phrase, mode « Mon rôle » |
| `js/chore.js` | Lecture du format `.chore` (XML de l'éditeur) |
| `js/zip.js` | Lecture des archives `.zip` (sans bibliothèque externe) |
| `js/store.js` | Mémorisation sur l'appareil (IndexedDB) |
| `js/markdown.js` | Mise en forme du texte « Information » (Markdown), sans HTML interprété |
| `sw.js`, `manifest.webmanifest`, `icons/` | Application installable et hors connexion (PWA) |
| `outils/make_icons.py` | Génère les icônes (rapière + sabre laser) |
| `exemple/Demonstration.chore` | Projet d'exemple (noms fictifs) |
| `tests/test_mobile.js` | Test automatique sur téléphone / tablette émulés (Playwright) |

Tester en local : `python3 -m http.server 8765` dans ce dossier, puis ouvrir http://localhost:8765/.

À chaque nouvelle version, changer `VERSION` dans `sw.js` pour que les téléphones récupèrent la mise à jour.

## Licence

GNU GPL v3, comme l'éditeur.
