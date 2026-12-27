import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { parse } from 'yaml'

// lets the page import config.yaml as an object
const yaml = {
  name: 'yaml',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('.yaml')) {
      return {
        code: `export default ${JSON.stringify(parse(code))}`,
        map: null,
        moduleType: 'js',
      }
    }
  },
}

export default defineConfig({
  plugins: [yaml, react()],
})
