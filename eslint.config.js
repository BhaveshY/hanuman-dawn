import globals from 'globals'

// Catch broken branches even when a playthrough never invokes that action.
// Source is native ESM. STUDIO is replaced at bundle time.
const rehearsal=Object.fromEntries(['game','studio','ledger','station','snap','saveScene','beginRecord','endRecord','__hanuman'].map(k=>[k,'readonly']))
export default [
 {files:['src/**/*.js'],languageOptions:{globals:{...globals.browser,STUDIO:'readonly'}}},
 {files:['tools/**/*.mjs','tests/**/*.mjs'],languageOptions:{globals:{...globals.browser,...globals.node,...rehearsal}}},
 {rules:{
  'no-unused-vars':['error',{args:'none',caughtErrors:'none',ignoreRestSiblings:true}],
  'no-undef':'error','no-dupe-keys':'error','no-unreachable':'error',
  'no-cond-assign':'error','no-self-assign':'error','no-fallthrough':'error',
  'no-const-assign':'error','no-dupe-args':'error','no-import-assign':'error',
  'no-unreachable-loop':'error','no-empty-pattern':'error','no-new-native-nonconstructor':'error'
 }}
]
