/**
 * Vitesse for the code blocks and the walkthrough. Its faint tones are shifted, in the same hue, until they pass
 * WCAG AA (4.5:1) on the site's code background, highlighted and error lines included. Keys are the original colors.
 */
import vitesseDark from 'shiki/themes/vitesse-dark.mjs'
import vitesseLight from 'shiki/themes/vitesse-light.mjs'

export const light = {
  ...vitesseLight,
  colorReplacements: {
    '#a0ada0': '#5d645d', // comments
    '#999999': '#636363', // brackets
    '#a65e2b': '#925326', // constants
    '#59873a': '#486d2f', // functions
    '#ab5959': '#964e4e', // storage, operators
    '#b56959': '#8f5346', // strings
    '#b5695977': '#8f5346', // quotes
    '#998418': '#736312', // properties
    '#99841877': '#736312', // quotes of properties
    '#b07d48': '#805b35', // variables
    '#2e8f82': '#236e64', // types
    '#b05a78': '#964d66', // namespaces
    '#5a6aa6': '#526097', // type identifiers
    '#2f798a': '#2a6c7b', // numbers
    '#ab5e3f': '#955237', // regular expressions
    '#bda437': '#716221', // escapes in regular expressions
    '#22863a': '#1d7231', // added lines of a diff
  },
}

export const dark = {
  ...vitesseDark,
  colorReplacements: {
    '#758575dd': '#839183', // comments
    '#666666': '#8e8e8e', // brackets
    '#4d9375': '#599b7f', // keywords
    '#c98a7d77': '#c98a7d', // quotes
    '#b8a96577': '#b8a965', // quotes of properties
    '#6872ab': '#838bba', // type identifiers
    '#c4704f': '#c8795a', // regular expressions
  },
}
