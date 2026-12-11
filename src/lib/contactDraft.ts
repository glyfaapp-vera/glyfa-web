// the contact page's email draft: a mailto link to the team, already filled in with the
// person's answers. their own mail app sends it, so nothing goes through our backend

export interface ContactDraft {
  name: string;
  /** the reason as it reads on the card, "Business owner" */
  about: string;
  /** "Tomorrow" */
  when: string;
  /** where the team should reply */
  replyTo: string;
}

interface DraftCopy {
  subject: (about: string) => string;
  body: (draft: ContactDraft) => string;
}

/** mailto with the subject and body encoded; line breaks as CRLF, which mail apps expect */
export function contactDraftLink(to: string, draft: ContactDraft, copy: DraftCopy): string {
  const encode = (text: string) => encodeURIComponent(text.replace(/\r?\n/g, '\r\n'));
  return `mailto:${to}?subject=${encode(copy.subject(draft.about))}&body=${encode(copy.body(draft))}`;
}
