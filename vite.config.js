import { defineConfig } from 'vite';

// base './': o site roda na raiz (dev) e em subcaminho (GitHub Pages
// em usuario.github.io/the-hunger/) com os mesmos caminhos relativos.
export default defineConfig({
  base: './'
});
