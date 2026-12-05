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
