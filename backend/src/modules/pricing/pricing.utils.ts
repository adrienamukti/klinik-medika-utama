import { randomBytes } from 'node:crypto';

/** The temporary code is never visible: it is replaced in the same transaction. */
export function temporaryCode(): string {
  return `TMP-${randomBytes(8).toString('hex')}`; // 20 characters, matches the existing code column.
}

export function generatedCode(prefix: 'TIN' | 'TRF', id: bigint): string {
  return `${prefix}-${id.toString().padStart(3, '0')}`;
}

/** Normalize service and tariff names while retaining familiar medical acronyms. */
const acronyms = new Set(['EKG', 'USG', 'BPJS', 'HIV', 'THT', 'IGD', 'UGD', 'IVA', 'PCR', 'POC', 'IV', 'IM', 'SC']);
export function titleCaseName(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
    .toLocaleLowerCase('id-ID')
    .replace(/(^|[\s/(-])([\p{L}][\p{L}\p{N}]*)/gu, (_match, prefix: string, word: string) => {
      const uppercase = word.toLocaleUpperCase('id-ID');
      return prefix + (acronyms.has(uppercase) ? uppercase : word[0].toLocaleUpperCase('id-ID') + word.slice(1));
    });
}
