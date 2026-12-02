import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages tarjoilee sivun polusta /<repon-nimi>/. GitHub Actions kertoo repon nimen
// muuttujassa GITHUB_REPOSITORY ("omistaja/repo"), joten polku seuraa repon nimeä.
// Paikallisesti polku on juuri (/).
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]

// https://vite.dev/config/
export default defineConfig({
  base: repoName ? `/${repoName}/` : '/',
  plugins: [react()],
})
