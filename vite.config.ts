import { defineConfig } from 'vitest/config'
import { PROJECTS, CONTACT } from './src/data/projects'
import { tracklistHtml } from './src/data/tracklist'

export default defineConfig({
  plugins: [
    {
      name: 'tracklist',
      transformIndexHtml: (html) => html.replace('<!--TRACKLIST-->', tracklistHtml(PROJECTS, CONTACT.email)),
    },
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
