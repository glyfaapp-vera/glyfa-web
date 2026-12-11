import { describe, expect, it } from 'vitest';
import { contactCopy } from '@/data/landingCopy';
import { contactDraftLink } from './contactDraft';

const draft = { name: 'Ada Obi', about: 'Business owner', when: 'Tomorrow', replyTo: 'ada@example.com' };

describe('the contact email draft', () => {
  it('goes to the team with the answers filled in', () => {
    const link = contactDraftLink('admin@glyfaapp.com', draft, contactCopy.draft);
    const url = new URL(link);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('admin@glyfaapp.com');
    expect(url.searchParams.get('subject')).toBe('Chat request: Business owner');
    const body = url.searchParams.get('body') ?? '';
    expect(body).toContain('Name: Ada Obi');
    expect(body).toContain('About: Business owner');
    expect(body).toContain('When: Tomorrow');
    expect(body).toContain('Reply to: ada@example.com');
  });

  it('encodes line breaks as CRLF and keeps symbols in names from breaking the link', () => {
    const link = contactDraftLink('admin@glyfaapp.com', { ...draft, name: 'Ada & Co?' }, contactCopy.draft);
    expect(link).toContain('%0D%0A');
    expect(link).not.toMatch(/[\n ]/);
    expect(new URL(link).searchParams.get('body')).toContain('Name: Ada & Co?');
  });
});
