/**
 * @vitest-environment jsdom
 *
 * #7042: a new rule is unsaved from the start, so Discard has nothing saved to
 * go back to. It must leave the page (the dock's Discard, and the leave
 * guard's Discard changes after a link or Back), not ask the same question
 * again. Keep editing stays, and nothing is sent.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { nonGet, renderRules, settle } from './renderRules';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./socketMock')).socketMock(orig));

const dock = () => screen.findByRole('region', { name: /save/i });
const openNew = async () => {
  renderRules('/automations/new');
  await screen.findByRole('textbox', { name: 'Name' });
  await dock();
  await settle();
};
const crumb = () => screen.getAllByRole('link', { name: /Automations/ }).find((a) => a.getAttribute('href')?.endsWith('/overview/automations'))!;
const left = async () => {
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull());
  await settle();
  // Still gone once every pending navigation has landed, with no question left open.
  expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(nonGet()).toEqual([]);
};

describe('discarding a new rule (#7042)', () => {
  it('the dock\'s Discard leaves the page', async () => {
    await openNew();
    fireEvent.click(within(await dock()).getByRole('button', { name: 'Discard' }));
    await left();
  });

  it('a link asks once, and Discard changes follows it', async () => {
    await openNew();
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Half done' } });
    fireEvent.click(crumb());
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: /discard/i }));
    await left();
  });

  it('Keep editing stays on the new rule with its draft', async () => {
    await openNew();
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Half done' } });
    fireEvent.click(crumb());
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /keep editing/i }));
    await settle();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Half done');
    expect(await dock()).toBeInTheDocument();
  });
});
