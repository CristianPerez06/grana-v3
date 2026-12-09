# Migraciones de la etapa Supabase (histórico)

Estas 78 migraciones (`0001` a `0079`, con algunos números repetidos o salteados) armaron la base de Grana mientras vivió en Supabase. Se aplicaron a mano, una por una, en el SQL Editor de aquel proyecto.

**Nunca se aplicaron a Neon, y no hay que aplicarlas.** La base de Neon nace de `database/migrations/0001_baseline.sql`, escrito a partir del esquema que estas migraciones dejaron en Supabase (volcado con `pg_dump` el 2026-12-08, change `move-to-neon`). Las que vengan después siguen numerándose en `database/migrations/`.

Quedan acá porque explican **por qué** el esquema es como es: cada una lleva en su encabezado el problema que resolvía. Para saber **qué** hay hoy en la base, leé el baseline y las migraciones posteriores, no estas.
