# Livres et livres audio pour Remix

Français | [English](README.en.md)

Fork du [plugin Ether Books](https://github.com/braedonsaunders/ether-plugin-books), avec catalogue français et bibliothèques séparées pour les livres et les livres audio.

## Catalogue français

Choisir **Français** dans les réglages du catalogue. Les livres audio utilisent Audible France pour les métadonnées et les enregistrements français de LibriVox. Les éditions d'une autre langue ou de langue inconnue sont exclues, y compris du catalogue existant lors de sa prochaine synchronisation. Le réglage anglais reste inchangé pour les installations existantes.

Les recherches de releases passent par les indexeurs configurés dans Ether, en catégorie `3030`. Pour une édition française, le nom de la release doit confirmer FR, FRENCH, VFF ou VFQ ; un ASIN identique ne suffit pas. Le nom reste une indication, pas une vérification du contenu audio. Les versions abrégées sont refusées lorsque l'édition demandée est intégrale.

Open Library sélectionne une édition imprimée explicitement française lorsqu'elle est renvoyée. Les fournisseurs sans édition française confirmée ne contribuent pas au catalogue dans ce mode. Les sources libres, les comptes debrid et les indexeurs restent ceux configurés par l'utilisateur. Audible fournit uniquement les métadonnées.

## Installation et clients

Ce fork est distinct du paquet officiel du Marketplace. Utiliser un paquet construit depuis ce dépôt ; ne pas installer deux instances portant le même identifiant `ether.books`. Jellyfin/Emby disposent d'une bibliothèque de type `audiobooks`. L'adaptation Plex et les connecteurs d'acquisition font l'objet de chantiers séparés.

## Validation

```sh
node --experimental-strip-types --test tests/plugin.test.ts
ether plugin check .
ether plugin test .
ether plugin pack -o ether.books.etherpkg .
```

Les tests couvrent les langues inconnues, le changement de région Audible sans réutilisation du cache américain, les releases FR et les contradictions de langue, les versions abrégées et les traductions. Voir le [guide anglais](README.en.md) pour les fonctions héritées et la publication des paquets.

## Sources audio et éditions

Les sources facultatives **Littérature Audio** (API publique française) et **Internet Archive** (collection LibriVox FR/EN) ajoutent des pistes MP3 ordonnées. Elles utilisent le transport réseau, les permissions et le cache du plugin ; aucun appel n'est effectué lorsqu'elles sont désactivées. Le bouton de test vérifie toutes les sources activées et signale les échecs.

Le mode **Français prioritaire** présente d'abord les résultats français. **Sources audio directes uniquement** écarte les fiches nécessitant une recherche dans les indexeurs ; la présence d'une URL ne garantit pas sa disponibilité réseau. Audible reste une source de métadonnées. Les enregistrements distincts sont conservés sans mélanger leurs voix ni leurs pistes, même lorsqu'ils portent le même titre.

Littérature Audio est limitée à 4 ou 8 livres par recherche et 100 pistes par livre ; un livre incomplet est écarté. Internet Archive consulte au plus 6 livres par recherche. Les métadonnées sont mises en cache pendant 6 heures. Respecter les conditions et licences propres à chaque enregistrement, notamment les restrictions d'usage commercial indiquées par Littérature Audio.

AudioBookBay et Knaben passent exclusivement par les indexeurs **Jackett/Prowlarr** configurés dans Ether : URL Torznab, clé API et catégorie `3030`. Aucune configuration de Jackett, aucun scraper de ces sites ni addon Stremio externe n'est requis par le plugin. Vérifier les catégories annoncées par chaque indexeur ; une réponse vide ne prouve pas l'absence de livres dans son catalogue.

### Bibliothèques privées, flux et addons

Les sources supplémentaires sont désactivées par défaut et se règlent séparément dans le plugin. Le test de connexion affiche chaque source ; une panne ne se transforme plus en succès global lorsqu'une autre source répond.

| Source | Configuration et limites |
| --- | --- |
| Littérature Audio | API publique, 4 à 8 nouveautés ou résultats, pistes ordonnées, cache 6 h ; respecter la licence de chaque enregistrement. |
| Internet Archive | Collection LibriVox uniquement, 6 résultats FR/EN, un seul encodage MP3, cache 6 h ; les éléments privés ou restreints sont exclus. |
| Audiocité | Pièces jointes audio HTTPS du flux officiel, 16 épisodes au maximum, cache 1 h ; un flux inaccessible reste signalé comme tel. |
| Radio France | Renseigner un flux podcast HTTPS officiel autorisé pour votre usage, 16 épisodes séparés, cache 1 h ; aucun scraping du site ni contournement des restrictions. |
| Audiobookshelf | Adresse HTTPS, identifiant de bibliothèque et jeton secret d'un compte dédié en lecture seule ; 8 livres par consultation, cache 15 min ; aucune écriture de progression dans Audiobookshelf. |
| Addon audiobook | URL HTTPS de `manifest.json`, catalogue `audiobook`, endpoints `catalog` et `meta`, chapitres audio directs ; 2 catalogues de 6 livres, cache 1 h. |

Pour Audiobookshelf et les addons, autoriser explicitement les hôtes dans les permissions réseau du plugin ; les mêmes mécanismes Ether de proxy et de routage s'appliquent. Les jetons restent dans les secrets et sont ajoutés lors de la résolution uniquement pour le serveur correspondant, jamais pour un CDN tiers. La bibliothèque importée est partagée avec les spectateurs Ether autorisés : utiliser un compte Audiobookshelf limité aux contenus à partager. Les couvertures privées nécessitant un jeton ne sont pas publiées.

La priorité configurable utilise les identifiants `litteratureaudio,audiocite,librivox,archive,audiobookshelf,radiofrance,addon,audible,hardcover`. Elle ordonne les résultats sans fusionner des voix différentes. Les quotas de requêtes sont bornés par les limites ci-dessus et par le runtime Ether ; HTTP 429 impose une pause, les erreurs serveur une temporisation. Les catalogues ne constituent pas une copie exhaustive des sites. Les filtres FR et EN excluent les langues inconnues ; toutes langues les conserve. Après modification des filtres, resynchroniser la bibliothèque et utiliser la facette de disponibilité pour distinguer l'audio direct des fiches nécessitant un indexeur. Les suppressions restent soumises aux protections de bibliothèque d'Ether.

Le protocole d'import reprend la forme publique documentée par le code de [Vox](https://github.com/fspecii/vox-audiobooks), sans copier son code ni exposer Ether comme serveur addon. Il ne rend pas les addons vidéo Stremio compatibles et ne résout pas leurs magnets. Aucun test de lecture dans Vox ou VyseTV n'est revendiqué. [VyseTV](https://gitlab.com/ayman707-ux/vysetv) utilise ses propres scrapers ; les autres fournisseurs n'ont pas été ajoutés sans source exploitable et droits vérifiables.

Gutenberg conserve son intégration EPUB via Gutendex. Aucun robot ne parcourt les pages web pour fabriquer un catalogue audio : respecter les [règles d'accès automatisé](https://www.gutenberg.org/policy/robot_access.html). Pour Radio France, vérifier les conditions du flux et les autorisations nécessaires, notamment en cas d'agrégation publique ; l'Open API avec clé n'est pas utilisée par ce connecteur RSS. Les licences et crédits d'Audiocité, Littérature Audio, LibriVox, Internet Archive, Radio France et Audiobookshelf restent applicables.

### Vérification de l'interface

![Sources et filtres dans une instance temporaire](docs/screenshots/plugin-sources-reglages.png)

![Sources facultatives et priorité](docs/screenshots/plugin-sources-optionnelles.png)

![Test de connexion depuis la WebUI](docs/screenshots/plugin-sources-connectivite.png)
