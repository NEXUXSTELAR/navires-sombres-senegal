# Navires non suivis publiquement dans la ZEE du Sénégal, 2017-2026

**Ce que voit le radar Sentinel-1, ce que dit l'AIS.**

De 2017 à 2026, le satellite radar Sentinel-1 a fait **46 927 détections de navires** dans la zone économique exclusive (ZEE) du Sénégal. Pour **43 % d'entre elles** (corrigé des erreurs d'appariement : 42,7 %, IC 95 % 37,6-45,2 %), aucun signal AIS ne correspondait : ces navires n'étaient pas suivis publiquement.

[![Console de surveillance maritime](docs/captures/bureau_1_console.png)](https://nexuxstelar.github.io/navires-sombres-senegal/)

**[Ouvrir l'appli : Centre de surveillance maritime · ZEE du Sénégal](https://nexuxstelar.github.io/navires-sombres-senegal/)** · Article : à paraître

## Résultats

- **Frontières.** Près des frontières maritimes (moins de 50 km), 54 à 57 % des détections sont sans AIS, contre 21 % au-delà de 100 km.
- **Bande côtière.** Entre 6 et 12 milles de la côte, la densité de navires sans AIS est 2,1 fois plus forte que dans les 6 premiers milles (rapport de taux 2,06 [1,28-3,29]).
- **Vérification.** Deux détecteurs indépendants, relancés sur 45 images réelles, retrouvent chacun **81 %** des détections sans AIS, le même jour (IC 67-90 %). Le premier est un K-CFAR adaptatif écrit pour l'étude ; le second est le modèle xView3 classé 1er du concours xView3.
- **Carton jaune européen (mai 2024).** La part sans AIS a baissé de 12 % par rapport aux voisins, mais la baisse **n'est pas démontrée** (IC 95 % −27 % à +7 %). Seul un effet d'au moins 25-30 % serait détectable.

**Sans AIS ne veut pas dire illégal** : l'AIS n'est pas obligatoire pour tous, il tombe en panne, et l'appariement se trompe parfois. Les pirogues échappent en grande partie au radar. Aucun navire, armateur ni pavillon n'est identifié : l'étude ne travaille que sur des comptages agrégés et des échos anonymes.

## Données et licences

- **Appli :** voir [`LICENSE`](LICENSE). **Données affichées et téléchargeables dans l'appli :** voir [`LICENSE-DATA.md`](LICENSE-DATA.md).
- **Détections radar et appariement AIS :** [Powered by Global Fishing Watch](https://globalfishingwatch.org). Jeu `public-global-sar-presence`, API 4Wings v3, extrait le 11 décembre 2026. Copyright 2026, Global Fishing Watch, Inc., https://globalfishingwatch.org/our-apis/. Licence CC BY-NC 4.0 : tout ce qui en dérive ici est à usage non commercial.
  - **Ce que nous en avons fait :**
    - comptage des détections avec et sans correspondance AIS, par cellule de 0,1° et par mois ;
    - correction des erreurs d'appariement ;
    - modèles statistiques ;
    - comparaison avec nos détecteurs.
  - **Ce qui n'est pas publié :** les réponses brutes de l'API.
- **Autres sources :**
  - images : Copernicus Sentinel-1 (ESA), contains modified Copernicus Sentinel data 2017-2026 ;
  - effort d'observation : ASF DAAC (NASA) ;
  - ZEE : Flanders Marine Institute, Marine Regions v12 (CC BY 4.0) ;
  - côtes et bathymétrie : Natural Earth ;
  - modèle xView3 : solution classée 1re (licence MIT).

## Auteur et contact

Souleymane Diouf · Projet de recherche indépendant · souleymane.diouf.pro@gmail.com · [LinkedIn](https://www.linkedin.com/in/julesdioufsouleymane)

Ce travail est un projet de recherche indépendant, réalisé à titre personnel, en dehors de tout temps de travail et de toute activité académique ou professionnelle, sans financement ni moyens d'un employeur ou d'un établissement. Il n'engage que son auteur.

## Citer

Voir [`CITATION.cff`](CITATION.cff). Diouf, S. (2026). *Navires non suivis publiquement dans la ZEE du Sénégal, 2017-2026*. Projet de recherche indépendant. Appli : https://nexuxstelar.github.io/navires-sombres-senegal/
