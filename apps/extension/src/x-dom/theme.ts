/** X's theme read from the brightness of the page background: light, or dark for both Lights out and Dim. The weights are the
sRGB luminance of red, green and blue. */
export function readXTheme(): 'light' | 'dark' {
  const [r = 255, g = 255, b = 255] = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) ?? []).map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128 ? 'dark' : 'light';
}
