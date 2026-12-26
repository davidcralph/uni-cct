/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { $ } from 'bun';

const samconfig = await Bun.file('samconfig.toml')
  .text()
  .catch(() => '');

const stack = samconfig.match(/stack_name\s*=\s*"([^"]+)"/)?.[1] ?? 'cct';
const outputs = await $`aws cloudformation describe-stacks --stack-name ${stack} --query ${'Stacks[0].Outputs'} --output json`.json();

const output = Object.fromEntries(
  outputs.map(({ OutputKey, OutputValue }) => [OutputKey, OutputValue]),
);

await $`rm -rf dist/site`;

const build = await Bun.build({
  entrypoints: ['site/app.jsx'],
  outdir: 'dist/site',
  naming: 'app.[ext]',
  minify: true,
  define: { API_URL: JSON.stringify(output.ApiUrl) },
});

if (!build.success) {
  throw new AggregateError(build.logs, 'UI build failed');
}

await Bun.write('dist/site/index.html', Bun.file('site/index.html'));

await $`aws s3 sync dist/site s3://${output.SiteBucket} --delete`;
await $`aws cloudfront create-invalidation --distribution-id ${output.SiteDistributionId} --paths ${'/*'}`.quiet();

console.log(`UI deployed: ${output.SiteUrl}`);
