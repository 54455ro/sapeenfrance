

## Diagnostic

Les logs montrent deux erreurs en cascade :

1. **`GOOGLE_SERVICE_ACCOUNT_JSON`** ne contient pas du JSON valide (la valeur stockée semble être juste la clé privée brute, pas le fichier JSON complet)
2. **`GOOGLE_PRIVATE_KEY`** contient une clé mal formatée, ce qui provoque l'erreur ASN.1 DER lors de l'import cryptographique

Le code actuel est correct, c'est la valeur des secrets qui est corrompue.

## Plan de correction

### Etape 1 — Mettre a jour le secret `GOOGLE_SERVICE_ACCOUNT_JSON`

Utiliser l'outil `add_secret` pour re-demander le JSON complet du compte de service, avec des instructions claires pour que la valeur soit collée en une seule ligne (tout le contenu du fichier `.json`).

### Etape 2 — Simplifier le code de l'edge function

Modifier `supabase/functions/submit-order/index.ts` pour :
- Supprimer le fallback vers `GOOGLE_PRIVATE_KEY` (source de confusion)
- Ne garder que la lecture de `GOOGLE_SERVICE_ACCOUNT_JSON`
- Ajouter un log de debug pour afficher les 20 premiers caracteres du secret afin de verifier qu'il commence bien par `{"type"`

### Etape 3 — Deployer et tester

Deployer la fonction et lancer un test avec `curl_edge_functions` pour confirmer que tout fonctionne.

## Details techniques

Le secret doit contenir exactement le contenu du fichier JSON du compte de service (commencant par `{"type":"service_account",...}`). Les tentatives precedentes ont stocke soit juste la cle privee, soit une valeur tronquee.

