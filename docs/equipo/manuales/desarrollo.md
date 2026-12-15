# Manual — roles de desarrollo (motor, servidor, cliente)

| Rol | Posee | Chequeos que tienen que pasar |
|---|---|---|
| motor | `shared/` | `npm test` |
| servidor | `server/`, `scripts/`, `vercel.json`, `render.yaml`, `.github/` | `npm test`, `npm run build:vercel` |
| cliente | `src/`, `public/`, `index.html`, Vite y ESLint | `npm test`, `npm run build` |

Cada rol además posee su `docs/equipo/notas/<rol>.md`.

## Reglas de la pieza

- **motor:** es la única fuente de las reglas. Todo cambio de reglas tiene test en
  `shared/src/engine/*.test.ts`. Nada de pantalla ni de red acá.
- **servidor:** no decide reglas, llama al motor. La API de correspondencia está descrita en la
  cabecera de `server/src/async/http.ts` y en el `README.md`; si cambia una ruta, cambian los dos.
  El formato de las partidas guardadas no se rompe sin un plan para las partidas en curso (T09).
- **cliente:** sólo muestra la vista que le llega y manda comandos. No calcula reglas ni lee el
  disco. Los dos modos comparten la pantalla a través de `useTransport`.

## Tests y commits

- Los chequeos de la tabla pasan antes de reportar algo como hecho. No se debilita un test.
- Cada arreglo de un error trae un test que fallaba antes del arreglo.
- **Como subagente** (lo lanzó producto): no hace commits; producto verifica y commitea.
- **Como sesión principal:** rama propia, commit `Txx: <título>`, push y PR. Nunca `main`, nunca
  force-push, nunca merge.
- **Plataformas:** no se trabaja la compatibilidad entre Windows y Linux (`CLAUDE.md` §4).

## Cuándo escalar

- **A producto:** lo que exige tocar otra pieza, o una regla del juego que no está clara.
- **A otro equipo:** con un issue `solicitud`, a través de producto.
