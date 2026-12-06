import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { FriendCallResult } from '../../shared/friends/friends';
import { AddFriendDialog } from './add-friend-dialog';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const flush = () => new Promise((r) => setTimeout(r));

describe('Add friend dialog (SPEC-018 FRND-005 (a), FRND-010, FRND-011, H-832)', () => {
  function open(reply: FriendCallResult | ((name: string) => FriendCallResult), online = true) {
    const sent: string[] = [];
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddFriendDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            online: signal(online),
            send: async (name: string) => {
              sent.push(name);
              return typeof reply === 'function' ? reply(name) : reply;
            },
          },
        },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(AddFriendDialog);
    const el = fixture.nativeElement as HTMLElement;
    const type = async (v: string) => {
      await fixture.whenStable();
      const input = el.querySelector('input')!;
      input.value = v;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await flush();
      await fixture.whenStable();
    };
    return { fixture, el, sent, close, type, submit };
  }

  it('FRND-005 (a) the field "Username" and Cancel · Send request; the field is not auto-capitalized', async () => {
    const { fixture, el } = open({ ok: true });
    await fixture.whenStable();
    expect(text(el.querySelector('mat-label'))).toBe('Username');
    expect(Array.from(el.querySelectorAll('button')).map(text)).toContain('Send request');
    const input = el.querySelector('input')!;
    expect(input.getAttribute('autocapitalize')).toBe('none');
    expect(input.getAttribute('autocomplete')).toBe('off');
  });

  it('FRND-011 (a) a text that fails SYNC-153 shows its error and makes no call', async () => {
    const { el, sent, type, submit } = open({ ok: true });
    await type('   ');
    await submit();
    expect(text(el.querySelector('.error'))).toBe('Enter a username.');
    expect(sent).toEqual([]);
    expect(el.querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('FRND-010 / AC 2 the normalized name is sent; success closes the dialog', async () => {
    const { sent, close, type, submit } = open({ ok: true, name: 'Zoë' });
    await type('  zoë ');
    await submit();
    expect(sent).toEqual(['zoë']);
    expect(close).toHaveBeenCalledWith(true);
  });

  it('FRND-011 (b), (d) / AC 2, AC 3 a refusal stays in the dialog, the field keeps the text', async () => {
    const { el, close, type, submit } = open((name) =>
      name === 'Zoe'
        ? { ok: false, code: 'not-found', reason: 'no-such-user' }
        : { ok: false, code: 'already-exists', reason: 'already-friends', name: 'Zoë' },
    );
    await type('Zoe');
    await submit();
    expect(text(el.querySelector('.error'))).toBe('No one has that username. Check the spelling.');
    expect(el.querySelector('input')!.value).toBe('Zoe');
    await type('zoë');
    await submit();
    expect(text(el.querySelector('.error'))).toBe("You're already friends with Zoë.");
    expect(close).not.toHaveBeenCalled();
  });

  it('FRND-011 (j) offline: Send request is aria-disabled with "You\'re offline." and sends nothing', async () => {
    const { fixture, el, sent, type, submit } = open({ ok: true }, false);
    await fixture.whenStable();
    const send = Array.from(el.querySelectorAll('button')).find((b) => text(b) === 'Send request')!;
    expect(send.getAttribute('aria-disabled')).toBe('true');
    expect(text(el.querySelector('.note'))).toBe("You're offline.");
    await type('zoë');
    await submit();
    expect(sent).toEqual([]);
  });
});
