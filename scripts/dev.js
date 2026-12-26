/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { analyzeFile } from '../src/analyze.js';
import { cannedAws, fakeClients } from '../test/fakes.js';

let assets = {};

const server = Bun.serve({
  port: 3000,
  async fetch(req) {
    const { pathname, searchParams } = new URL(req.url);

    if (pathname === '/api') {
      const buffer = Buffer.from(await req.arrayBuffer());

      return Response.json(
        await analyzeFile(buffer, searchParams.get('filename'), fakeClients({ aws: cannedAws() })),
      );
    }

    if (pathname === '/') {
      const build = await Bun.build({
        entrypoints: ['site/app.jsx'],
        naming: 'app.[ext]',
        define: { API_URL: '"/api"' },
      });

      if (!build.success) {
        return new Response(build.logs.join('\n'), { status: 500 });
      }

      assets = Object.fromEntries(
        build.outputs.map((output) => [output.path.replace(/^\./, ''), output]),
      );

      return new Response(Bun.file('site/index.html'));
    }

    return assets[pathname]
      ? new Response(assets[pathname])
      : new Response('Not found', { status: 404 });
  },
});

console.log(`UI with fake AWS: ${server.url}`);
