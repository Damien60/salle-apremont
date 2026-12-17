# Présence Salle de sport Apremont

Page web simple permettant aux adhérents de l'association de **réserver/indiquer leur
présence** sur des créneaux de **1 heure** (début à l'heure ou à 30 min), du
**lundi au dimanche de 8 h à 23 h**, en vue **semaine** ou **jour**.

Les données sont stockées dans **un simple document JSON** (aucune base de données) :
soit sur [jsonbin.io](https://jsonbin.io) (mode partagé, recommandé), soit dans le
`localStorage` du navigateur (mode démo).

---

## Contexte

Une salle de sport associatif (AS AGIL) souhaite connaître qui sera présent et sur
quels créneaux, pour ajuster l'ouverture et l'animation. Contraintes :

- pas de serveur applicatif ni de base de données à administrer ;
- une page unique, simple à déployer et simple à utiliser (smartphone) ;
- un code d'accès global pour éviter les visiteurs indésirables ;
- un créneau peut être occupé par **plusieurs personnes** ;
- chaque personne ne peut retirer **que ses propres** présences.

### Choix technologiques retenus

| Élément | Choix | Justification |
|---|---|---|
| Front | **JavaScript vanilla** (modules ES, sans build) | Zéro dépendance, zéro CDN, aucun outil d'installation |
| Stockage | **jsonbin.io** (doc JSON partagé) + repli `localStorage` | Partage multi-navigateurs sans BDD ; le mode local sert de démo hors-ligne |
| Identité utilisateur | **Prénom** + **id de navigateur** | Suffisant pour le cas d'usage ; l'id est un UUID local (localStorage) |
| Code d'accès | **Comparaison par hash SHA-256** (implémentation JS embarquée) | Le code en clair n'est jamais présent dans le code ; fonctionne sans `crypto.subtle` (http simple) |
| Tests | `node tests/run-node.mjs` (Node ≥ 18) ou `tests/index.html` (navigateur) | Mêmes cas de test, sans framework |

> **Note importante** : la page utilise des modules ES (`<script type="module">`) qui
> **ne chargent pas** lorsqu'on ouvre `index.html` en double-clic (`file://`).
> Servez le dossier, même localement :
> `python3 -m http.server 8000` puis ouvrir `http://localhost:8000/`.

---

## Arborescence

```
salle-apremont/
├── index.html          # la page (structure, portail, modale, grille)
├── style.css           # styles, vue semaine / jour, responsive
├── config.js           # CONFIG : code d'accès (hash), jsonbin.io, paramètres
├── core.js             # LOGIQUE MÉTIER PURE : dates, créneaux, état, SHA-256
├── store.js            # persistance : JsonBinStore (jsonbin.io) / LocalStore
├── app.js              # interface : rendu de la grille, interactions, portail
├── tools/
│   └── hash.mjs        # génère le hash SHA-256 d'un nouveau code d'accès
├── tests/
│   ├── cases.mjs       # cas de test unitaires (38)
│   ├── run-node.mjs    # exécuteur sous Node
│   └── index.html      # exécuteur dans le navigateur
└── README.md
```

`core.js` ne connaît ni DOM, ni réseau, ni stockage : c'est le seul fichier qu'il
faut relire pour comprendre le métier, et le seul que les tests ciblent directement
(`store.js` est testé avec un `fetch` simulé).

---

## Démarrage rapide (sans jsonbin.io)

```bash
cd salle-apremont
python3 -m http.server 8000
# -> http://localhost:8000/
# code d'accès par défaut : AGIL
```

Sans configuration jsonbin.io, la page affiche un badge jaune
**« Mode local (non partagé) »** : chaque navigateur ne voit que ses propres
réservations. C'est le mode de démonstration / test.

Pour les tests unitaires (Node ≥ 18) :

```bash
node tests/run-node.mjs
```

Ou dans un navigateur (depuis le serveur http ci-dessus) :
`http://localhost:8000/tests/index.html`.

---

## Setup jsonbin.io (mode partagé)

### C'est quoi un « bin » ?

Un **bin** est l'équivalent, sur jsonbin.io, d'**un fichier JSON hébergé en ligne**.
Chaque bin a un **identifiant unique** (ex. `65f2a1b0c3d4e5f60718293a`) et est lu/écrit
par API HTTP : la page lit le bin à l'ouverture et le réécrit (PUT, nouvelle version)
à chaque modification. Il n'y a aucune base de données : le contenu complet du bin est
simplement :

```json
{
  "version": 1,
  "presences": [
    {
      "id": "2026-12-08T08:00|brw_k3j2h4t5v6w7x8y9z0a1",
      "slot": "2026-12-08T08:00",
      "name": "Paul",
      "browserId": "brw_k3j2h4t5v6w7x8y9z0a1",
      "createdAt": "2026-12-07T09:15:00.000Z"
    }
  ]
}
```

### Étapes (≈ 3 minutes, compte gratuit)

1. Créer un compte sur <https://jsonbin.io> (e-mail + mot de passe, gratuit).
2. Dans l'interface : **Create New Bin** (ou « New Bin »).
3. Nommer le bin, par exemple `salle-apremont`, contenu :
   `{"version":1,"presences":[]}` — **le contenu ne peut pas être vide**
   (`{ }` est refusé par l'API : « Bin cannot be blank »).
4. Depuis la page du bin, onglet **API → Access Keys**, **créer une access-key**
   avec les permissions **Read + Update** (les deux seules utilisées par la
   page). Copier la valeur **`$2a$10$...`** affichée **au moment de la
   création** (irrecupérable ensuite ; l'ID de clé affiché dans la liste ne
   sert pas à s'authentifier).
5. Coller le Bin ID et la clé dans `config.js` :

   ```js
   jsonbin: {
     binId: "65f2a1b0c3d4e5f60718293a",
     masterKey: "$2a$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX" // = l'access-key
   }
   ```

   (le champ s'appelle encore `masterKey` pour la rétro-compatibilité des
   `config.js` déployés ; la page l'envoie dans l'en-tête `X-Access-Key` —
   une **master key** du compte n'y est plus acceptée.)

6. Recharger la page : le badge « Mode local » disparaît et tous les navigateurs
   partagent le même calendrier.

### Limites connues du mode jsonbin.io

- **Quota du plan gratuit** (ordre de grandeur : 200 requêtes/jour, à vérifier sur
  jsonbin.io). Une requête = 1 chargement de page + 1 sauvegarde. Pour une
  trentaine d'adhérents c'est très confortable ; au-delà, prévoir un compte payant.
- **Écriture « dernier écrase »** : si deux personnes modifient au même instant, la
  dernière écriture gagne (les modifications de l'autre sont perdues). Acceptable
  pour de la réservation de présence, documenté ici comme limitation.
- L'**access-key est dans la page** (tout comme le hash du code d'accès) : une
  personne qui lit le code source peut lire/écrire le bin (pas le reste du
  compte : l'access-key est limitée au bin, Read + Update). Le code d'accès
  **décourage** l'usage non désiré, il ne le **prévent** pas techniquement — c'est
  le compromis assumé du cahier des charges (pas de serveur).

---

## Code d'accès

- **Code par défaut : `AGIL`**.
- La page ne stocke **que le hash SHA-256** du code (`config.js → accessCodeHash`),
  calculé en JS embarqué (fonctionne même sans `crypto.subtle`).
- L'état déverrouillé est conservé pour la **session** du navigateur
  (`sessionStorage`) ; fermer l'onglet demande à nouveau le code. Le bouton 🔒
  (« Verrouiller ») permet de passer à un autre utilisateur sur le même appareil.

**Changer le code :**

```bash
node tools/hash.mjs "MonNouveauCode"
# -> collez le hash renvoyé dans config.js (accessCodeHash)
```

⚠️ Le hash est lisible dans le code source : le code n'est donc **pas secret** au
sens fort (un technicien patient peut l'extraire ou contourner le portail). Pour une
association, le code sert à filtrer les « curieux », pas à protéger des données
sensibles.

---

## Fonctionnalités

### Portail
- Champ code d'accès ; le code n'est conservé que pour la session ; bouton
  « Verrouiller » (🔒) pour changer d'utilisateur.

### Affichage
- **Thème sombre** bleu nuit, accents teal→indigo (CSS pur, aucune dépendance).
- **Vue semaine** par défaut (lundi → dimanche, 8 h → 23 h) ; vue **jour** (bouton
  ou bascule automatique sur petit écran, préférence mémorisée).
- Navigation ‹ / › (semaine ou jour selon la vue) + bouton **Aujourd'hui** +
  bouton **⟳** (recharger les données).
- Bascule **Semaine → Jour** : si on est sur la semaine en cours, l'affichage
  s'ouvre directement sur **aujourd'hui** ; sinon sur le lundi de la semaine
  affichée.
- **Chaque bulle de prénom a la couleur de sa personne** (voir § Identité) ;
  créneau occupé = fond teinté ; créneau en cours = anneau lumineux ; colonne
  du jour teintée + titre teal.
- **Prénoms affichés sur une ligne** : 5 maximum (paramétrable dans `config.js`),
  au-delà un menu déroulant **`+N`** liste les autres (avec point de couleur).
- Votre propre bulle est **cerclée de blanc et en gras** ; cliquer dessus (ou sur
  la case) **retire** votre présence. Cliquer sur la case d'un créneau vous
  **ajoute** (un créneau accepte plusieurs personnes) ; le « + » d'ajout s'affiche
  à droite des prénoms quand la place le permet.
- Compteur de présences/personnes sur la période affichée ; le compteur
  « Vous : Prénom · N créneaux » est **également limité à la période
  affichée** (semaine ou jour) — vos créneaux d'autres semaines ne sont
  pas comptés (ils restent bien enregistrés).

### Identité
- **Prénom** demandé au premier usage (2 à 30 caractères, accents autorisés),
  modifiable via ✎.
- **Couleur de bulle** : palette de **256 couleurs** (16 teintes × 16 clartés)
  proposée dans la modale du prénom (+ bouton 🎲 pour un tirage au sort). Une
  couleur **aléatoire est attribuée par défaut** au premier lancement, puis
  **mémorisée par navigateur** (localStorage) : la même personne a toujours la
  même couleur. Le texte des bulles est **noir ou blanc selon le contraste**
  (ratio ≥ 4,5:1 garanti sur toute la palette, règle WCAG AA). Les présences
  enregistrées avant cette fonctionnalité reçoivent une couleur de **repli
  déterministe** dérivée de l'identifiant navigateur (aucune migration de données) ;
  vos propres bulles sont repeintes de votre couleur courante quand vous
  réservez ou renommez.
- **Id de navigateur** : identifiant aléatoire stable (localStorage,
  `brw_…20 caractères`). C'est lui qui attache vos réservations à votre navigateur :
  vous ne pouvez supprimer que ce que *votre* navigateur a réservé.
  - Si les **données de navigation sont purgées**, l'id change : vos anciennes
    réservations restent affichées mais ne sont plus modifiables (un nouveau nom
    pourra être enregistré, ou l'ancienne entrée peut être retirée en réutilisant
    le même navigateur).
  - Partager un appareil = partager l'identifiant : le bouton 🔒 ne change que le
    code, pas l'id.

### Pied de page
`AS AGIL - FORME ET BIEN ETRE` (fixe, dans le `footer`).

---

## Tests unitaires

55 cas de test dans `tests/cases.mjs` (mêmes cas Node et navigateur), couvrant :

- **dates** : lundi de la semaine, semaine complète, franchissement de mois/année,
  dates impossibles (30/02, mois 13) ;
- **créneaux** : génération 08:00→22:30 (30 créneaux), validation des identifiants
  (`:15`, `:45`, heure 24, dates inexistantes) ;
- **prénoms** : accents, tirets, espaces, bornes de longueur, caractères interdits ;
- **état** : normalisation des intrus, ajout (tri, refus des doublons
  navigateur+créneau, **multi-personnes sur un même créneau**), suppression
  **ciblée par navigateur uniquement**, comptage ;
- **affichage** : 5 visibles + `+N` masqués ;
- **couleurs** : palette de 256 couleurs valides et distinctes, tirage au sort
  déterministe (rng injecté), contraste texte ≥ 4,5:1 (WCAG AA) sur **toute** la
  palette, repli déterministe par navigateur, complétion des couleurs
  manquantes/invalides à la normalisation ;
- **SHA-256** : 7 vecteurs de référence (vide, 56 octets, 112 octets, UTF-8,
  1000 octets…) — garantit le contrôle du code d'accès ;
- **stores** : `LocalStore` (aller-retour, JSON corrompu) et `JsonBinStore`
  (URL/headers/PUT/retry/erreurs HTTP) avec `fetch` simulé ;
- **parcours complet** : 8 personnes sur un créneau, retrait ciblé.

Exécution :

```bash
node tests/run-node.mjs          # ligne de commande (Node ≥ 18)
# ou tests/index.html via un serveur http (le navigateur, même titre = OK/ÉCHEC)
```

---

## Déploiement

N'importe quel hébergement statique : serveur web de l'asso, `git-features`, etc.

```bash
scp -r salle-apremont/ user@serveur:/var/www/html/salle-apremont/
# -> http(s)://serveur/salle-apremont/
```

- Le dossier ne contient que des fichiers statiques (pas de sous-dossier requis).
- **HTTPS est recommandé** (données transitant sur jsonbin.io + code d'accès) mais
  la page fonctionne aussi en HTTP simple.
- Pour tester les modifications sans Node, `python3 -m http.server` suffit.

## Sauvegarde / restauration des données

Toute la donnée est le contenu du bin (ou du `localStorage`). Exporter/Importer =
copier le JSON. Avec jsonbin.io : l'interface permet de télécharger chaque version
du bin (historique conservé), ou récupérer le JSON via l'API et le recoller.

## Limites assumées (résumé)

1. Code d'accès : dissuasion, pas de vraie confidentialité (voir plus haut).
2. Écritures simultanées : dernier écrit gagne.
3. Quota gratuit jsonbin.io (voir section setup).
4. Pas de fusion automatique si l'id navigateur est régénéré.
5. Heures fixes 8 h–23 h paramétrables dans `config.js`
   (`firstSlotHour` / `lastSlotEndHour`).
