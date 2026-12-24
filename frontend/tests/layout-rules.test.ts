import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { phoneBlock, ruleBody, selectorBody, stylesheet } from './module-css';

// Layout guards that jsdom can't measure, read from the stylesheets (see module-css.ts).

it('keeps New chat in the layout beside long session titles', () => {
  const css = stylesheet('../src/features/conversation/Conversation.module.css');
  expect(ruleBody(css, 'newChat')).toMatch(/flex-shrink\s*:\s*0/);
  expect(ruleBody(css, 'newChat')).not.toMatch(/position\s*:\s*absolute/);
  expect(ruleBody(css, 'titleWrap')).toMatch(/min-width\s*:\s*0/);
});

it('keeps New chat on the session title row on a phone', () => {
  const header = ruleBody(
    phoneBlock(stylesheet('../src/features/conversation/Conversation.module.css')),
    'header',
  );
  expect(header ?? '').not.toMatch(/flex-wrap\s*:\s*wrap/);
});

it('keeps the empty message bar one line tall on a phone', () => {
  const composer = stylesheet(
    '../src/features/conversation/components/composer/ConversationComposer.module.css',
  );
  expect(selectorBody(composer, '.textarea::placeholder')).toMatch(/white-space\s*:\s*nowrap/);
});

it('keeps the Review count together and lets the subtitle wrap on phones', () => {
  const css = stylesheet('../src/features/review/Review.module.css');
  expect(ruleBody(css, 'turnCount')).toMatch(/white-space\s*:\s*nowrap/);
  expect(ruleBody(phoneBlock(css), 'header')).toMatch(/flex-wrap\s*:\s*wrap/);
});

it('keeps server switches available even when the MCP table is narrow', () => {
  const phone = phoneBlock(stylesheet('../src/styles/responsive.css'));
  expect(selectorBody(phone, '.hachi-mcp-server-row > span:nth-child(n + 2)') ?? '').not.toMatch(
    /display\s*:\s*none/,
  );
  const css = stylesheet('../src/features/integrations/Integrations.module.css');
  expect(ruleBody(css, 'servers')).toMatch(/container-type\s*:\s*inline-size/);
  expect(ruleBody(css, 'serverName')).toMatch(/overflow-wrap\s*:\s*anywhere/);
});

describe('Today: the header reserves room for the status', () => {
  it('allows the status to wrap next to or below the title on a phone', () => {
    const css = stylesheet('../src/features/home/Home.module.css');
    expect(ruleBody(css, 'statusText')).not.toMatch(/position\s*:\s*absolute/);
    expect(ruleBody(css, 'header')).toMatch(/flex-wrap\s*:\s*wrap/);
  });
});

describe('Home: the ask input keeps its height on a phone (BB-260)', () => {
  // On a phone the ask form stacks into a column. The input's `flex: 1` then applies
  // to the vertical axis with a zero basis, and the input shrinks to its text height.
  it('drops the row flex rule inside the phone block', () => {
    const css = stylesheet('../src/features/home/components/StartCard.module.css');
    expect(ruleBody(css, 'askInput')).toMatch(/flex\s*:\s*1\s*;/);
    expect(ruleBody(phoneBlock(css), 'askForm')).toMatch(/flex-direction\s*:\s*column/);
    expect(ruleBody(phoneBlock(css), 'askInput')).toMatch(/flex\s*:\s*none\s*;/);
  });
});

describe('Integrations: account cards keep two columns on wide screens (BB-261)', () => {
  // The cards sit in a fixed-width column, so a third grid column at 1440px and up
  // only made each card narrower and wrapped its name and status.
  it('has no wide-screen rule that forces the grid to three columns', () => {
    const css = stylesheet('../src/styles/responsive.css');
    const wide = css.slice(css.indexOf('@media (min-width: 1440px)'));
    expect(css).toContain('@media (min-width: 1440px)');
    expect(wide).not.toContain('.hachi-int-grid');
  });
});

describe('Switch: keyboard focus shows on the track (BB-266)', () => {
  // The real input is visually hidden, so a ring drawn on it is a ring on one pixel.
  it('draws the focus ring on the visible track', () => {
    const css = stylesheet('../src/components/ui/Switch.module.css');
    const ring = selectorBody(css, '.input:focus-visible + .hitArea .track');
    expect(ring).toMatch(/outline\s*:\s*2px solid var\(--hachi-brand\)/);
    expect(ring).toMatch(/outline-offset\s*:/);
  });
});

describe('Run: the leash prompt fits a phone (BB-267)', () => {
  // A grid item's `max-width: 100%` resolves against its track. An auto track grows
  // to the prompt's own 440px, so the cap did nothing and the card ran off the screen.
  it('sizes the overlay track to the screen, not to the prompt', () => {
    const css = stylesheet('../src/features/run/components/RunSurface.module.css');
    expect(selectorBody(css, '.leashOverlay')).toMatch(
      /grid-template-columns\s*:\s*minmax\(0, 1fr\)/,
    );
    expect(selectorBody(css, '.leashPrompt')).toMatch(/max-width\s*:\s*100%/);
  });
});

