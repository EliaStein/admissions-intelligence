import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

const page = read('src/app/essay/[id]/page.tsx');
const css = read('src/app/globals.css');
const pkg = JSON.parse(read('package.json'));

// The container the rendered review is injected into.
const container = page.match(/className="([^"]*)"\s*dangerouslySetInnerHTML/);
const classes = container ? container[1].split(/\s+/) : [];

describe('essay feedback styling', () => {
  it('finds the feedback container', () => {
    expect(container).not.toBeNull();
  });

  // The bug: the page used Tailwind's `prose`, which only exists with the
  // typography plugin, and the plugin was never installed, so reviews rendered
  // with no headings, bullets or spacing.
  it('does not rely on `prose` unless the typography plugin is installed', () => {
    const hasPlugin = Boolean(
      pkg.dependencies?.['@tailwindcss/typography'] || pkg.devDependencies?.['@tailwindcss/typography']
    );
    if (!hasPlugin) {
      expect(classes).not.toContain('prose');
    }
  });

  it('styles every element a review actually renders', () => {
    expect(classes).toContain('feedback-prose');

    const sample = [
      '# Title',
      '## Overall Verdict',
      '### Key Strengths',
      '#### Detail',
      'A paragraph with **bold** and a [link](https://example.com).',
      '- bullet one',
      '- bullet two',
      '',
      '1. first',
      '2. second',
      '',
      '---',
      '> a quote',
    ].join('\n');
    const html = marked.parse(sample, { async: false }) as string;
    const tags = new Set([...html.matchAll(/<([a-z0-9]+)[\s>]/g)].map((m) => m[1]));

    for (const tag of ['h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'strong', 'hr', 'blockquote', 'a']) {
      expect(tags, `sample should render <${tag}>`).toContain(tag);
      expect(css, `globals.css should style .feedback-prose ${tag}`).toMatch(
        new RegExp(`\\.feedback-prose ${tag}\\b[^{]*\\{|\\.feedback-prose ${tag}\\b[^{]*,`)
      );
    }
  });
});
