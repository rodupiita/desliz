# Bitácora de Desliz

## H0 · Tubería
- **Qué se hizo:** proyecto Vite + React + TypeScript con una pantalla "Hola Desliz", publicado en GitHub Pages por una GitHub Action en cada `git push`.
- **Pieza nueva:** `.github/workflows/deploy.yml` es una receta que GitHub ejecuta en sus servidores: instala, compila (`npm run build` → carpeta `dist/`) y sube `dist/` a Pages. Tú no compilas nada en tu compu.
- **Lo que podrías cambiar tú:** el texto de `src/App.tsx` ("Hola Desliz"). Al guardarlo en GitHub (botón ✏️ en la web), la Action vuelve a publicar sola en ~1 min.
