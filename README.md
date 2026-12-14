# Planazo

Aplicación web cinematográfica para organizar tus **películas**, **series**, **videojuegos** y **audiolibros** y decidir al instante **«¿Qué veo, juego o escucho ahora?»**.

- **Web en vivo:** https://nasirovic.github.io/planazo/

## Funciones principales

- **Selector «Plan de esta noche» y «Elección sorpresa»** según tu estado de ánimo, formato y tiempo disponible.
- **Cuatro bibliotecas independientes** con estados adaptados a cada medio (películas, series por temporada/episodio, videojuegos por horas/% y audiolibros por progreso).
- **Criterios honestos:** notas verificadas de **FilmAffinity** para películas e **IMDb** para series (nunca inventadas) y manejo explícito de obras sin historial registrado con acciones en un toque (*Ya la vi*, *Me gustó*, *Guardar*).
- **Importación y exportación local:** soporte para **CSV**, **Excel (`.xlsx` / `.xls`)**, **JSON** y listas pegadas de **Google Keep** (con detección de columnas y fusión sin duplicados).
- **100 % privado y local:** tus bibliotecas se guardan en `localStorage` en tu navegador, sin cuentas ni servidores externos.

## Desarrollo local

```bash
npm install
npm run dev
```

Compilación de producción:

```bash
npm run build
```
