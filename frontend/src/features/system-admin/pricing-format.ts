/** Display helper; the backend performs the authoritative normalization. */
const acronyms = new Set(['EKG', 'USG', 'BPJS', 'HIV', 'THT', 'IGD', 'UGD', 'IVA', 'PCR', 'POC', 'IV', 'IM', 'SC']);
export function titleCaseName(text: string): string {
  return text.replace(/(^|[\s/(-])([\p{L}][\p{L}\p{N}]*)/gu, (_match, prefix: string, word: string) => {
    const lower = word.toLocaleLowerCase('id-ID');
    const upper = word.toLocaleUpperCase('id-ID');
    return prefix + (acronyms.has(upper) ? upper : lower[0].toLocaleUpperCase('id-ID') + lower.slice(1));
  });
}

export const digitsOnly = (text: string) => text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
export const formatThousands = (text: string) => text.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
