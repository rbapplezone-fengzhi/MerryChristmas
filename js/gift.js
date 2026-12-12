const giftKinds = {
    scratch: { title: '幸运刮刮卡', label: '刮开后看到的话', fallback: '恭喜你，抽中了一个被认真惦记的冬天。' },
    voucher: { title: '专属心愿券', label: '心愿券的内容', fallback: '兑换一次与你见面的下午茶，日期由你选。' },
    memory: { title: '照片盲盒', label: '送给照片的题注', fallback: '把这个瞬间，留给未来的我们。' },
};

export function readGift() {
    const kind = document.querySelector('input[name="gift-kind"]:checked').value;
    return {
        kind,
        recipient: document.getElementById('gift-recipient').value.trim(),
        surprise: document.getElementById('gift-surprise').value.trim(),
    };
}

export function initGiftEditor() {
    document.querySelector('.gift-packages').addEventListener('change', () => {
        document.getElementById('gift-surprise-label').textContent = giftKinds[readGift().kind].label;
    });
}

export function mountGift(host, gift, onOpenPhoto) {
    host.replaceChildren();
    host.hidden = !gift || !Object.hasOwn(giftKinds, gift.kind);
    if (host.hidden) return;

    const kind = giftKinds[gift.kind];
    const card = document.createElement('div');
    card.className = 'surprise-card ' + gift.kind;
    const title = document.createElement('strong');
    title.textContent = kind.title;
    const note = document.createElement('p');
    note.textContent = gift.surprise || kind.fallback;
    note.hidden = true;
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'surprise-open';
    action.textContent = gift.kind === 'voucher' ? '撕开封条' : gift.kind === 'memory' ? '拆开盲盒' : '揭晓';
    card.append(title, note, action);
    host.append(card);

    let scratchSurface;
    let scratchWindow;
    function reveal() {
        scratchSurface?.remove();
        if (scratchWindow) {
            card.insertBefore(note, action);
            scratchWindow.remove();
        }
        note.removeAttribute('aria-hidden');
        note.hidden = false;
        if (gift.kind !== 'memory') action.remove();
        else {
            action.textContent = '打开照片';
            action.onclick = () => {
                if (onOpenPhoto && !onOpenPhoto()) action.textContent = '这份贺卡没有照片';
            };
            if (!onOpenPhoto) action.remove();
        }
    }
    action.onclick = reveal;

    if (gift.kind !== 'scratch') return;
    scratchWindow = document.createElement('div');
    scratchWindow.className = 'scratch-window';
    note.hidden = false;
    note.setAttribute('aria-hidden', 'true');
    scratchSurface = document.createElement('div');
    scratchSurface.className = 'scratch-surface';
    scratchSurface.setAttribute('aria-hidden', 'true');
    const tiles = Array.from({ length: 32 }, () => document.createElement('i'));
    scratchSurface.append(...tiles);
    scratchWindow.append(note, scratchSurface);
    card.insertBefore(scratchWindow, action);
    let cleared = 0;

    const scratch = (event) => {
        const rect = scratchSurface.getBoundingClientRect();
        const col = Math.floor((event.clientX - rect.left) * 8 / rect.width);
        const row = Math.floor((event.clientY - rect.top) * 4 / rect.height);
        if (col < 0 || col >= 8 || row < 0 || row >= 4) return;
        const tile = tiles[row * 8 + col];
        if (tile.classList.contains('cleared')) return;
        tile.classList.add('cleared');
        if (++cleared >= 9) reveal();
    };
    scratchSurface.addEventListener('pointerdown', (event) => {
        scratchSurface.setPointerCapture(event.pointerId);
        scratch(event);
    });
    scratchSurface.addEventListener('pointermove', (event) => {
        if (scratchSurface.hasPointerCapture(event.pointerId)) scratch(event);
    });
}
