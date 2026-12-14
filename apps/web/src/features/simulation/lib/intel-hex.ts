/**
 * Browser-safe Intel HEX parser returning a 0xFF-padded Uint8Array flash buffer.
 * Supports Record Types: 00 (Data), 01 (EOF), 02 (Ext Segment), 04 (Ext Linear).
 */
export function parseIntelHexToFlash(
  hexText: string,
  flashSize = 32768
): Uint8Array<ArrayBuffer> {
  const flash = new Uint8Array(new ArrayBuffer(flashSize));
  flash.fill(0xff);

  const lines = hexText.replace(/\r\n/g, '\n').split('\n');
  let upperAddress = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx]?.trim() ?? '';
    if (!line) continue;
    if (!line.startsWith(':')) {
      throw new Error(`Invalid Intel HEX line ${lineIdx + 1}: missing ':' prefix.`);
    }
    if (line.length < 11) {
      throw new Error(`Invalid Intel HEX line ${lineIdx + 1}: record too short.`);
    }

    const byteCount = parseInt(line.slice(1, 3), 16);
    const lowAddress = parseInt(line.slice(3, 7), 16);
    const recordType = parseInt(line.slice(7, 9), 16);
    const expectedLen = 11 + byteCount * 2;
    if (line.length < expectedLen) {
      throw new Error(`Invalid Intel HEX line ${lineIdx + 1}: truncated record.`);
    }

    let sum =
      byteCount + ((lowAddress >> 8) & 0xff) + (lowAddress & 0xff) + recordType;

    const dataBytes = new Uint8Array(byteCount);
    for (let i = 0; i < byteCount; i++) {
      const byteVal = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
      dataBytes[i] = byteVal;
      sum += byteVal;
    }

    const checksum = parseInt(line.slice(9 + byteCount * 2, 11 + byteCount * 2), 16);
    if (((sum + checksum) & 0xff) !== 0) {
      throw new Error(`Intel HEX checksum mismatch on line ${lineIdx + 1}.`);
    }

    if (recordType === 0x00) {
      const baseAddr = upperAddress + lowAddress;
      for (let i = 0; i < byteCount; i++) {
        const addr = baseAddr + i;
        if (addr >= 0 && addr < flashSize) {
          flash[addr] = dataBytes[i]!;
        }
      }
    } else if (recordType === 0x01) {
      break;
    } else if (recordType === 0x02 && byteCount === 2) {
      upperAddress = ((dataBytes[0]! << 8) | dataBytes[1]!) << 4;
    } else if (recordType === 0x04 && byteCount === 2) {
      upperAddress = ((dataBytes[0]! << 8) | dataBytes[1]!) << 16;
    }
  }

  return flash;
}

/**
 * Encode raw AVR machine-code words (little-endian) into a valid Intel HEX string.
 */
export function encodeWordsToIntelHex(words: number[]): string {
  const bytes = new Uint8Array(words.length * 2);
  for (let i = 0; i < words.length; i++) {
    const w = words[i]! & 0xffff;
    bytes[i * 2] = w & 0xff;
    bytes[i * 2 + 1] = (w >> 8) & 0xff;
  }

  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const chunk = bytes.slice(offset, offset + 16);
    const len = chunk.length;
    const addrHi = (offset >> 8) & 0xff;
    const addrLo = offset & 0xff;
    let sum = len + addrHi + addrLo + 0x00;
    let dataHex = '';
    for (const b of chunk) {
      sum += b;
      dataHex += b.toString(16).padStart(2, '0').toUpperCase();
    }
    const checksum = ((~sum + 1) & 0xff).toString(16).padStart(2, '0').toUpperCase();
    lines.push(
      `:${len.toString(16).padStart(2, '0').toUpperCase()}${offset
        .toString(16)
        .padStart(4, '0')
        .toUpperCase()}00${dataHex}${checksum}`
    );
  }
  lines.push(':00000001FF');
  return lines.join('\n');
}

/**
 * Real ATmega328P machine code that configures DDRB5 (Arduino D13) as output
 * and toggles PORTB5 HIGH/LOW using real AVR delay loops (~250ms per state at 16 MHz).
 *
 * Instructions:
 *  0: 0x9A25  SBI 0x04, 5      ; DDRB |= (1 << 5) -> D13 OUTPUT
 *  1: 0x9A2D  SBI 0x05, 5      ; PORTB |= (1 << 5) -> D13 HIGH
 *  2: 0xE04F  LDI r20, 15      ; outer = 15
 *  3: 0xEF5F  LDI r21, 0xFF    ; mid = 255
 *  4: 0xEF6F  LDI r22, 0xFF    ; inner = 255
 *  5: 0x5061  SUBI r22, 1
 *  6: 0xF7F1  BRNE -2          ; loop inner
 *  7: 0x5051  SUBI r21, 1
 *  8: 0xF7E1  BRNE -4          ; loop mid
 *  9: 0x5041  SUBI r20, 1
 * 10: 0xF7D1  BRNE -6          ; loop outer
 * 11: 0x982D  CBI 0x05, 5      ; PORTB &= ~(1 << 5) -> D13 LOW
 * 12: 0xE04F  LDI r20, 15
 * 13: 0xEF5F  LDI r21, 0xFF
 * 14: 0xEF6F  LDI r22, 0xFF
 * 15: 0x5061  SUBI r22, 1
 * 16: 0xF7F1  BRNE -2
 * 17: 0x5051  SUBI r21, 1
 * 18: 0xF7E1  BRNE -4
 * 19: 0x5041  SUBI r20, 1
 * 20: 0xF7D1  BRNE -6
 * 21: 0xCFEB  RJMP -21         ; jump back to word 1 (SBI 0x05, 5)
 */
export const ATMEGA328P_BLINK_DEMO_HEX = encodeWordsToIntelHex([
  0x9a25,
  0x9a2d,
  0xe04f,
  0xef5f,
  0xef6f,
  0x5061,
  0xf7f1,
  0x5051,
  0xf7e1,
  0x5041,
  0xf7d1,
  0x982d,
  0xe04f,
  0xef5f,
  0xef6f,
  0x5061,
  0xf7f1,
  0x5051,
  0xf7e1,
  0x5041,
  0xf7d1,
  0xcfeb,
]);
