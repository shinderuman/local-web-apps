((root, factory) => {
    const normalizeDigits = (s) =>
        s.replace(/[０-９]/g, (d) =>
            String.fromCharCode(d.charCodeAt(0) - 0xfee0)
        );

    const parseVolume = (title) => {
        const n = normalizeDigits(title).replace(/\s+$/, '');

        const parenNum = n.match(/[（(]([0-9]+)[）)]$/);
        if (parenNum) return parseInt(parenNum[1], 10);

        const volSuffix = n.match(/第?([0-9]+)巻$/);
        if (volSuffix) return parseInt(volSuffix[1], 10);

        const tailNum = n.match(/([0-9]+)$/);
        if (tailNum) return parseInt(tailNum[1], 10);

        const trailingParen = n.match(/[（(【][^（(【0-9]*[）)】]$/);
        if (trailingParen) {
            const stripped = n.slice(0, n.length - trailingParen[0].length);
            return parseVolume(stripped);
        }

        const volAnywhere = n.match(/第?([0-9]+)巻[^0-9]*$/);
        if (volAnywhere) return parseInt(volAnywhere[1], 10);

        const main = n.split(/[〜～]/)[0];
        const mainTail = main.match(/([0-9]+)\s*$/);
        if (mainTail) return parseInt(mainTail[1], 10);

        const parts = n.split(/[〜～]/);
        let fallback = null;
        for (const p of parts) {
            const matches = p.match(/[（(]([0-9]+)[）)]|第?([0-9]+)巻/g);
            if (matches) {
                for (const m of matches) {
                    const d = m.match(/[0-9]+/);
                    if (d) fallback = parseInt(d[0], 10);
                }
            }
        }
        if (fallback !== null) return fallback;

        const afterParen = n.match(/[）)]\s*([0-9]+)/);
        if (afterParen) return parseInt(afterParen[1], 10);

        const tokens = n.split(/[　\s]+/).filter(Boolean);
        const numTokens = tokens.filter((t) => /^[0-9]+$/.test(t));
        if (numTokens.length) {
            return parseInt(numTokens[numTokens.length - 1], 10);
        }

        return 1;
    };

    const parseBaseTitle = (title) => {
        const main = normalizeDigits(title).split(/[〜～]/)[0];
        const s = main.replace(/\s+$/, '');

        const volSuffix = s.match(/[\s　]?第?[0-9]+巻$/);
        if (volSuffix) {
            return parseBaseTitle(s.slice(0, s.length - volSuffix[0].length));
        }
        const trailingParen = s.match(/[（(][^（(0-9]*[）)]$/);
        if (trailingParen) {
            return parseBaseTitle(
                s.slice(0, s.length - trailingParen[0].length)
            );
        }
        const trailingNumParen = s.match(/[（(][0-9]+[）)]$/);
        if (trailingNumParen) {
            return parseBaseTitle(
                s.slice(0, s.length - trailingNumParen[0].length)
            );
        }
        const stripped = s.replace(/[\s　]?[0-9]+$/, '');
        if (stripped !== s) {
            return parseBaseTitle(stripped);
        }
        return s.replace(/\s+$/, '');
    };

    const TITLE_PARSER = { normalizeDigits, parseVolume, parseBaseTitle };
    factory(root, TITLE_PARSER);
})(
    typeof globalThis !== 'undefined' ? globalThis : this,
    (root, TITLE_PARSER) => {
        if (typeof module !== 'undefined' && module.exports) {
            module.exports = TITLE_PARSER;
        }
        if (typeof window !== 'undefined') {
            window.TITLE_PARSER = TITLE_PARSER;
        }
    }
);
