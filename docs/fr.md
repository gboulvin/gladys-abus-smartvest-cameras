# ABUS Smartvest / caméras

Intégration des alarmes ABUS Smartvest et des caméras ABUS, via le cloud ABUS.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **ABUS Smartvest / caméras** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'e-mail et le mot de passe de votre compte de l'application ABUS Smartvest. Laissez **Adresse de l'API** à sa valeur par défaut sauf indication contraire. **Intervalle de rafraîchissement** règle la fréquence de lecture du cloud (60 s minimum). Enregistrez, puis utilisez **Tester la connexion** : elle indique combien de détecteurs et de caméras ont été trouvés. Les identifiants ne servent qu'à dialoguer avec le cloud ABUS et ne sont jamais écrits dans les logs.

## Utilisation

Ouvrez l'onglet **Découverte** pour ajouter les appareils :

- la **centrale** : un interrupteur _Armée_, un interrupteur _Mode maison_ (les deux éteints = désarmée), un indicateur _Alarme_ en lecture seule et un indicateur _Sabotage_ ;
- chaque **détecteur** (mouvement, ouverture, fumée) : son état, le sabotage et la pile faible ;
- chaque **caméra** : son image, affichée dans le widget caméra du tableau de bord et à la demande dans le chat.

## Scènes et tableaux de bord

**Déclencheurs** : _Alarme déclenchée_, _Mode d'alarme modifié_, _Sabotage détecté_, _Détecteur déclenché_, avec filtres et variables (zone, mode...). Ils se déclenchent sur un changement constaté à la lecture du cloud, pas à la première lecture après un démarrage.

**Actions** : _Régler le mode d'alarme_ (armée, maison, désarmée), _Rafraîchir l'état de l'alarme_, _Prendre une image de caméra_. Un mode réglé depuis Gladys ne déclenche pas _Mode d'alarme modifié_ : une scène ne peut donc jamais se rappeler elle-même.

**Widget** : _État de la sécurité_ affiche le mode, l'alarme et les détecteurs déclenchés, avec les boutons Armer / Mode maison / Désarmer.

## Limites

ABUS ne documente pas son API cloud. L'intégration attend une API JSON avec jeton (`POST /login`, `GET /installation`, `PUT /panel/mode`, `GET /cameras/<id>/snapshot`), isolée dans `src/client.js` ; elle n'a pas encore été vérifiée sur un vrai compte. Tout passe par le cloud : pas de mode local, et pas de flux vidéo continu (images seulement, 150 Ko au plus).

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-abus-smartvest-cameras/issues).
