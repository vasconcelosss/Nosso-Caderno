import '@fontsource/caveat/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/dancing-script/latin-400.css'
import '@fontsource/homemade-apple/latin-400.css'
import '@fontsource/reenie-beanie/latin-400.css'
import '@fontsource/shadows-into-light/latin-400.css'
import '@fontsource/indie-flower/latin-400.css'
import '@fontsource/sacramento/latin-400.css'
import '@fontsource/la-belle-aurore/latin-400.css'
import '@fontsource/nothing-you-could-do/latin-400.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/mansalva/latin-400.css'
import '@fontsource/special-elite/latin-400.css'
import '@fontsource/playfair-display/latin-400.css'
import '@fontsource/playfair-display/latin-400-italic.css'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-600.css'

export const FONTES = [
  'Caveat', 'Homemade Apple', 'La Belle Aurore', 'Nothing You Could Do', 'Reenie Beanie',
  'Shadows Into Light', 'Indie Flower', 'Kalam', 'Patrick Hand', 'Mansalva',
  'Dancing Script', 'Sacramento', 'Special Elite', 'Playfair Display',
]
export const pilha = (fonte) => `"${FONTES.includes(fonte) ? fonte : 'Caveat'}", "Caveat", cursive`

export const CORES_TINTA = ['#4c302d', '#7b2d3b', '#b0525c', '#c98b8b', '#8a5a3c', '#5f6f52', '#3f5468', '#2b2524', '#fffaf1']
