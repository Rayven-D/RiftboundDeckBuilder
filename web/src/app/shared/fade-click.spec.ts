import { describe, expect, it } from 'vitest';
import { type Box, controlAt, isControl, landingControl, recordControls } from './fade-click';

/** Gives `el` a layout box (jsdom has no layout). */
function place(el: Element, b: Box): void {
  const rect = { ...b, x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top } as DOMRect;
  el.getBoundingClientRect = () => rect;
  el.getClientRects = () => [rect] as unknown as DOMRectList;
}

function page(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body;
}

const BOX: Box = { left: 10, top: 10, right: 110, bottom: 50 };

describe('SPEC-005 OWN-162 (d) fade click: what a control is', () => {
  it('OWN-162 (d): links with href, buttons, fields, summary, the listed roles and tabindex >= 0 are controls; disabled ones are not', () => {
    const body = page(
      '<a id="a" href="/x"></a><a id="nohref"></a><button id="b"></button><button id="off" disabled></button>' +
        '<input id="i"><div id="tab" role="tab"></div><div id="t0" tabindex="0"></div><div id="tm1" tabindex="-1"></div>' +
        '<summary id="s"></summary><div id="plain"></div>',
    );
    const is = (id: string) => isControl(body.querySelector(`#${id}`)!);
    expect(['a', 'b', 'i', 'tab', 't0', 's'].map(is)).toEqual([true, true, true, true, true, true]);
    expect(['nohref', 'off', 'tm1', 'plain'].map(is)).toEqual([false, false, false, false]);
  });

  it('OWN-162 (d): C is the nearest control at or above the element hit', () => {
    const body = page('<a id="a" href="/x"><div><span id="in">D1</span></div></a><p id="text">text</p>');
    expect(controlAt(body.querySelector('#in'))).toBe(body.querySelector('#a'));
    expect(controlAt(body.querySelector('#text'))).toBeNull();
  });
});

describe('SPEC-005 OWN-162 (d) fade click: the before box record', () => {
  it('OWN-162 (d): records controls on screen; not inert ones, hidden ones, ones without a box or off screen; opacity is not looked at', () => {
    const body = page(
      '<button id="on"></button><div inert><button id="inert"></button></div><button id="hidden" style="visibility:hidden"></button>' +
        '<button id="nobox"></button><button id="off"></button><button id="clear" style="opacity:0"></button>',
    );
    const $ = (id: string) => body.querySelector(`#${id}`)!;
    for (const id of ['on', 'inert', 'hidden', 'clear']) place($(id), BOX);
    place($('off'), { left: 10, top: 5000, right: 110, bottom: 5040 });
    const rec = recordControls(document);
    expect([...rec.keys()].map((e) => e.id)).toEqual(['on', 'clear']);
    expect(rec.get($('on'))).toEqual(BOX);
  });
});

describe('SPEC-005 OWN-162 (d), (e) fade click: same control, same place', () => {
  it('OWN-162 (d): the same node with the point in its before box and its box now lands', () => {
    const body = page('<button id="b"><span id="label">Go</span></button>');
    const b = body.querySelector('#b')!;
    place(b, BOX);
    const before = recordControls(document);
    expect(landingControl(body.querySelector('#label'), 20, 20, before)).toBe(b);
  });

  it('OWN-162 (d) (2): a control that moved under the point (it was not there before) does not land', () => {
    const body = page('<a id="o" href="/o"></a>');
    const o = body.querySelector('#o')!;
    place(o, { left: 300, top: 10, right: 400, bottom: 50 });
    const before = recordControls(document);
    place(o, BOX); // O moved from the third slot into the first
    expect(landingControl(o, 20, 20, before)).toBeNull();
  });

  it('OWN-162 (d) (3): a control that moved away from the point does not land', () => {
    const body = page('<a id="a" href="/a"></a>');
    const a = body.querySelector('#a')!;
    place(a, BOX);
    const before = recordControls(document);
    place(a, { left: 10, top: 0, right: 110, bottom: 15 }); // the page scrolled by 10 px
    expect(landingControl(document.body, 20, 20, before)).toBeNull();
    expect(landingControl(a, 20, 20, before)).toBeNull();
  });

  it('OWN-162 (d) (1), (e): a new node in the same place does not land, and the old one is not activated either', () => {
    const body = page('<button id="card"></button>');
    const old = body.querySelector('#card')!;
    place(old, BOX);
    const before = recordControls(document);
    old.replaceWith(Object.assign(document.createElement('button'), { id: 'row' }));
    const row = body.querySelector('#row')!;
    place(row, BOX);
    expect(landingControl(row, 20, 20, before)).toBeNull();
  });

  it('OWN-162 (d): a control that was not recorded (inert before) never lands, even in the same place', () => {
    const body = page('<div id="row" inert><button id="clear"></button></div>');
    const clear = body.querySelector('#clear')!;
    place(clear, BOX);
    const before = recordControls(document);
    body.querySelector('#row')!.removeAttribute('inert');
    expect(landingControl(clear, 20, 20, before)).toBeNull();
  });

  it('OWN-162 (d): a click where there is no control activates nothing', () => {
    const body = page('<p id="text">heading</p>');
    expect(landingControl(body.querySelector('#text'), 20, 20, recordControls(document))).toBeNull();
    expect(landingControl(null, 20, 20, new Map())).toBeNull();
  });
});
