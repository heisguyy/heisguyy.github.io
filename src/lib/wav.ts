/** 16-bit stereo WAV. */
export function wav(left: Float32Array, right: Float32Array, rate: number): ArrayBuffer {
  const n = left.length, v = new DataView(new ArrayBuffer(44 + n * 4));
  const word = (at: number, t: string) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  const sample = (x: number) => Math.max(-1, Math.min(1, x)) * 32767;
  word(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, sample(left[i]), true); v.setInt16(46 + i * 4, sample(right[i]), true); }
  return v.buffer as ArrayBuffer;
}

export function download(data: BlobPart, type: string, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type }));
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
