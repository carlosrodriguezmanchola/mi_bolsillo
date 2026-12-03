# Contratos de 001-user-auth

El contrato de esta funcionalidad vive en [`/contracts/openapi.yaml`](../../../contracts/openapi.yaml),
en la raíz del monorepo, porque la constitución (principio II) lo define como la única fuente de
verdad de la API compartida por backend, web y mobile.

Operaciones de esta spec: `register`, `login` y `refreshToken` bajo `/api/v1/auth`.
No se duplica el archivo aquí para que no existan dos copias que diverjan.