describe('Reconnecting notice: clear of the phone top bar (BB-270)', () => {
  it('reserves space above the page instead of covering the header (BB-288)', () => {
    const css = stylesheet('../src/components/overlays/ReconnectingBanner.module.css');
    expect(css).not.toMatch(/position\s*:\s*(fixed|absolute)/);
    expect(ruleBody(css, 'pill')).toMatch(/flex-shrink\s*:\s*0/);
  });

  // At the top of a 375px screen the pill sat on the top bar and took the taps
  // meant for the menu button.
  it('sits below the top bar and wraps inside the screen on a phone', () => {
    const css = stylesheet('../src/components/overlays/ReconnectingBanner.module.css');
    const phone = phoneBlock(css);
    const shell = readFileSync(join(import.meta.dirname, '../src/routes/__root.tsx'), 'utf8');
    expect(shell).toMatch(/<Sidebar \/>[\s\S]*<main\b[^>]*>\s*<ReconnectingBanner \/>/);
    expect(ruleBody(phone, 'pill')).toMatch(/max-width\s*:\s*calc\(100% - 2 \* var\(--space-4\)/);
    expect(ruleBody(phone, 'pill')).toMatch(/white-space\s*:\s*normal/);
  });
});

describe('Today: the ask input shows the standard focus ring (BB-271)', () => {
  // Its own ring was a 2px tint, 1.12:1 against the canvas, in place of the outline
  // every other control gets.
  it('keeps the global outline and adds no tint-only ring', () => {
    const module = stylesheet('../src/features/home/components/StartCard.module.css');
    const global = stylesheet('../src/styles/interactive.css');
    expect(ruleBody(module, 'askInput')).not.toMatch(/outline\s*:/);
    expect(selectorBody(global, '.hachi-home-ask-input:focus')).not.toMatch(/box-shadow/);
  });
});

describe('Skill savings bar: the full-cost label holds 4.5:1 on the track (BB-276)', () => {
  // The 11px label sits on the `--hachi-line` track, where muted text is 4.18:1 in
  // light and 4.47:1 in dark.
  it('uses the ink color, not muted', () => {
    const css = stylesheet('../src/features/og/components/SavingsBar.module.css');
    expect(ruleBody(css, 'fullText')).toMatch(/color\s*:\s*var\(--hachi-ink\)\s*;/);
  });
});

describe('Voice settings: the Advanced toggle uses the app font (BB-286)', () => {
  // A button doesn't inherit `font-family`, so the toggle and its summary line
  // rendered in the browser's default sans.
  it('inherits the font family and leaves the size and weight alone', () => {
    const css = stylesheet('../src/features/settings/components/VoiceSettings.module.css');
    const toggle = ruleBody(css, 'advancedToggle') ?? '';
    expect(toggle).toMatch(/font-family\s*:\s*inherit\s*;/);
    expect(toggle).not.toMatch(/(?:^|[\s;])font\s*:/);
  });
});

describe('Voice settings: the status text keeps a full line on a phone (BB-280)', () => {
  // In one row with the icon and the Test voice button, the status text was 103px
  // wide at 375px and wrapped to four lines.
  it('wraps the card and gives the text the width beside the icon', () => {
    const css = stylesheet('../src/features/settings/components/VoiceSettings.module.css');
    const phone = phoneBlock(css);
    expect(ruleBody(phone, 'statusCard')).toMatch(/flex-wrap\s*:\s*wrap\s*;/);
    expect(ruleBody(phone, 'statusText')).toMatch(/flex-basis\s*:\s*calc\(100% - [^)]+\)\s*;/);
  });
});

describe('Leash info band: the dismiss button is a 24px target (BB-282)', () => {
  it('sets a 24px minimum width and height', () => {
    const css = stylesheet('../src/features/approvals/components/LeashInfoBand.module.css');
    const dismiss = ruleBody(css, 'dismiss') ?? '';
    expect(dismiss).toMatch(/min-width\s*:\s*var\(--space-5\)\s*;/);
    expect(dismiss).toMatch(/min-height\s*:\s*var\(--space-5\)\s*;/);
  });
});

describe('Work: a task row keeps its title readable on a phone (BB-279)', () => {
  // The row is one flex line, so at 375px the status pill and the cost left the
  // title a column one word wide.
  it('wraps the row and gives the title the first line', () => {
    const phone = phoneBlock(stylesheet('../src/styles/responsive.css'));
    const row = ruleBody(phone, 'hachi-work-row') ?? '';
    expect(row).toMatch(/flex-wrap\s*:\s*wrap\s*;/);
    expect(row).toMatch(/--hachi-work-title-basis\s*:\s*calc\(100% - var\(--space-8\)\)\s*;/);
  });
});

describe('Authoring: a long code line scrolls instead of being clipped (BB-281)', () => {
  // `.code` hid its overflow, so the scrolling `.view` never had anything to scroll
  // and a long line could not be read at 375px.
  it('lets the line overflow into the scrolling view', () => {
    const line = stylesheet('../src/features/authoring/components/CodeLine.module.css');
    const code = ruleBody(line, 'code') ?? '';
    expect(code).toMatch(/white-space\s*:\s*pre\s*;/);
    expect(code).not.toMatch(/overflow\s*:\s*hidden/);
    const view = ruleBody(
      stylesheet('../src/features/authoring/components/CodeView.module.css'),
      'view',
    );
    expect(view).toMatch(/overflow\s*:\s*auto\s*;/);
    expect(view).toMatch(/display\s*:\s*grid\s*;/);
  });
});
