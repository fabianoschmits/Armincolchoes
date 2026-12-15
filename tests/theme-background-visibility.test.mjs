import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('background option only shows when blue theme is selected',async()=>{
 const [admin,css]=await Promise.all([
  readFile(new URL('../admin/commercial.js',import.meta.url),'utf8'),
  readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8')]);
 // Initial render: field hidden unless saved theme is the blue one.
 assert.ok(admin.includes("data-theme-background-field'+((settings.theme||'atual')==='azul-posts'?'':' hidden')+'>Fundo do tema azul"));
 // Toggling the theme select shows/hides the field dynamically.
 assert.ok(admin.includes("['theme','theme_background','theme_celebration'].includes(event.target.name)"));
 assert.ok(admin.includes("field.hidden=form.elements.theme.value!=='azul-posts'"));
 // The select stays enabled while hidden, so its saved value is still
 // submitted and preserved when switching themes back and forth.
 assert.doesNotMatch(admin,/name="theme_background"[^>]*disabled/);
 // Hidden fields are really removed from layout and the a11y tree.
 assert.ok(css.includes('[hidden]{display:none!important}'));
});
