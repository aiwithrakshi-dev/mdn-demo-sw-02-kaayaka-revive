import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
export default tseslint.config(
  { ignores: ['dist/**','node_modules/**','docs/**','test-results/**','.manus-logs/**','patches/**','client/public/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['**/*.{js,mjs,ts,tsx}'], languageOptions: { globals: {...globals.browser,...globals.node} }, plugins: {'unused-imports':unusedImports}, rules: {
    '@typescript-eslint/no-explicit-any':'off',
    '@typescript-eslint/no-unused-vars':'off',
    'unused-imports/no-unused-imports':'error',
    'no-empty':['error',{allowEmptyCatch:true}],
    '@typescript-eslint/no-empty-object-type':'off',
    'no-undef':'off'
  }}
);
