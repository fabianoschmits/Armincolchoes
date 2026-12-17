import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { publicConfigScript } from './admin-config.mjs';

export async function prepareAdminAssets(root, directory, config) {
  if (config.adminMode !== 'supabase') return;
  const { build } = await import('esbuild');
  await mkdir(directory, { recursive: true });
  await build({ entryPoints: [path.join(root, 'admin/painel-admin.js')], outfile: path.join(directory, 'painel-admin.js'), bundle: true, format: 'iife', platform: 'browser', target: 'es2022', minify: true, sourcemap: false, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' } });
  await copyFile(path.join(root, 'admin/painel-admin.css'), path.join(directory, 'painel-admin.css'));
  await build({ entryPoints: [path.join(root, 'admin-test/app.js')], outfile: path.join(directory, 'painel-teste.js'), bundle: true, format: 'iife', platform: 'browser', target: 'es2022', minify: true, sourcemap: false, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' } });
  await copyFile(path.join(root, 'admin-test/app.css'), path.join(directory, 'painel-teste.css'));
  await writeFile(path.join(directory, 'admin-config.js'), publicConfigScript(config));
}
