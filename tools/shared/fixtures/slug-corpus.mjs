/* The names every slug and every copy of it is tested on (test-slug.mjs, the snapshot plugin's test-walk.mjs): `ascii`,
   names that slug as the old ASCII-only rule did (emoji and their selectors among them, and 2,000 generated);
   `accented`, Latin with diacritics, the one break (Größe slugged gr-e); `scripts`, names in other scripts; `joined`,
   names that differ only by normalisation or a zero-width joiner. */
export const ascii = ['Button', '_Tag close button', 'Size=Large, Icon=True', '  x--y  ', 'Colour/textStrong', 'a.b_c', '2xl', '🌮 Spacing', '-1', String.fromCodePoint(0x26d4, 0xfe0f) + ' Deprecated', String.fromCodePoint(0x31, 0xfe0f, 0x20e3) + ' One'];
for (let i = 0; i < 2000; i++) ascii.push(Array.from({ length: 1 + (i % 12) }, (_, j) => String.fromCharCode(32 + ((i * 31 + j * 17) % 95))).join(''));
export const accented = ['Größe', 'Café Crème', 'Señal/Ñandú', 'Øre Æble', 'Łódź', 'naïve résumé', 'Straße'];
export const scripts = ['دکمه اصلی', 'رنگ/اصلی', 'बटन', '按钮 ٢', '色/主要', 'Кнопка Основная', 'כפתור'];
export const joined = ['Café', 'Café', 'می‌خواهم', 'क्‍ष', '\u200d-1'];
export const all = [...ascii, ...accented, ...scripts, ...joined];
