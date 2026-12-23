import { CorruptFileError } from './compoundFile';

/** Lê textos de um registro que pode continuar em outros: cada continuação no meio de um texto traz a sua própria marca. */
export class XlsStringReader {
  private part = 0;
  private at = 0;

  constructor(private readonly parts: readonly Buffer[]) {}

  skip(bytes: number): void {
    let left = bytes;
    while (left > 0) {
      const available = this.parts[this.part].length - this.at;
      if (available >= left) {
        this.at += left;
        return;
      }
      left -= available;
      this.nextPart();
    }
  }

  /** Texto com o tamanho em `lengthBytes` bytes, seguido da marca e dos caracteres. */
  readString(lengthBytes: 1 | 2): string {
    if (this.at >= this.parts[this.part].length) this.nextPart();
    const length = this.number(lengthBytes);
    const flags = this.number(1);
    const richRuns = flags & 8 ? this.number(2) : 0;
    const extraBytes = flags & 4 ? this.number(4) : 0;
    const text = this.characters(length, (flags & 1) === 1);
    this.skip(richRuns * 4 + extraBytes);
    return text;
  }

  private nextPart(): void {
    this.part++;
    this.at = 0;
    if (this.part >= this.parts.length) throw new CorruptFileError('texto incompleto');
  }

  private number(bytes: 1 | 2 | 4): number {
    const part = this.parts[this.part];
    if (this.at + bytes > part.length) throw new CorruptFileError('texto incompleto');
    const value = part.readUIntLE(this.at, bytes);
    this.at += bytes;
    return value;
  }

  private characters(length: number, startsWide: boolean): string {
    let text = '';
    let wide = startsWide;
    while (text.length < length) {
      if (this.at >= this.parts[this.part].length) {
        this.nextPart();
        wide = (this.number(1) & 1) === 1;
      }
      const part = this.parts[this.part];
      const size = wide ? 2 : 1;
      const count = Math.min(length - text.length, Math.floor((part.length - this.at) / size));
      if (count === 0) throw new CorruptFileError('texto incompleto');
      text += part.toString(wide ? 'utf16le' : 'latin1', this.at, this.at + count * size);
      this.at += count * size;
    }
    return text;
  }
}
